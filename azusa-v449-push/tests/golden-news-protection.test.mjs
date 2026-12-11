import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { evaluateGoldenSignals } from "../lib/golden-engine.mjs";
import { goldNewsCutoff, goldNewsWatch, goldNewsWindows, rememberGoldenNews } from "../lib/golden-news-protection.mjs";
import { planGoldConflict } from "../lib/golden-xau-conflict.mjs";

const utc = str => Date.parse(str) / 1000;
const start = utc("2026-12-09T17:00:00Z");
const release = start + 7200, resume = release + 90 * 60;
const neutral = at => ({ available: true, fresh: true, blocked: false, allowNewSignals: true,
  bias: "neutral", knownAt: at - 1, validUntil: at + 120 });

test("official FOMC window is continuous, works without a feed, and honors Eastern DST", () => {
  const windows = goldNewsWindows([], resume);
  assert.equal(goldNewsWatch(windows, start - 1), null);
  for (const at of [start, release, release + 40 * 60, resume - 1]) {
    const watch = goldNewsWatch(windows, at);
    assert.deepEqual([watch.from, watch.until], [start, resume]);
    assert.match(watch.title, /FOMC/);
  }
  assert.equal(goldNewsWatch(windows, resume), null);
  const summer = utc("2026-09-16T16:00:00Z");
  assert.equal(goldNewsWatch(goldNewsWindows([], summer), summer)?.from, summer);
});

test("calendar refresh retains first observation, and late schedule never backfills", () => {
  const row = { eventId: "cpi", title: "CPI", from: 120000, until: 123000, knownAt: 122000 };
  assert.equal(rememberGoldenNews([row], [{ ...row, knownAt: 124000 }], 124001)[0].knownAt, 122000);
  const windows = goldNewsWindows([row], 124001);
  assert.equal(goldNewsWatch(windows, 121999), null);
  assert.equal(goldNewsCutoff(windows, 121500, 122500)?.at, row.knownAt);
  assert.equal(goldNewsWatch(windows, 123599)?.title, "CPI");
  assert.equal(goldNewsWatch(windows, 123600), null);
});

test("same technically eligible setup is WATCH in LIVE and SIM during FOMC", () => {
  const raw = JSON.parse(readFileSync(new URL("./fixtures/xau-conflict-dec09.json", import.meta.url)));
  const offset = release - (raw.asOf - 5);
  const frames = Object.fromEntries(Object.entries(raw.frames).map(([tf, bars]) => [tf,
    bars.map(bar => ({ ...bar, time: bar.time + offset, end: bar.end + offset }))]));
  for (const mode of ["live", "technical-replay"]) {
    const asOf = release + 5;
    const input = { ...raw, frames, asOf, mode, macroAt: neutral };
    const old = evaluateGoldenSignals({ ...input, options: { goldNewsProtection: false } });
    assert.ok(old.signals.some(s => s.timeframe === "15m" && s.createdAt >= start));
    const current = evaluateGoldenSignals(input);
    assert.match(current.newsWatch.title, /FOMC/);
    assert.ok(!current.signals.some(s => s.createdAt >= start));
    assert.ok(current.candidates.some(s => s.tier === "NEWS WATCH" && s.status === "watch"));
  }
});

const m5 = (time, open, high, low, close) => ({ time, end: time + 300, open, high, low, close, closed: true });
const seed = {
  id: "pending", setupKey: "pending", version: "4.38.0", market: "XAUUSD", mode: "live",
  timeframe: "5m", executionTimeframe: "5m", method: "gold-trend-retest", side: "buy",
  status: "pending", entry: 100, sl: 96, tp: 110, tick: .01, createdAt: start - 900,
  validFrom: start - 600, expiresAt: start + 1800, lastEvaluatedAt: start - 300,
};
const observe = (bars, prior = seed) => evaluateGoldenSignals({
  market: "XAUUSD", frames: { "5m": bars }, previousSignals: [prior], mode: "live", macroAt: neutral,
  asOf: bars.at(-1).end + 2,
}).signals[0];

test("pending cancels at the boundary while verified exposure retains normal exits", () => {
  const bars = [m5(start - 300, 104, 105, 103, 104), m5(start, 99, 105, 95, 99)];
  const cancelled = observe(bars);
  assert.equal(cancelled.status, "cancelled");
  assert.equal(cancelled.resolvedAt, start);
  assert.match(cancelled.resolution, /NEWS WATCH/);
  const active = { ...seed, status: "active", filledAt: start - 600, fillObservedAt: start - 300 };
  assert.equal(observe(bars, active).status, "sl");
  assert.equal(observe(bars.slice(1)).status, "unresolved");
});

test("a closed candle spanning the news cutoff cannot invent a pending fill", () => {
  const cutoff = start - 150;
  const window = { eventId: "cpi", title: "CPI", knownAt: start - 3600,
    from: cutoff, until: start + 300 };
  const input = {
    market: "XAUUSD", mode: "live", macroAt: neutral, asOf: start,
    previousSignals: [seed], options: { newsSchedule: [window] },
  };
  const withBar = bar => evaluateGoldenSignals({ ...input, frames: { "5m": [bar] } }).signals[0];
  assert.equal(withBar(m5(start - 300, 103, 104, 99, 102)).status, "unresolved");
  assert.equal(withBar(m5(start - 300, 103, 104, 101, 102)).status, "cancelled");
  assert.equal(withBar(m5(start - 300, 99, 104, 98, 102)).status, "active");
});

test("conflict guards active positions against an opposite limit with a nearly spent TP", () => {
  const prior = { ...seed, status: "active", score: 86, filledAt: start - 600, fillObservedAt: start - 300 };
  const signal = { ...seed, id: "sell", timeframe: "30m", side: "sell", score: 96, createdAt: start - 295,
    entry: 119, tp: 102, sl: 124 };
  const bar = m5(start - 600, 106, 108, 103, 105);
  const result = planGoldConflict({ signal, existing: [prior], structure: true, priorStructure: () => -1,
    requireRoom: true, quote: () => ({ at: bar.end, bar, frame: "5m" }) });
  assert.match(result.reason, /TP setup lawan terlalu dekat/);
  assert.deepEqual(result.changes, []);
});
