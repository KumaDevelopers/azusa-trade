import { localToEpoch, NEWS_POLICY } from "./fundamentals.mjs";

const MINUTE = 60;
const DAY = 86400;
const fomcTitle = /\bfomc\b(?!.*minutes)|(?:fed|federal reserve).*?(?:interest rate decision|press conference|funds rate)/i;
const FED_SCHEDULE = [
  // Published in advance. Policy decision and press conference Eastern times.
  // https://www.federalreserve.gov/newsevents/pressreleases/monetary20240809a.htm
  [2026, Date.UTC(2024, 7, 9, 18) / 1000, [[1,28],[3,18],[4,29],[6,17],[7,29],[9,16],[10,28],[12,9]]],
  // Revised schedule. October 27, 2027 is a strategy meeting only.
  // https://www.federalreserve.gov/newsevents/pressreleases/monetary20261112a.htm
  [2027, Date.UTC(2026, 10, 12, 18) / 1000, [[1,27],[3,17],[4,28],[6,9],[7,28],[9,15],[11,17]]],
];
const official = FED_SCHEDULE.flatMap(([year, knownAt, days]) => days.map(([month, day]) => {
  const release = localToEpoch([year, month, day, 14, 0, 0], "America/New_York");
  return { eventId: `fed:fomc:${year}-${month}-${day}`, title: "FOMC dan konferensi pers",
    knownAt, from: release - 120 * MINUTE, until: release + 90 * MINUTE, fomc: true };
}));

const validWindow = row => row && typeof row.eventId === "string" && typeof row.title === "string" &&
  [row.knownAt, row.from, row.until].every(Number.isFinite) && row.from < row.until;

/** Persist only observed schedule windows. Keep the first observation of an
 * unchanged schedule, and handle revisions at their newly observed time. */
export function rememberGoldenNews(previous, incoming, asOf) {
  const events = new Map();
  for (const row of [...(Array.isArray(previous) ? previous : []), ...(Array.isArray(incoming) ? incoming : [])]) {
    if (!validWindow(row) || row.knownAt > asOf ||
        row.until < asOf - 30 * DAY || row.from > asOf + 60 * DAY) continue;
    const old = events.get(row.eventId);
    if (old && old.from === row.from && old.until === row.until) {
      events.set(row.eventId, { ...row, knownAt: Math.min(row.knownAt, old.knownAt) });
    } else if (!old || row.knownAt >= old.knownAt) events.set(row.eventId, { ...row });
  }
  return [...events.values()].sort((a, b) => a.from - b.from);
}

export function goldNewsWindows(observed, asOf) {
  const windows = rememberGoldenNews([], observed, asOf).map(row => {
    const fomc = fomcTitle.test(row.title);
    const before = fomc ? 120 : 30;
    const after = fomc ? 60 : 30;
    return { ...row, fomc,
      from: row.from - (before * MINUTE - NEWS_POLICY.beforeSeconds),
      until: row.until + (after * MINUTE - NEWS_POLICY.afterSeconds) };
  });
  return [...official.filter(row => row.knownAt <= asOf), ...windows]
    .sort((a, b) => a.from - b.from || Number(b.fomc) - Number(a.fomc));
}

export function goldNewsWatch(windows, at) {
  const known = windows.filter(row => row.knownAt <= at);
  const active = known.filter(row => row.from <= at && at < row.until);
  if (!active.length) return null;
  const items = new Set(active);
  let from = Math.min(...active.map(row => row.from));
  let until = Math.max(...active.map(row => row.until));
  // Merge overlapping or touching events, including statement and conference.
  for (;;) {
    const overlap = known.filter(row => !items.has(row) && row.from <= until && row.until >= from);
    if (!overlap.length) break;
    for (const row of overlap) items.add(row);
    from = Math.min(from, ...overlap.map(row => row.from));
    until = Math.max(until, ...overlap.map(row => row.until));
  }
  const fomc = [...items].some(row => row.fomc);
  const title = fomc ? "FOMC dan konferensi pers" : active[0].title;
  return { title, from, until, recommendation: "Tunggu volatilitas reda dan struktur harga pascaberita terkonfirmasi." };
}

/** First causal guard boundary inside an observed eligibility interval. */
export function goldNewsCutoff(windows, start, end) {
  let cutoff = null;
  for (const win of windows) {
    const at = Math.max(win.from, win.knownAt, start);
    if (at >= end || at >= win.until) continue;
    if (!cutoff || at < cutoff.at) cutoff = { at, title: win.title };
  }
  return cutoff;
}
