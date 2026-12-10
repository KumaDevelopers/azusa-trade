/**
 * Golden Moment: observed (not reconstructed) fundamental context.
 * All timestamps are UNIX seconds. This module makes no network requests.
 * A current calendar response MUST NOT be used to backfill historical entries.
 */
export const NEWS_POLICY = Object.freeze({ beforeSeconds: 30 * 60, afterSeconds: 20 * 60, biasSeconds: 12 * 3600, missingActualSeconds: 12 * 3600 });

const finite = value => typeof value === "number" && Number.isFinite(value);
const clean = (value, limit = 200) => String(value ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, limit);
const kinds = [
  [/core.*(?:cpi|inflation|consumer price)/i, "core_cpi", 1],
  [/(?:cpi|consumer price|inflation rate)/i, "cpi", 1],
  [/(?:ppi|producer price)/i, "ppi", 1],
  [/(?:non[ -]?farm|nonfarm|employment situation)/i, "nfp", 1],
  [/unemployment rate/i, "unemployment", -1],
  [/(?:initial|continuing|jobless).*claims/i, "claims", -1],
  [/(?:average hourly earnings|wage growth|employment cost)/i, "wages", 1],
  [/(?:core.*pce|pce price|personal consumption.*price)/i, "pce", 1],
  [/(?:interest rate decision|fed interest rate|federal funds rate)/i, "rate_decision", 1],
  [/(?:fomc|fed.*(?:speech|minutes)|powell|federal reserve)/i, "policy", null],
  [/(?:gdp|gross domestic product)/i, "gdp", 1],
  [/retail sales/i, "retail_sales", 1],
  [/(?:adp.*employment|employment change)/i, "employment", 1],
  [/(?:jolts|job openings)/i, "jolts", 1],
  [/(?:pmi|ism.*(?:manufacturing|services))/i, "activity", 1],
];

export function eventKind(title) {
  const match = kinds.find(([pattern]) => pattern.test(String(title ?? "")));
  return match ? { kind: match[1], higherUsd: match[2] } : { kind: "other", higherUsd: null };
}

/** Percentages remain percentage points; K/M/B are expanded consistently. */
export function parseNumericValue(value) {
  if (finite(value)) return value;
  const input = String(value ?? "").trim().replace(/−/g, "-").replace(/,/g, "");
  const match = input.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*([KMBT])?\s*%?$/i);
  if (!match) return null;
  const amount = Number(match[1]) * ({ K: 1e3, M: 1e6, B: 1e9, T: 1e12 }[match[2]?.toUpperCase()] ?? 1);
  return Number.isFinite(amount) ? amount : null;
}

/** TE documents its timezone-less ISO date fields as UTC, not local time. */
export function parseProviderTime(value) {
  if (finite(value)) return value > 1e12 ? Math.floor(value / 1000) : Math.floor(value);
  const input = String(value ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)?(?:Z|[+-]\d{2}:?\d{2})?$/i.test(input)) return null;
  const iso = input.includes("T") || input.includes(" ") ? input.replace(" ", "T") : `${input}T00:00:00`;
  const timestamp = Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso) ? iso : `${iso}Z`);
  return Number.isFinite(timestamp) ? Math.floor(timestamp / 1000) : null;
}

function safeUrl(value) {
  try {
    const url = new URL(String(value));
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

function numericField(row, field) {
  // The documented primary text field is authoritative when explicitly missing.
  // A supplemental numeric placeholder must not manufacture an actual/forecast.
  const display = clean(row[field], 64);
  if (Object.hasOwn(row, field) && (!display || /^(?:-|—|n\/?a|n\.a\.|null|undefined)$/i.test(display))) return { text: null, value: null };
  if (!display && row[`${field}Value`] == null) return { text: null, value: null };
  const numeric = finite(row[`${field}Value`]) ? row[`${field}Value`] : parseNumericValue(display);
  return { text: display || (finite(numeric) ? String(numeric) : null), value: numeric };
}

export function normalizeTradingEconomics(rows, observedAt, previousEvents = []) {
  const previous = new Map(previousEvents.map(event => [event.id, event]));
  const normalized = [];
  for (const row of Array.isArray(rows) ? rows : []) {
    if (!/^united states$/i.test(String(row?.Country ?? "").trim())) continue;
    const scheduledAt = parseProviderTime(row.Date);
    if (!finite(scheduledAt)) continue;
    const title = clean(row.Event || row.Category);
    if (!title) continue;
    const id = `te:${clean(row.CalendarId || `${title}:${scheduledAt}`, 160)}`;
    const prior = previous.get(id);
    const classification = eventKind(`${row.Category ?? ""} ${title}`);
    const actual = numericField(row, "Actual");
    const forecast = numericField(row, "Forecast");
    const projection = numericField(row, "TEForecast");
    const previousValue = numericField(row, "Previous");
    const revision = numericField(row, "Revised");
    const knownAt = (field, datum) => prior && prior[field] === datum.text && prior[`${field}Value`] === datum.value
      ? prior[`${field}KnownAt`] ?? prior.observedAt : observedAt;
    // An early populated value is never allowed to reveal a future release.
    const isReleased = scheduledAt <= observedAt;
    const hasActual = isReleased && finite(actual.value);
    normalized.push({
      id, title, kind: classification.kind, higherUsd: classification.higherUsd,
      currency: "USD", country: "United States", scheduledAt, observedAt,
      scheduleKnownAt: prior?.scheduledAt === scheduledAt ? prior.scheduleKnownAt ?? prior.observedAt : observedAt,
      timePrecision: String(row.DateSpan) === "0" && /[T ]\d{2}:\d{2}/.test(String(row.Date)) ? "exact" : "estimated",
      importance: Math.max(1, Math.min(3, Number(row.Importance) || 1)),
      actual: hasActual ? actual.text : null, actualValue: hasActual ? actual.value : null,
      actualKnownAt: hasActual ? Math.max(scheduledAt, knownAt("actual", actual)) : null,
      forecast: forecast.text, forecastValue: forecast.value, forecastKnownAt: knownAt("forecast", forecast),
      projection: projection.text, projectionValue: projection.value, projectionKnownAt: knownAt("projection", projection),
      previous: previousValue.text, previousValue: previousValue.value, previousKnownAt: knownAt("previous", previousValue),
      revision: revision.text, revisionValue: revision.value, revisionKnownAt: knownAt("revision", revision),
      unit: clean(row.Unit, 24), reference: clean(row.Reference, 48),
      providerUpdatedAt: parseProviderTime(row.LastUpdate),
      source: clean(row.Source) || "Trading Economics", sourceUrl: safeUrl(row.SourceURL),
      providerUrl: `https://tradingeconomics.com${String(row.URL ?? "").startsWith("/") ? String(row.URL).slice(0, 200) : "/calendar"}`,
    });
  }
  return [...new Map(normalized.map(event => [event.id, event])).values()].sort((a, b) => a.scheduledAt - b.scheduledAt || a.id.localeCompare(b.id));
}

/** biquote values share the provider's numeric unit; never infer null as zero.
 * Previous is the original value, revisedPrevious is the restated value.
 * Internally previous/revision retain the legacy engine's restated/original convention.
 */
export function normalizeBiquote(rows, observedAt, previousEvents = []) {
  const previous = new Map(previousEvents.map(event => [event.id, event]));
  const normalized = [];
  for (const row of Array.isArray(rows) ? rows : []) {
    if (row?.countryCode !== "US" || row.currency !== "USD" || !row.id || !row.name) continue;
    const scheduledAt = parseProviderTime(row.time);
    if (!finite(scheduledAt)) continue;
    const id = `biquote:${clean(row.id, 160)}`;
    const prior = previous.get(id);
    const title = clean(row.name);
    const classification = eventKind(title);
    const datum = value => finite(value) ? { text: `${value}${row.unit === "percent" ? "%" : ""}`, value } : { text: null, value: null };
    const actual = datum(scheduledAt <= observedAt ? row.actual : null);
    const forecast = datum(row.forecast);
    const restated = datum(finite(row.revisedPrevious) ? row.revisedPrevious : row.previous);
    const original = datum(finite(row.revisedPrevious) ? row.previous : null);
    const knownAt = (field, data) => data.value === null ? null : prior && prior[field] === data.text && prior[`${field}Value`] === data.value ? prior[`${field}KnownAt`] ?? prior.observedAt : observedAt;
    const fields = {};
    for (const [field, data] of Object.entries({ actual, forecast, previous: restated, revision: original, projection: datum(null) })) {
      fields[field] = data.text; fields[`${field}Value`] = data.value; fields[`${field}KnownAt`] = knownAt(field, data);
    }
    normalized.push({ id, title, ...classification, currency: "USD", country: "United States", scheduledAt, observedAt,
      scheduleKnownAt: prior?.scheduledAt === scheduledAt && prior?.timePrecision === (row.timeMode === "exact" ? "exact" : "estimated") ? prior.scheduleKnownAt ?? prior.observedAt : observedAt,
      timePrecision: row.timeMode === "exact" ? "exact" : "estimated", importance: ({high:3, medium:2, low:1})[row.importance] ?? 1,
      ...fields, unit: clean(row.unit, 24), reference: clean(row.period, 48), source: "biquote", sourceUrl: safeUrl(row.sourceUrl), providerUrl: "https://biquote.io/docs/",
    });
  }
  return [...new Map(normalized.map(event => [event.id, event])).values()].sort((a,b) => a.scheduledAt - b.scheduledAt || a.id.localeCompare(b.id));
}

/** BLS publishes local Eastern time; Intl handles the actual date's DST. */
export function localToEpoch(parts, zone) {
  const [year, month, day, hour, minute, second] = parts;
  const approximate = Date.UTC(year, month - 1, day, hour, minute, second);
  let timestamp = approximate;
  try {
    const formatter = new Intl.DateTimeFormat("en-US", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
    for (let round = 0; round < 3; round++) {
      const fields = Object.fromEntries(formatter.formatToParts(timestamp).map(part => [part.type, part.value]));
      const displayed = Date.UTC(+fields.year, +fields.month - 1, +fields.day, +fields.hour, +fields.minute, +fields.second);
      const difference = approximate - displayed;
      timestamp += difference;
      if (!difference) break;
    }
    return Math.floor(timestamp / 1000);
  } catch { return null; }
}

export function parseBlsCalendar(text, observedAt) {
  const unfolded = String(text).replace(/\r?\n[ \t]/g, "");
  const events = [];
  for (const block of unfolded.split("BEGIN:VEVENT").slice(1)) {
    const fields = block.split(/\r?\n/);
    const summaryLine = fields.find(line => /^SUMMARY(?:;[^:]*)?:/.test(line));
    const dateLine = fields.find(line => /^DTSTART(?:;[^:]*)?:/.test(line));
    if (!summaryLine || !dateLine) continue;
    const title = clean(summaryLine.slice(summaryLine.indexOf(":") + 1).replace(/\\[,;]/g, match => match.slice(1)).replace(/\\n/gi, " "));
    const classification = eventKind(title);
    if (!["cpi", "core_cpi", "ppi", "nfp", "wages", "jolts"].includes(classification.kind)) continue;
    const date = dateLine.slice(dateLine.indexOf(":") + 1).trim();
    const parsed = date.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2}))?(Z)?$/);
    if (!parsed) continue;
    const parts = parsed.slice(1, 7).map(value => Number(value || 0));
    const zoneRaw = dateLine.match(/TZID=([^;:]+)/)?.[1]?.replace(/"/g, "") || "America/New_York";
    const zone = /^(?:US[\/-]Eastern|Eastern Standard Time)$/i.test(zoneRaw) ? "America/New_York" : zoneRaw;
    const scheduledAt = parsed[7] ? Math.floor(Date.UTC(parts[0], parts[1] - 1, parts[2], parts[3], parts[4], parts[5]) / 1000) : localToEpoch(parts, zone);
    if (!finite(scheduledAt)) continue;
    const uid = fields.find(line => line.startsWith("UID:"))?.slice(4).trim();
    events.push({
      id: `bls:${clean(uid || `${classification.kind}:${scheduledAt}`, 160)}`, title,
      kind: classification.kind, higherUsd: classification.higherUsd, currency: "USD", country: "United States",
      scheduledAt, observedAt, scheduleKnownAt: observedAt,
      timePrecision: parsed[4] ? "exact" : "date_only", importance: 3,
      actual: null, actualValue: null, actualKnownAt: null,
      forecast: null, forecastValue: null, forecastKnownAt: null,
      projection: null, projectionValue: null, projectionKnownAt: null,
      previous: null, previousValue: null, previousKnownAt: null,
      revision: null, revisionValue: null, revisionKnownAt: null,
      source: "U.S. Bureau of Labor Statistics", sourceUrl: "https://www.bls.gov/schedule/news_release/bls.ics",
      providerUrl: "https://www.bls.gov/schedule/", unit: "", reference: "",
    });
  }
  return [...new Map(events.map(event => [event.id, event])).values()].sort((a, b) => a.scheduledAt - b.scheduledAt || a.id.localeCompare(b.id));
}

function assetReaction(usdDirection, market) {
  const symbol = String(typeof market === "string" ? market : market?.id ?? "XAUUSD").toUpperCase();
  const category = String(typeof market === "object" ? market?.category : "").toLowerCase();
  if (/^(?:XAU|XAG)/.test(symbol) || /(?:USDT|USDC)$/.test(symbol) || category === "crypto" || category === "metal") return -usdDirection;
  if (symbol.startsWith("USD")) return usdDirection;
  if (symbol.endsWith("USD")) return -usdDirection;
  // Only the USD channel is modeled, not unrelated crosses.
  return 0;
}

const isHighImpact = event => event.importance >= 3 || ["cpi", "core_cpi", "ppi", "nfp", "unemployment", "wages", "pce", "rate_decision", "policy"].includes(event.kind);
const known = (event, field, at) => finite(event[`${field}Value`]) && finite(event[`${field}KnownAt`]) && event[`${field}KnownAt`] <= at;

function surpriseOf(event, asOf) {
  if (!known(event, "actual", asOf) || !known(event, "forecast", asOf) || !finite(event.higherUsd) || event.scheduledAt > asOf) return null;
  const delta = event.actualValue - event.forecastValue;
  // Numerical tolerance only, not a claimed economic significance threshold.
  const epsilon = Math.max(1, Math.abs(event.actualValue), Math.abs(event.forecastValue)) * 1e-9;
  const direction = Math.abs(delta) <= epsilon ? 0 : Math.sign(delta) * event.higherUsd;
  const revisedDelta = known(event, "revision", asOf) && known(event, "previous", asOf) ? event.previousValue - event.revisionValue : null;
  const revisionDirection = revisedDelta == null || Math.abs(revisedDelta) <= epsilon ? 0 : Math.sign(revisedDelta) * event.higherUsd;
  return { id: event.id, direction, delta, revisionDirection, revisedDelta, conflict: direction !== 0 && revisionDirection !== 0 && direction !== revisionDirection };
}

/**
 * Snapshot is a contemporary observation, never point-in-time history.
 * Parent keeps a sequence of these snapshots for forward observations.
 */
export function buildMacroContext(snapshot, asOf, market = "XAUUSD") {
  const knownAt = finite(snapshot?.observedAt) ? snapshot.observedAt : null;
  const validUntil = finite(snapshot?.expiresAt) ? snapshot.expiresAt : null;
  const events = (Array.isArray(snapshot?.events) ? snapshot.events : []).filter(event => finite(event.scheduledAt) && finite(event.scheduleKnownAt ?? event.observedAt) && (event.scheduleKnownAt ?? event.observedAt) <= asOf);
  // Expose all known windows, not only the one active now. Execution bars on H4,
  // D1 or W1 can contain a complete blackout between their open and close.
  const entryBlackouts = events.filter(isHighImpact).map(event => ({
    eventId: event.id, title: event.title, knownAt: event.scheduleKnownAt ?? event.observedAt,
    from: event.timePrecision === "exact" ? event.scheduledAt - NEWS_POLICY.beforeSeconds : Math.floor(event.scheduledAt / 86400) * 86400 - NEWS_POLICY.beforeSeconds,
    until: event.timePrecision === "exact" ? event.scheduledAt + NEWS_POLICY.afterSeconds : (Math.floor(event.scheduledAt / 86400) + 1) * 86400 + NEWS_POLICY.afterSeconds,
  })).sort((a, b) => a.from - b.from || a.eventId.localeCompare(b.eventId));
  const settledWindows = entryBlackouts.filter(window => window.until <= asOf && asOf - window.until <= NEWS_POLICY.biasSeconds);
  const priceConfirmationAfter = settledWindows.length ? Math.max(...settledWindows.map(window => window.until)) : null;
  const base = {
    available: snapshot?.status === "live", fresh: false, allowNewSignals: false,
    blocked: true, eligible: false, status: snapshot?.status ?? "unavailable", bias: "neutral",
    reason: "Fundamental belum tersedia; kandidat teknikal belum menjadi sinyal Golden.",
    knownAt, validUntil, usdBias: 0, assetBias: 0, eventIds: [], blackout: null,
    requiresPriceConfirmation: true, priceConfirmationAfter, conditional: true, entryBlackouts,
  };
  if (!finite(asOf) || knownAt == null || asOf < knownAt) return { ...base, status: "unknown_at_time", reason: "Belum ada observasi fundamental yang diketahui pada waktu candle ini; tidak dilakukan backfill." };
  if (validUntil == null || asOf > validUntil || snapshot.status === "stale") return { ...base, status: "stale", reason: "Feed fundamental kedaluwarsa. Tunggu pembaruan sebelum sinyal baru." };
  const exactBlock = events.find(event => isHighImpact(event) && event.timePrecision === "exact" && asOf >= event.scheduledAt - NEWS_POLICY.beforeSeconds && asOf < event.scheduledAt + NEWS_POLICY.afterSeconds);
  const uncertainBlock = events.find(event => isHighImpact(event) && event.timePrecision !== "exact" && asOf >= Math.floor(event.scheduledAt / 86400) * 86400 - NEWS_POLICY.beforeSeconds && asOf < (Math.floor(event.scheduledAt / 86400) + 1) * 86400 + NEWS_POLICY.afterSeconds);
  const blockedEvent = exactBlock || uncertainBlock;
  if (blockedEvent) return {
    ...base, fresh: true, status: "news_blackout", eventIds: [blockedEvent.id],
    blackout: { eventId: blockedEvent.id, title: blockedEvent.title, from: blockedEvent.timePrecision === "exact" ? blockedEvent.scheduledAt - NEWS_POLICY.beforeSeconds : Math.floor(blockedEvent.scheduledAt / 86400) * 86400 - NEWS_POLICY.beforeSeconds, until: blockedEvent.timePrecision === "exact" ? blockedEvent.scheduledAt + NEWS_POLICY.afterSeconds : (Math.floor(blockedEvent.scheduledAt / 86400) + 1) * 86400 + NEWS_POLICY.afterSeconds },
    reason: blockedEvent.timePrecision === "exact" ? `Blok news ${blockedEvent.title}: 30 menit sebelum sampai 20 menit setelah rilis; setelah itu wajib konfirmasi harga.` : `Jam ${blockedEvent.title} belum pasti; sinyal baru diblokir pada tanggal rilis.`,
  };
  if (snapshot.status !== "live") return { ...base, fresh: true, reason: snapshot.status === "calendar_only" ? "Kalender BLS tersedia, tetapi actual/consensus belum terhubung. Tunggu koneksi biquote pulih untuk sinyal Golden." : snapshot.reason || base.reason };
  if (!snapshot.coverage?.complete || !finite(snapshot.coverage.from) || !finite(snapshot.coverage.to) || asOf < snapshot.coverage.from || asOf + NEWS_POLICY.beforeSeconds > snapshot.coverage.to) return { ...base, fresh: true, status: "incomplete", reason: "Cakupan kalender belum lengkap; tidak dianggap aman untuk sinyal baru." };

  const recent = events.filter(event => isHighImpact(event) && event.scheduledAt <= asOf && asOf - event.scheduledAt <= NEWS_POLICY.biasSeconds);
  const awaiting = recent.find(event => finite(event.higherUsd) && !known(event, "actual", asOf) && asOf - event.scheduledAt <= NEWS_POLICY.missingActualSeconds);
  if (awaiting) return { ...base, fresh: true, status: "awaiting_actual", eventIds: [awaiting.id], reason: `Menunggu actual ${awaiting.title}; berakhirnya jadwal blackout tidak berarti datanya sudah dirilis.` };
  const latestAt = Math.max(-Infinity, ...recent.map(event => event.scheduledAt));
  // Concurrent releases form a bundle; never cherry-pick one headline.
  const bundle = recent.filter(event => latestAt - event.scheduledAt <= 30 * 60);
  const surprises = bundle.map(event => surpriseOf(event, asOf)).filter(Boolean);
  const directions = new Set(surprises.map(item => item.direction).filter(Boolean));
  const mixed = directions.size > 1 || surprises.some(item => item.conflict);
  if (mixed) return { ...base, fresh: true, bias: "mixed", status: "mixed", eventIds: bundle.map(event => event.id), reason: "Rilis atau revisi bersamaan memberi arah USD yang berlawanan; tunggu struktur harga dan konteks berikutnya." };
  const missingConsensus = bundle.find(event => finite(event.higherUsd) && known(event, "actual", asOf) && !known(event, "forecast", asOf));
  if (missingConsensus) return { ...base, fresh: true, status: "missing_consensus", eventIds: bundle.map(event => event.id), reason: `Consensus ${missingConsensus.title} tidak tersedia. Previous maupun proyeksi provider tidak dipakai sebagai pengganti consensus.` };
  const usdBias = directions.size === 1 ? [...directions][0] : 0;
  const assetBias = assetReaction(usdBias, market);
  return {
    ...base, fresh: true, allowNewSignals: true, blocked: false, eligible: true, status: "ready",
    usdBias, assetBias, bias: assetBias > 0 ? "bullish" : assetBias < 0 ? "bearish" : "neutral",
    eventIds: bundle.map(event => event.id),
    reason: usdBias === 0 ? "Kalender terhubung; tidak ada kejutan USD terukur yang masih aktif. Setup teknikal tetap wajib lolos konfirmasi." : `Surprise rilis memberi bias USD ${usdBias > 0 ? "menguat" : "melemah"}; arah aset adalah skenario kondisional dan harus dikonfirmasi harga.`,
  };
}

export const macroAt = buildMacroContext;

export function predictionScenarios(snapshot, market = "XAUUSD", asOf = snapshot?.observedAt) {
  if (!snapshot || !finite(asOf) || asOf < (snapshot.observedAt ?? Infinity)) return [];
  const assetName = typeof market === "string" ? market : market?.id ?? "XAUUSD";
  return (snapshot.events ?? []).filter(event => isHighImpact(event) && (event.scheduleKnownAt ?? event.observedAt) <= asOf && event.scheduledAt >= asOf - NEWS_POLICY.biasSeconds && event.scheduledAt <= asOf + 7 * 86400).slice(0, 16).map(event => {
    const released = event.scheduledAt <= asOf && known(event, "actual", asOf);
    const hasForecast = known(event, "forecast", asOf);
    const hasProjection = known(event, "projection", asOf);
    const higherUsd = event.higherUsd;
    const reaction = direction => {
      const asset = assetReaction(direction, market);
      return `USD berpotensi ${direction > 0 ? "menguat" : "melemah"}; ${assetName} ${asset > 0 ? "berpotensi mendapat dukungan" : asset < 0 ? "berpotensi tertekan" : "perlu konteks mata uang yang relevan"}. Tetap tunggu respons harga.`;
    };
    const scenarios = finite(higherUsd) && hasForecast ? [
      { condition: `Actual di atas consensus (${event.forecast})`, usdBias: higherUsd, assetBias: assetReaction(higherUsd, market), interpretation: reaction(higherUsd) },
      { condition: `Actual di bawah consensus (${event.forecast})`, usdBias: -higherUsd, assetBias: assetReaction(-higherUsd, market), interpretation: reaction(-higherUsd) },
      { condition: "Actual dekat consensus / komponen dan revisi saling bertentangan", usdBias: 0, assetBias: 0, interpretation: "Tidak ada arah otomatis; tunggu konfirmasi struktur dan volatilitas." },
    ] : [{ condition: hasForecast ? "Isi kebijakan / respons pasar" : "Consensus belum tersedia", usdBias: 0, assetBias: 0, interpretation: hasForecast ? "Angka saja tidak cukup untuk menentukan arah. Pernyataan dan respons harga diperlukan." : "Prediksi surprise tidak dihitung. Jadwal dapat ditampilkan, tetapi previous bukan consensus." }];
    const projectedDirection = hasForecast && hasProjection && finite(higherUsd) ? Math.sign(event.projectionValue - event.forecastValue) * higherUsd : null;
    return {
      id: `scenario:${event.id}`, eventId: event.id, title: event.title, kind: event.kind,
      scheduledAt: event.scheduledAt, timePrecision: event.timePrecision,
      status: released ? "released" : event.scheduledAt <= asOf ? "awaiting_release" : "upcoming",
      actual: released ? event.actual : null, forecast: hasForecast ? event.forecast : null,
      previous: known(event, "previous", asOf) ? event.previous : null,
      projection: hasProjection ? event.projection : null,
      projectionLabel: hasProjection ? "Proyeksi provider; bukan angka actual" : "Proyeksi belum tersedia",
      projectedUsdBias: projectedDirection, probability: null, calibrated: false,
      scenarios, source: event.source, sourceUrl: event.sourceUrl, providerUrl: event.providerUrl,
      notice: "Skenario news kondisional, bukan ramalan pasti. Probabilitas tidak ditampilkan karena belum ada model yang dikalibrasi dengan data point-in-time.",
    };
  });
}
