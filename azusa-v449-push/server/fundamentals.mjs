import { normalizeBiquote, parseBlsCalendar, predictionScenarios } from "../lib/fundamentals.mjs";

const BIQUOTE_HOST = "https://biquote.io";
const BLS_URL = "https://www.bls.gov/schedule/news_release/bls.ics";
const DAY = 86400;
const MAX_BYTES = 2_000_000;
const isoTime = seconds => new Date(seconds * 1000).toISOString();

async function fetchText(fetchImpl, url, accept) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const response = await fetchImpl(url, { signal: controller.signal, cache: "no-store", redirect: "error", headers: { Accept: accept, "User-Agent": "AzusaTrade-Fundamentals/1.0" } });
    if (!response.ok) throw new Error(`upstream_${response.status}`);
    if (Number(response.headers?.get("content-length") || 0) > MAX_BYTES) throw new Error("upstream_size");
    const text = await response.text();
    if (text.length > MAX_BYTES) throw new Error("upstream_size");
    return text;
  } finally { clearTimeout(timeout); }
}

/** Injectable service isolates cache and transport for tests. No credentials required. */
export function createFundamentalService({ fetchImpl = globalThis.fetch, clock = () => Math.floor(Date.now() / 1000) } = {}) {
  let cached = null;
  let cacheUntil = 0;
  let flight = null;
  let priorEvents = [];
  async function load(env, startedAt, fixedNow) {
    const from = Math.floor((startedAt - 3 * DAY) / DAY) * DAY;
    const to = Math.floor((startedAt + 8 * DAY) / DAY) * DAY - 1;
    let providerFailure = "provider_unavailable";
    {
      try {
        const url = new URL("/api/calendar", BIQUOTE_HOST);
        url.search = new URLSearchParams({ from: isoTime(from), to: isoTime(to), countries: "US", limit: "500" });
        const rows = JSON.parse(await fetchText(fetchImpl, url.href, "application/json"));
        if (!Array.isArray(rows) || !rows.length || rows.length >= 500) throw new Error("incomplete_calendar");
        const observedAt = fixedNow ?? clock();
        // Holidays do not have releases; keep all USD indicators and policy events,
        // including lower-ranked CPI components and simultaneous releases.
        if (rows.some(row => row?.countryCode !== "US" || !["indicator", "event", "holiday"].includes(row?.type))) throw new Error("incomplete_calendar");
        const usRows = rows.filter(row => row.type !== "holiday");
        const events = normalizeBiquote(usRows, observedAt, priorEvents).filter(event => event.scheduledAt >= from && event.scheduledAt <= to);
        if (!usRows.length || events.length !== usRows.length) throw new Error("incomplete_calendar");
        priorEvents = events;
        const snapshot = {
          version: 1, provider: "biquote", status: "live", observedAt, expiresAt: observedAt + 120,
          events, coverage: { from, to, complete: true, scope: "US calendar returned by biquote (not independently verified complete)" },
          reason: "Kalender USD terhubung. Actual, consensus dan previous dari biquote gratis; proyeksi independen tidak tersedia.",
          dataMode: "observed_live", historicalBackfill: false,
          requirements: [], disclaimer: "Surprise ekonomi memberi skenario, bukan kepastian arah atau winrate.",
        };
        snapshot.scenarios = predictionScenarios(snapshot, "XAUUSD");
        cacheUntil = observedAt + 20;
        return snapshot;
      } catch (error) {
        // Upstream errors can include an authenticated URL. Only expose fixed codes.
        providerFailure = error?.message === "upstream_401" || error?.message === "upstream_403" ? "provider_access_denied" : error?.message === "incomplete_calendar" ? "incomplete_calendar" : "provider_unavailable";
        if (cached?.provider === "biquote") {
          const now = fixedNow ?? clock();
          cacheUntil = now + 20;
          // Failure is a NEW observation. Reusing the original observedAt would
          // replace a previously valid snapshot in the client's causal archive.
          return { ...cached, status: "stale", dataObservedAt: cached.dataObservedAt ?? cached.observedAt, observedAt: now, expiresAt: now - 1, errorAt: now, code: providerFailure, reason: "Pembaruan kalender USD gagal; data sebelumnya ditandai kedaluwarsa dan sinyal baru diblokir." };
        }
      }
    }
    try {
      const body = await fetchText(fetchImpl, BLS_URL, "text/calendar,text/plain;q=0.9");
      if (!body.includes("BEGIN:VCALENDAR")) throw new Error("invalid_calendar");
      const observedAt = fixedNow ?? clock();
      const events = parseBlsCalendar(body, observedAt).filter(event => event.scheduledAt >= from && event.scheduledAt <= to);
      if (!events.length) throw new Error("empty_calendar");
      const snapshot = {
        version: 1, provider: "BLS calendar", status: "calendar_only", observedAt, expiresAt: observedAt + 3600,
        events, coverage: { from, to, complete: false, scope: "BLS releases only; no Fed/BEA/other US releases" },
        code: providerFailure,
        reason: "Feed biquote belum tersedia. Hanya jadwal resmi BLS yang tampil; sinyal Golden baru diblokir.",
        requirements: [], dataMode: "schedule_only", historicalBackfill: false,
      };
      snapshot.scenarios = predictionScenarios(snapshot, "XAUUSD");
      cacheUntil = observedAt + 30;
      return snapshot;
    } catch {
      const observedAt = fixedNow ?? clock();
      cacheUntil = observedAt + 30;
      return {
        version: 1, provider: "none", status: "unavailable", observedAt, expiresAt: observedAt + 30,
        events: [], scenarios: [], coverage: { from, to, complete: false, scope: "none" }, code: providerFailure,
        reason: "Feed biquote dan kalender BLS tidak dapat dihubungi. Sinyal Golden baru menunggu data valid; tidak perlu API key.",
        requirements: [], dataMode: "unavailable", historicalBackfill: false,
      };
    }
  }
  return {
    async getSnapshot({ env = process.env, now } = {}) {
      const asOf = Number.isFinite(now) ? Math.floor(now) : clock();
      if (cached && asOf < cacheUntil && asOf >= cached.observedAt) return cached;
      if (flight) return flight;
      flight = load(env, asOf, Number.isFinite(now) ? asOf : undefined).then(snapshot => { cached = snapshot; return snapshot; }).finally(() => { flight = null; });
      return flight;
    },
  };
}

const service = createFundamentalService();
export const getFundamentalSnapshot = options => service.getSnapshot(options);
