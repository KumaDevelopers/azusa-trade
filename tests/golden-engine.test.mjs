import { test } from "node:test";
import assert from "node:assert/strict";
import { advanceGoldenSignal, candleLimit, defaultCosts, evaluateGoldenSignals, GOLDEN_FRAMES, GOLDEN_VERSION, summarizeGoldenSignals } from "../lib/golden-engine.mjs";
import { frames as periods } from "../lib/instruments.mjs";
import { applyDollarTrend } from "../lib/dollar-context.mjs";
import { signalVisuals } from "../lib/golden-display.mjs";

const NOW = 1_700_000_100; // An exact M5 close.
const COSTS = { spread: .01, commission: 0, slippage: .01 };
const macro = (timestamp = NOW, extras = {}) => ({ available: true, fresh: true, allowNewSignals: true, blocked: false, bias: "bullish", knownAt: timestamp - 1, validUntil: timestamp + 120, ...extras });
function trend(frame, count = 90, end = NOW) {
  const period = periods[frame];
  return Array.from({ length: count }, (_, index) => {
    const close = 100 + index * .04 + Math.sin(index * .3) * .04;
    const time = end - (count - index) * period;
    return { time, end: time + period, open: close - .04, high: close + .3, low: close - .3, close, volume: 100, closed: true };
  });
}
function setupFrames() {
  const frames = Object.fromEntries(["5m", "15m", "1h"].map(frame => [frame, trend(frame)]));
  const bars = frames["5m"], previous = bars.at(-2);
  bars[bars.length - 1] = { ...bars.at(-1), open: previous.close - .05, high: previous.high + .4, low: Math.min(...bars.slice(-11, -1).map(b => b.low)) - .12, close: previous.high + .25, volume: 200 };
  return frames;
}
function goldFrames() {
  const frames = setupFrames();
  const bars = trend("30m");
  const level = Math.max(...bars.slice(-14, -2).map(candle => candle.high));
  const close = level + .30;
  Object.assign(bars.at(-2), { open: level - .38, high: level + .22, low: level - .43, close: level + .14 });
  Object.assign(bars.at(-1), { open: level - .03, high: level + .35, low: level - .05, close });
  Object.assign(frames["5m"].at(-1), { open: close - .07, high: close + .05, low: close - .10, close });
  frames["5m"].push(bar(level + .12, level + .30, level + .03, level + .26));
  frames["30m"] = bars;
  frames["4h"] = trend("4h");
  return frames;
}
function evaluate(overrides = {}) {
  return evaluateGoldenSignals({ market: "BTCUSDT", frames: setupFrames(), asOf: NOW, fundamental: macro(), costs: COSTS, ...overrides, options: { ...overrides.options, cryptoStrategy: "legacy-v428" } });
}
function issued(overrides = {}) {
  return { id: "issued-fixture", version: GOLDEN_VERSION, market: "BTCUSDT", timeframe: "1h", executionTimeframe: "5m", setupKey: "fixed-fixture", mode: "live", side: "buy", method: "liquidity-sweep", status: "pending", createdAt: NOW, issuedAt: NOW, sourceClosedAt: NOW, validFrom: NOW, expiresAt: NOW + 3600,
    entry: 100, entryLow: 99.9, entryHigh: 100.1, sl: 98, tp: 104.4, risk: 2, riskWithCosts: 2.2, costs: { spread: .1, commission: .05, slippage: .05 }, tick: .01, lastEvaluatedAt: NOW, reasons: [], ...overrides };
}
const bar = (open, high, low, close, time = NOW) => ({ time, end: time + 300, open, high, low, close, volume: 100, closed: true });

test("input is hard capped per timeframe at crypto400 / gold-forex180", () => {
  for (const market of ["BTCUSDT", "ETHUSDT", "XAUUSD", "EURUSD"]) {
    const result = evaluate({ market, frames: Object.fromEntries(GOLDEN_FRAMES.map(tf => [tf, trend(tf, 600)])) });
    assert.equal(candleLimit(market), market.includes("USDT") ? 400 : 180);
    for (const row of Object.values(result.coverage)) assert.equal(row.bars, candleLimit(market));
    assert.equal(result.limits.perTimeframe, candleLimit(market));
  }
});

test("genuine confirmed sweep publishes a limit with structural stop and net RR", () => {
  const { signals } = evaluate();
  assert.equal(signals.length, 1);
  const s = signals[0];
  assert.equal(s.method, "liquidity-sweep");
  assert.equal(s.side, "buy"); // M5 crypto is not forcibly reversed.
  assert.equal(s.status, "pending");
  assert.ok(s.sl < s.entry && s.entry < setupFrames()["5m"].at(-1).close && s.entry < s.tp);
  assert.ok(s.netRR >= 1.45);
  assert.ok(s.score >= 82);
  assert.match(s.scoreMeaning, /bukan probabilitas/);
  assert.equal(s.executionTimeframe, "5m");
});

test("an M5 bounce inside the pullback swing and a failed breakout stay off the limit ledger", () => {
  const frames = setupFrames();
  const bars = frames["5m"];
  const failedRecovery = [
    [103.17, 104.10, 103.10, 104.02],
    [104.03, 104.25, 103.68, 103.84],
    [103.82, 103.88, 103.45, 103.51],
    [103.52, 103.54, 103.13, 103.22],
    [103.22, 103.86, 103.20, 103.79],
  ];
  for (const [index, ohlc] of failedRecovery.entries()) {
    const barsAgo = failedRecovery.length - index;
    bars[bars.length - barsAgo] = bar(...ohlc, NOW - barsAgo * 300);
  }
  for (const mode of ["live", "technical-replay"]) {
    const report = evaluate({ market: "EURUSD", frames, mode });
    const candidates = report.candidates.filter(s => s.sourceClosedAt === NOW);
    const pullback = candidates.find(s => s.method === "trend-pullback");
    assert.deepEqual(pullback.rejectionReasons, ["Pullback belum ditutup melewati swing tiga candle sebelumnya."]);
    assert.ok(candidates.find(s => s.method === "break-retest").rejectionReasons.some(reason => /kembali di dalam range/.test(reason)));
    assert.ok(!report.signals.some(s => s.sourceClosedAt === NOW));
  }
});

test("live publication is now, never the earlier source candle time, and never fills retroactively", () => {
  const result = evaluate({ asOf: NOW + 15, fundamental: macro(NOW + 15) });
  assert.equal(result.signals.length, 1);
  const s = result.signals[0];
  assert.equal(s.sourceClosedAt, NOW);
  assert.equal(s.createdAt, NOW + 15);
  assert.equal(s.issuedAt, NOW + 15);
  assert.equal(s.validFrom, NOW + 300);
  const tooEarly = advanceGoldenSignal(s, bar(s.entry, s.tp + 1, s.sl - 1, s.entry, NOW));
  assert.equal(tooEarly.status, "pending");
  assert.equal(tooEarly.filledAt, null);
});

test("same source frames, clock, and ledger produce identical IDs and levels in every chart view", () => {
  const a = evaluate({ chartFrame: "5m" });
  const b = evaluate({ chartFrame: "1w" });
  assert.deepEqual(a.signals, b.signals);
  assert.deepEqual(a.metrics, b.metrics);
  const later = evaluate({ asOf: NOW + 20, fundamental: macro(NOW + 20), previousSignals: a.signals, costs: { spread: 20, commission: 20, slippage: 20 } });
  assert.equal(later.signals.length, 1);
  for (const key of ["entry", "entryLow", "entryHigh", "sl", "tp", "costs", "issuedAt", "id"]) assert.deepEqual(later.signals[0][key], a.signals[0][key]);
});

test("unconfirmed and future source/HTF candles cannot create or alter a past signal", () => {
  const initial = evaluate();
  const frames = setupFrames();
  for (const tf of Object.keys(frames)) frames[tf].push({ ...frames[tf].at(-1), time: NOW, end: NOW + periods[tf], open: 100, high: 10000, low: .1, close: .1, closed: true });
  assert.deepEqual(evaluate({ frames }).signals, initial.signals);
  const noClosedSetup = setupFrames();
  noClosedSetup["5m"].at(-1).closed = false;
  assert.equal(evaluate({ frames: noClosedSetup }).signals.length, 0);
});

test("missing, future, stale, conflicting, and opposing fundamentals never become GOLDEN", () => {
  for (const context of [null, macro(NOW + 30), macro(NOW - 500), macro(NOW, { bias: "mixed" }), macro(NOW, { bias: "bearish" }), macro(NOW, { available: false }), macro(NOW, { blocked: true, allowNewSignals: false, reason: "Blok CPI" })]) {
    const result = evaluate({ fundamental: context });
    assert.equal(result.signals.length, 0, JSON.stringify(context));
    assert.ok(result.candidates.length > 0);
  }
  assert.equal(evaluate({ fundamental: macro(NOW, { bias: "neutral" }) }).signals.length, 1);
});

test("post-news signal needs a source close after the required settling timestamp", () => {
  const result = evaluate({ asOf: NOW + 30, fundamental: macro(NOW + 30, { priceConfirmationAfter: NOW + 10 }) });
  assert.equal(result.signals.length, 0);
  assert.ok(result.candidates.some(s => s.rejectionReasons.some(reason => /setelah periode reaksi news/.test(reason))));
});

test("cached candles cannot issue when their source request failed, or execution feed failed", () => {
  for (const frameAvailability of [{ "5m": { available: false, reason: "request failed", checkedAt: NOW } }]) {
    const result = evaluate({ frameAvailability });
    assert.equal(result.signals.length, 0);
    assert.equal(result.coverage["5m"].status, "unavailable");
  }
});

test("no HTF fallback can silently approve an unconfirmed higher trend", () => {
  const frames = setupFrames();
  delete frames["15m"];
  const result = evaluate({ frames });
  assert.equal(result.signals.length, 0);
  assert.ok(result.rejections.some(r => /belum cukup/.test(r.reason)));
});

test("plain limit touch is not fill; a penetrating subsequent candle can fill", () => {
  const signal = issued();
  assert.equal(advanceGoldenSignal(signal, bar(101, 102, 100, 101)).status, "pending");
  const filled = advanceGoldenSignal(signal, bar(101, 102, 99.8, 101));
  assert.equal(filled.status, "active");
  assert.equal(filled.entry, signal.entry);
  assert.equal(filled.fillPrice, signal.entry);
  assert.equal(filled.filledAt, NOW);
});

test("an unfilled limit is cancelled when price clearly reaches TP first", () => {
  for (const side of ["buy", "sell"]) {
    const buy = side === "buy";
    const signal = issued({ side, sl: buy ? 98 : 102, tp: buy ? 104 : 96 });
    const noFill = buy ? bar(102, 105, 101, 103) : bar(98, 99, 95, 97);
    const targetAtOpen = buy ? bar(104, 105, 97, 101) : bar(96, 103, 95, 99);
    for (const candle of [noFill, targetAtOpen]) {
      const cancelled = advanceGoldenSignal(signal, candle);
      assert.equal(cancelled.status, "cancelled");
      assert.equal(cancelled.resolvedAt, NOW + 300);
      assert.equal(advanceGoldenSignal(cancelled, bar(100, 106, 94, 100, NOW + 300)).status, "cancelled");
    }
  }
});

test("a pre-upgrade live limit keeps its levels and original execution rules after reload", () => {
  const legacy = issued({ version: "3.0.0" });
  const frames = setupFrames();
  frames["5m"].push(bar(102, 105, 101, 103));
  const asOf = NOW + 300;
  const result = evaluate({
    frames, asOf, previousSignals: [legacy],
    macroAt: at => macro(at),
  });
  const restored = result.signals.find(s => s.id === legacy.id);
  assert.equal(restored.status, "pending");
  assert.equal(restored.lastEvaluatedAt, asOf);
  assert.deepEqual([restored.entry, restored.sl, restored.tp], [legacy.entry, legacy.sl, legacy.tp]);
});

test("an M5 shock cancels an untouched limit without recording a loss", () => {
  for (const side of ["buy", "sell"]) {
    const buy = side === "buy";
    const signal = issued({ side, sl: buy ? 98 : 102, tp: buy ? 107 : 93 });
    const candle = buy ? bar(102, 105, 101, 103) : bar(98, 99, 95, 97);
    const cancelled = advanceGoldenSignal(signal, {
      ...candle, pendingVolatilityReference: { atr: 1, previousClose: candle.open },
    });
    assert.equal(cancelled.status, "cancelled");
    assert.match(cancelled.resolution, /rentang M5 melonjak/);
    assert.equal(cancelled.r, undefined);
    assert.equal(cancelled.filledAt, undefined);
    assert.equal(summarizeGoldenSignals([cancelled], "live").losses, 0);
  }
});

test("an M5 shock preserves confirmed fills and leaves unknown fill order unscored", () => {
  const volatile = (candle, previousClose) => ({
    ...candle, pendingVolatilityReference: { atr: 1, previousClose },
  });
  const crossing = volatile(bar(102, 106, 97, 103), 102);
  const unknown = advanceGoldenSignal(issued(), crossing);
  assert.equal(unknown.status, "unresolved");
  assert.equal(unknown.r, undefined);
  assert.equal(advanceGoldenSignal(issued({ status: "active", filledAt: NOW - 300 }), crossing).status, "sl");
  assert.equal(advanceGoldenSignal(issued(), volatile(bar(99.5, 104, 97, 101), 102)).status, "sl");
  const openingShock = advanceGoldenSignal(issued(), volatile(bar(104, 106, 97, 101), 102));
  assert.equal(openingShock.status, "cancelled");
  assert.equal(openingShock.r, undefined);
});

test("a fresh forming M5 candle can cancel a live pending limit before close", () => {
  const signal = issued({ version: "4.25.0", tp: 120 });
  const previous = trend("5m");
  const open = previous.at(-1).close;
  const forming = { ...bar(open, open + 3, open - .1, open + 2), closed: false };
  const result = (latest, checkedAt, asOf = NOW + 120) => evaluate({
    frames: { "5m": [...previous, latest] }, previousSignals: [signal], asOf,
    frameAvailability: { "5m": { available: true, checkedAt } },
  }).signals.find(s => s.id === signal.id);
  const cancelled = result(forming, NOW + 118);
  assert.equal(cancelled.status, "cancelled");
  assert.equal(cancelled.resolvedAt, NOW + 120);
  assert.equal(cancelled.lastEvaluatedAt, NOW);
  assert.equal(cancelled.r, undefined);
  assert.deepEqual([cancelled.entry, cancelled.sl, cancelled.tp], [signal.entry, signal.sl, signal.tp]);
  assert.equal(result(forming, NOW + 10).status, "pending");
  assert.equal(result(forming, NOW + 121).status, "pending");
  assert.equal(result({ ...forming, low: 97 }, NOW + 118).status, "pending");
  assert.equal(result({ ...forming, low: 97, closed: true }, NOW + 300, NOW + 300).status, "unresolved");
});

test("SL takes priority for an ambiguous fill/TP/SL candle and costs are deducted", () => {
  const signal = issued();
  const result = advanceGoldenSignal(signal, bar(101, 106, 97, 103));
  assert.equal(result.status, "sl");
  assert.equal(result.ambiguous, true);
  assert.ok(Math.abs(result.r + 1) < 1e-8);
  assert.equal(result.sl, signal.sl);
  assert.equal(result.tp, signal.tp);
});

test("target touched before an uncertain limit fill does not create a win", () => {
  const result = advanceGoldenSignal(issued(), bar(102, 106, 99.5, 101));
  assert.equal(result.status, "active");
  assert.equal(result.fillBarTargetAmbiguous, true);
  assert.equal(result.r, undefined);
  const targetAfter = advanceGoldenSignal(result, bar(101, 105, 100, 104.5, NOW + 300));
  assert.equal(targetAfter.status, "tp");
  assert.ok(targetAfter.r < (targetAfter.tp - targetAfter.entry) / targetAfter.risk);
});

test("known favorable opening gap resolves an existing position at TP before later intrabar SL", () => {
  const result = advanceGoldenSignal(issued({ status: "active", filledAt: NOW - 300 }), bar(106, 107, 97, 99));
  assert.equal(result.status, "tp");
  assert.equal(result.exit, 104.4);
  assert.equal(result.ambiguous, false);
});

test("adverse opening gaps are counted beyond one R, and sell fills are symmetric", () => {
  const loss = advanceGoldenSignal(issued({ status: "active", filledAt: NOW - 300 }), bar(95, 101, 94, 99));
  assert.equal(loss.status, "sl");
  assert.ok(loss.r < -2);
  const sell = issued({ side: "sell", sl: 102, tp: 95.6 });
  assert.equal(advanceGoldenSignal(sell, bar(99, 100, 98, 99)).status, "pending");
  const short = advanceGoldenSignal(sell, bar(99, 103, 94, 96));
  assert.equal(short.status, "sl");
  assert.ok(short.r < 0);
});

test("expiry prevents new fill and cannot remove previously filled active positions", () => {
  const signal = issued({ expiresAt: NOW });
  assert.equal(advanceGoldenSignal(signal, bar(101, 106, 97, 103)).status, "expired");
  assert.equal(advanceGoldenSignal({ ...signal, status: "active" }, bar(101, 102, 99, 101)).status, "active");
});

test("interior missing candle prevents fabricated TP, even when old bars precede the gap", () => {
  const previous = issued({ status: "active", filledAt: NOW - 300 });
  const frames = { "5m": [bar(100, 101, 99, 100, NOW - 600), bar(103, 106, 102, 105, NOW + 600)] };
  const result = evaluate({ frames, previousSignals: [previous], asOf: NOW + 900, fundamental: macro(NOW + 900) });
  assert.equal(result.signals[0].status, "unresolved");
  assert.equal(result.metrics.closed, 0);
  assert.equal(result.metrics.unresolved, 1);
});

test("empty execution feed does not pretend an unobserved limit expired without fill", () => {
  const result = evaluate({ frames: {}, previousSignals: [issued({ expiresAt: NOW + 600 })], asOf: NOW + 1200, fundamental: macro(NOW + 1200) });
  assert.notEqual(result.signals[0].status, "expired");
  assert.equal(result.metrics.closed, 0);
});

test("H1 source signals use M5 outcome candles, preserving fixed origin timeframe and levels", () => {
  const previous = issued({ status: "active", filledAt: NOW - 300 });
  const result = evaluate({ frames: { "5m": [bar(101, 105, 100, 104.6)] }, asOf: NOW + 300, previousSignals: [previous], macroAt: time => macro(time) });
  assert.equal(result.signals[0].timeframe, "1h");
  assert.equal(result.signals[0].status, "tp");
  assert.equal(result.signals[0].resolvedAt, NOW + 300);
});

test("pending limits stop on current news poll without waiting for a source candle close", () => {
  const signal = issued({ validFrom: NOW + 300, timeframe: "1w" });
  const result = evaluate({ asOf: NOW + 60, frames: {}, previousSignals: [signal], fundamental: macro(NOW + 60, { blocked: true, allowNewSignals: false, reason: "CPI blackout" }) });
  assert.equal(result.signals[0].status, "cancelled");
  assert.equal(result.signals[0].cancelledAt, NOW + 60);
  const possibleFill = evaluate({ asOf: NOW + 60, frames: {}, previousSignals: [issued()], fundamental: macro(NOW + 60, { blocked: true, allowNewSignals: false }) });
  assert.equal(possibleFill.signals[0].status, "unresolved");
  assert.equal(possibleFill.metrics.closed, 0);
});

test("a news window wholly inside an execution candle cannot produce an ambiguous fill win", () => {
  const result = evaluate({ asOf: NOW + 300, frames: { "5m": [bar(102, 106, 99, 105)] }, previousSignals: [issued()], macroAt: time => macro(time, { entryBlackouts: [{ from: NOW + 100, until: NOW + 200, knownAt: NOW - 100 }] }) });
  assert.equal(result.signals[0].status, "unresolved");
  assert.equal(result.metrics.wins, 0);
});

test("fundamental changes cannot cancel a position that already existed at the candle open", () => {
  const result = evaluate({ asOf: NOW + 300, frames: { "5m": [bar(99.8, 105, 99, 104.6)] }, previousSignals: [issued()], macroAt: time => macro(time, { entryBlackouts: [{ from: NOW + 100, until: NOW + 200, knownAt: NOW - 100 }] }) });
  assert.equal(result.signals[0].status, "tp");
});

test("technical replay is explicitly not live fundamental evidence", () => {
  const result = evaluate({ mode: "technical-replay", fundamental: null });
  assert.ok(result.signals.length > 0);
  assert.equal(result.signals[0].mode, "technical-replay");
  assert.equal(result.signals[0].tier, "TECHNICAL REPLAY");
  assert.equal(result.metrics.targetVerified, false);
  assert.ok(result.warnings.some(warning => /bukan bukti winrate live/.test(warning)));
  assert.equal(evaluate({ previousSignals: result.signals }).signals.filter(s => s.mode === "technical-replay").length, 0);
});

test("metrics count only resolved net outcomes and expose uncertainty, costs, losses, and missing outcomes", () => {
  const samples = [
    issued({ id: "a", status: "tp", r: 1.5, resolvedAt: NOW + 1 }),
    issued({ id: "b", status: "sl", r: -1, resolvedAt: NOW + 2, ambiguous: true }),
    issued({ id: "c", status: "sl", r: -1.2, resolvedAt: NOW + 3 }),
    issued({ id: "d", status: "expired" }), issued({ id: "e", status: "unresolved" }), issued({ id: "f", status: "pending" }),
  ];
  const metrics = summarizeGoldenSignals(samples);
  assert.equal(metrics.closed, 3);
  assert.equal(metrics.wins, 1);
  assert.equal(metrics.losses, 2);
  assert.equal(metrics.unresolved, 1);
  assert.ok(Math.abs(metrics.winRate - 100 / 3) < 1e-7);
  assert.equal(metrics.netR, -.7);
  assert.equal(metrics.maxDrawdownR, 2.2);
  assert.equal(metrics.ambiguousBars, 1);
  assert.ok(metrics.winRateCI95[0] < metrics.winRate && metrics.winRateCI95[1] > metrics.winRate);
  assert.equal(metrics.targetWinRate, 80);
  assert.equal(metrics.targetVerified, false);
  assert.equal(summarizeGoldenSignals([]).winRate, null);
  assert.equal(summarizeGoldenSignals([samples[0]]).profitFactor, null);
  assert.equal(summarizeGoldenSignals([samples[0]]).targetVerified, false);
  assert.ok(defaultCosts("BTCUSDT", 100000).spread > 0);
});


test("stale confirmed M5 prevents new higher-frame signals even when fetch status says available", () => {
  const frames = setupFrames();
  const original = frames["5m"];
  frames["15m"] = original.map(b => ({ ...b, time: NOW - (NOW - b.time) * 3, end: NOW - (NOW - b.end) * 3 }));
  frames["1h"] = trend("1h");
  frames["4h"] = trend("4h");
  frames["5m"] = trend("5m", 90, NOW - 900);
  frames["5m"].push({ ...original.at(-1), time: NOW, end: NOW + 300, closed: false });
  const result = evaluate({ frames, frameAvailability: { "5m": { available: true, checkedAt: NOW } } });
  assert.equal(result.coverage["5m"].status, "stale");
  assert.equal(result.signals.length, 0);
  assert.ok(result.warnings.some(warning => /seluruh sinyal Golden baru ditahan/.test(warning)));
});


test("failed required HTF fetch cannot approve a candidate using cached confirmation candles", () => {
  const result = evaluate({ frameAvailability: { "15m": { available: false, reason: "timeout", checkedAt: NOW } } });
  assert.equal(result.signals.length, 0);
  assert.ok(result.candidates.some(candidate => candidate.htf.some(context => context.timeframe === "15m" && context.status === "unavailable")));
  assert.ok(result.rejections.some(rejection => /timeframe konfirmasi belum cukup/.test(rejection.reason)));
  // Required higher timeframe data must be available; neutral secondary is allowed.
  const missingSecondary = evaluate({ frameAvailability: { "1h": { available: false, reason: "timeout", checkedAt: NOW } } });
  assert.equal(missingSecondary.signals.length, 0);
  const candidate = missingSecondary.candidates.find(c => c.timeframe === "5m" && c.method === "liquidity-sweep");
  assert.ok(candidate);
  assert.equal(candidate.htf.find(context => context.timeframe === "15m").status, "confirmed");
  assert.equal(candidate.htf.find(context => context.timeframe === "1h").status, "unavailable");
  assert.ok(candidate.rejectionReasons.includes("Konfirmasi multi-timeframe belum lengkap."));
  const restored = evaluate();
  assert.equal(restored.signals.length, 1);
  assert.ok(restored.signals[0].htf.every(context => context.status === "confirmed" && context.trend === 1));
});

test('technical replay and live plans cannot share an ID or enter each other ledger', () => {
  const live = evaluate().signals[0];
  const replay = evaluate({mode: 'technical-replay'}).signals.find(s => s.sourceClosedAt === live.sourceClosedAt);
  assert.ok(replay);
  assert.notEqual(replay.id, live.id);
  assert.equal(replay.mode, 'technical-replay');
  assert.equal(evaluate({previousSignals: [replay]}).signals[0].mode, 'live');
});

test("XAU M30 breakout retest uses M5 for execution", () => {
  const result = evaluate({ market: "XAUUSD", frames: goldFrames(), asOf: NOW + 305, mode: "technical-replay" });
  assert.ok(result.signals.length > 0);
  assert.equal(result.diagnostics["5m"].published, 0);
  assert.equal(result.diagnostics["30m"].published, result.signals.length);
  assert.equal(result.coverage["5m"].cap, 180);
  assert.ok(result.signals.every(s => s.timeframe === "30m" && s.executionTimeframe === "5m"));
});

test("XAU publishes a confirmed breakout and retest as a limit before observing a later TP", () => {
  const frames = goldFrames();
  const asOf = NOW + 305;
  assert.equal(evaluate({ market: "XAUUSD", frames }).signals.length, 0);
  const live = evaluate({ market: "XAUUSD", frames, asOf, fundamental: macro(asOf) }).signals[0];
  assert.equal(live.method, "break-retest");
  assert.equal(live.timeframe, "30m");
  assert.equal(live.executionTimeframe, "5m");
  assert.equal(live.status, "pending");
  assert.equal(live.filledAt, null);
  assert.equal(live.confirmationClosedAt, NOW + 300);
  assert.equal(live.validFrom, NOW + 600);
  assert.ok(live.entry < frames["30m"].at(-1).close);
  assert.ok(live.sl < frames["30m"].at(-1).low);
  assert.ok(live.tp > frames["30m"].at(-1).close);
  assert.ok(live.netRR >= .475 && live.netRR <= .515);
  assert.match(live.targetBasis, /0,5R/);
  assert.equal(evaluate({ market: "XAUUSD", frames, asOf, fundamental: null }).signals.length, 0);

  const aboveEntry = live.entry + .05;
  frames["5m"].push(bar(aboveEntry, aboveEntry + .02, aboveEntry - .02, aboveEntry, NOW + 300));
  frames["5m"].push(bar(live.entry - .02, live.tp + .05, live.entry - .04, live.tp + .02, NOW + 600));
  const report = evaluate({ market: "XAUUSD", frames, asOf: NOW + 900, mode: "technical-replay" });
  const observed = report.signals.find(s => s.sourceClosedAt === NOW);
  assert.equal(observed.status, "tp");
  assert.equal(observed.filledAt, NOW + 600);
  assert.ok(observed.r > 0);
});

test("XAU waits for the next closed M5 candle if the first retest leaves insufficient room", () => {
  const frames = goldFrames();
  const first = frames["5m"].at(-1);
  const retest = { ...first, time: NOW + 300, end: NOW + 600 };
  first.high = first.close + .16;
  first.close += .13;
  frames["5m"].push(retest);

  for (const mode of ["live", "technical-replay"]) {
    const scan = asOf => evaluate({ market: "XAUUSD", frames, asOf, mode, fundamental: macro(asOf) });
    const early = scan(NOW + 305);
    assert.equal(early.signals.length, 0);
    assert.ok(early.rejections.some(row => /Ruang entry dan TP setelah konfirmasi/.test(row.reason)));
    assert.equal(early.candidates.filter(candidate => candidate.method === "break-retest" && candidate.sourceClosedAt === NOW).length, 1);
    const confirmed = scan(NOW + 605);
    const signal = confirmed.signals.find(candidate => candidate.sourceClosedAt === NOW);
    assert.equal(signal.confirmationClosedAt, NOW + 600);
    assert.equal(signal.validFrom, NOW + 900);
    assert.equal(signal.status, "pending");
    assert.ok(!confirmed.candidates.some(candidate => candidate.id === signal.id));
  }
});

test("XAU M15 sweep publishes a real limit in live and replay, then records a confirmed fill", () => {
  const frames = setupFrames();
  frames["4h"] = trend("4h");
  const m15 = frames["15m"].map((candle, i) => {
    const shift = i * .09;
    return { ...candle, open: candle.open + shift, high: candle.high + shift, low: candle.low + shift, close: candle.close + shift };
  });
  const zone = Math.min(...m15.slice(-13, -1).map(candle => candle.low));
  const sweep = m15.at(-1);
  Object.assign(sweep, { open: zone + .16, high: zone + .58, low: zone - .14, close: zone + .52, volume: 200 });
  frames["15m"] = m15;
  frames["5m"][frames["5m"].length - 1] = bar(sweep.open, sweep.high, sweep.low, sweep.close, NOW - 300);
  const asOf = NOW + 5;
  const fundamental = macro(asOf, { bias: "neutral", dollarTrend: { direction: 0 } });
  const input = { market: "XAUUSD", frames, asOf, fundamental };
  const live = evaluate(input).signals.find(signal => signal.method === "gold-m15-sweep");
  const replay = evaluate({ ...input, mode: "technical-replay" }).signals.find(signal => signal.method === "gold-m15-sweep");
  assert.ok(live && replay);
  assert.deepEqual([live.entry, live.tp, live.sl], [replay.entry, replay.tp, replay.sl]);
  assert.equal(live.timeframe, "15m");
  assert.equal(live.executionTimeframe, "5m");
  assert.equal(live.status, "pending");
  assert.equal(live.validFrom, NOW + 300);
  assert.ok(live.sl < live.entry && live.entry < sweep.close && sweep.close < live.tp);
  assert.equal(evaluate({ ...input, fundamental: null }).signals.length, 0);
  const withoutClose = { ...frames, "5m": frames["5m"].slice(0, -1) };
  assert.equal(evaluate({ ...input, frames: withoutClose, mode: "technical-replay" }).signals.length, 0);

  // Price reached TP before validity: this is not a filled position.
  const invalidFrames = structuredClone(frames);
  invalidFrames["5m"].push(bar(live.entry, live.tp + .1, live.sl - .1, live.tp, NOW));
  const invalid = evaluate({ ...input, frames: invalidFrames, asOf: NOW + 300, mode: "technical-replay" }).signals.find(signal => signal.id === replay.id);
  assert.equal(invalid.status, "cancelled");
  assert.equal(invalid.filledAt, null);
  frames["5m"].push(bar(live.entry, live.entry + .03, live.entry - .03, live.entry, NOW));
  frames["5m"].push(bar(live.entry - .03, live.tp + .05, live.entry - .06, live.tp, NOW + 300));
  const result = evaluate({ ...input, asOf: NOW + 600, mode: "technical-replay" }).signals.find(signal => signal.id === replay.id);
  assert.equal(result.status, "tp");
  assert.equal(result.filledAt, NOW + 300);
  const { labels } = signalVisuals([result], { bars: frames["5m"], period: 300, selectedId: result.id });
  assert.match(labels[0].text, /^SIM · Signal BUY TP/);
});

test("XAU ignores incomplete sweep structures and preserves earlier orders", () => {
  const frames = setupFrames();
  frames["30m"] = frames["5m"].map(candle => ({
    ...candle, time: NOW - (NOW - candle.time) * 6, end: NOW - (NOW - candle.end) * 6,
  }));
  frames["4h"] = trend("4h");
  const report = evaluate({ market: "XAUUSD", frames });
  assert.deepEqual(report.methods, ["gold-snr-continuation-v432", "gold-snr-break-v432", "gold-snr-flip-v432", "gold-snr-reclaim-v432", "regime-pullback-v428", "regime-reclaim-v428", "gold-m5-compact-retest", "gold-m5-micro-retest", "trend-resume", "range-edge-retest", "structure-retest", "impulse-base-retest", "gold-m5-sweep", "gold-m15-sweep", "gold-m30-sweep", "gold-h1-sweep", "gold-h4-sweep", "gold-d1-sweep", "gold-w1-sweep", "break-retest", "zone-rejection", "smc-sweep", "liquidity-sweep", "trend-pullback", "range-rotation", "gold-swing-pullback", "gold-swing-range", "gold-channel-reclaim", "gold-directional-retest", "gold-channel-correction", "gold-swing-structure", "gold-swing-rotation", "gold-swing-trigger", "gold-m5-structure-v430", "gold-m5-edge-v430"]);
  // Incomplete M30 sweep must still fail; the newly enabled M5 route is independent.
  assert.equal(report.signals.filter(signal => signal.timeframe === "30m").length, 0);

  for (const version of ["3.9.0", "4.1.0", "4.2.0", "4.3.0", "4.4.0", "4.5.0", "4.6.0", "4.7.0", "4.10.0", "4.12.0", "4.12.1", "4.14.0"]) {
    const previous = issued({ version, market: "XAUUSD", timeframe: "30m" });
    const restored = evaluate({ market: "XAUUSD", frames, previousSignals: [previous] }).signals.find(s => s.id === previous.id);
    assert.deepEqual([restored.entry, restored.sl, restored.tp], [previous.entry, previous.sl, previous.tp]);
    assert.equal(restored.version, version);
    assert.equal(restored.status, "pending");
    const missed = advanceGoldenSignal(restored, bar(102, 105, 101, 103));
    assert.equal(missed.status, "cancelled");
  }
});

test("XAU rejects a retest that wicks too far back into the breakout range in either direction", () => {
  const frames = goldFrames();
  const retest = frames["30m"].at(-1);
  retest.low -= .37;
  const reversed = Object.fromEntries(Object.entries(frames).map(([frame, bars]) => [
    frame, bars.map(bar => ({
      ...bar, open: 210 - bar.open, close: 210 - bar.close, high: 210 - bar.low, low: 210 - bar.high,
    })),
  ]));
  for (const prices of [frames, reversed]) {
    const result = evaluate({ market: "XAUUSD", frames: prices, fundamental: macro(NOW, { bias: "neutral" }) });
    assert.equal(result.signals.length, 0);
    assert.ok(result.candidates.some(candidate => candidate.rejectionReasons.includes(
      "Retest XAUUSD masuk terlalu jauh kembali ke range breakout.",
    )));
  }
});

test("XAU M30 replay does not infer a limit when M5 coverage begins after the setup", () => {
  const frames = goldFrames();
  frames["5m"] = frames["5m"].slice(-1).map(candle => ({ ...candle, time: NOW + 300, end: NOW + 600 }));
  const report = evaluate({ market: "XAUUSD", frames, asOf: NOW + 605, mode: "technical-replay" });
  assert.equal(report.signals.length, 0);
});

test("XAU discards a setup when the confirmation candle already broke its structural stop", () => {
  const frames = goldFrames();
  const asOf = NOW + 305;
  const signal = evaluate({ market: "XAUUSD", frames, asOf, fundamental: macro(asOf) }).signals[0];
  frames["5m"].at(-1).low = signal.sl - .03;
  for (const mode of ["live", "technical-replay"]) {
    const report = evaluate({ market: "XAUUSD", frames, asOf, mode, fundamental: macro(asOf) });
    assert.equal(report.signals.length, 0);
    assert.ok(report.candidates.some(candidate => candidate.rejectionReasons.includes(
      "Harga sudah melewati batas setup sebelum retest M5 terkonfirmasi.",
    )));
  }
});

test("DXY biases new XAU entries while a published limit keeps its calendar and price rules", () => {
  const frames = goldFrames();
  const asOf = NOW + 305;
  const priceTrend = (direction, at) => ({ status: "ready", direction,
    observedAt: at, closedAt: NOW, expiresAt: at + 7200, changePct: direction * .25,
  });
  const macroWithDxy = (at, direction) => applyDollarTrend(
    macro(at, { bias: "neutral", assetBias: 0 }), priceTrend(direction, at), at);
  const blocked = evaluate({ market: "XAUUSD", frames, asOf, macroAt: at => macroWithDxy(at, 1) });
  assert.equal(blocked.signals.length, 0);
  assert.ok(blocked.candidates.some(candidate => candidate.rejectionReasons.includes(
    "Arah teknikal berlawanan dengan bias fundamental.",
  )));
  const published = evaluate({ market: "XAUUSD", frames, asOf, macroAt: at => macroWithDxy(at, -1) }).signals[0];
  assert.equal(published.side, "buy");
  assert.equal(published.fundamental.dollarTrend.direction, -1);
  const afterFlip = evaluate({ market: "XAUUSD", frames, asOf: asOf + 5,
    macroAt: at => macroWithDxy(at, 1), previousSignals: [published] }).signals[0];
  assert.equal(afterFlip.status, "pending");
  assert.equal(afterFlip.sl, published.sl);
});

test("XAU M30 replay uses sequential M5 outcomes after the last source candle", () => {
  const seed = issued({ market: "XAUUSD", timeframe: "30m", mode: "technical-replay" });
  const frames = {
    "30m": [bar(102, 103, 99, 101, NOW - 300)],
    "5m": [bar(99.8, 103, 99.5, 102), bar(102, 105, 101, 104, NOW + 300)],
  };
  const { signals } = evaluate({ market: "XAUUSD", frames, asOf: NOW + 600, previousSignals: [seed], mode: "technical-replay" });
  assert.equal(signals[0].timeframe, "30m");
  assert.equal(signals[0].status, "tp");
  assert.equal(signals[0].resolvedAt, NOW + 600);
});

test('recent setup can be published now after a quiet follow-up, never backdated', () => {
  const original = evaluate().signals[0];
  const frames = setupFrames();
  const mid = (original.entry + original.tp) / 2;
  const margin = Math.min((original.tp-original.entry)/10, .06);
  frames['5m'].push(bar(mid, mid+margin, mid-margin, mid, NOW));
  const at = NOW + 300;
  const result = evaluate({frames, asOf:at, fundamental:macro(at)});
  const s = result.signals.find(s=>s.id === original.id);
  assert.ok(s, JSON.stringify(result.candidates.map(c=>c.rejectionReasons)));
  assert.equal(s.sourceClosedAt,NOW);
  assert.equal(s.issuedAt,at);
  assert.equal(s.validFrom,at);
  assert.equal(s.expiresAt,NOW+6*300);
  assert.equal(s.status,'pending');
  assert.equal(s.filledAt,null);
  assert.deepEqual([s.entry,s.sl,s.tp],[original.entry,original.sl,original.tp]);
});

test('recent setup already touched entry or target cannot be reissued as a new live plan', () => {
  const original = evaluate().signals[0];
  const mid = (original.entry+original.tp)/2;
  const at = NOW+300;
  for (const next of [bar(mid,mid+.05,original.entry,mid,NOW),bar(mid,original.tp,mid-.05,mid,NOW)]) {
    const frames = setupFrames();
    frames['5m'].push(next);
    const result = evaluate({frames,asOf:at,fundamental:macro(at)});
    assert.ok(!result.signals.some(s=>s.id===original.id));
    assert.ok(result.candidates.some(c=>c.id===original.id && c.rejectionReasons.some(r=>/sudah menyentuh entry atau TP/.test(r))));
  }
});

test('recent setup with missing intervening M5 cannot publish', () => {
  const original = evaluate().signals[0];
  const frames = setupFrames();
  const mid = (original.entry+original.tp)/2;
  frames['5m'].push(bar(mid,mid+.05,mid-.05,mid,NOW+300));
  const at = NOW+600;
  const result = evaluate({frames,asOf:at,fundamental:macro(at)});
  assert.ok(!result.signals.some(s=>s.id===original.id));
  assert.ok(result.candidates.some(c=>c.id===original.id && c.rejectionReasons.some(r=>/Riwayat M5 setelah setup tidak lengkap/.test(r))));
});

test('neutral secondary HTF can qualify but opposite or unavailable cannot', () => {
  const frames = setupFrames();
  frames['1h'] = frames['1h'].map(b => ({...b,open:100,close:100,high:100.1,low:99.9}));
  const result = evaluate({frames});
  assert.ok(result.signals.some(s=>s.timeframe==='5m' && s.htf.some(h=>h.timeframe==='1h' && h.trend===0)), JSON.stringify(result.candidates.map(c=>c.rejectionReasons)));
  const opposite = {...frames, '1h': trend('1h').map(b=>({...b,open:200-b.open,close:200-b.close,high:200-b.low,low:200-b.high}))};
  assert.equal(evaluate({frames:opposite}).signals.length,0);
  assert.equal(evaluate({frames,frameAvailability:{'1h':{available:false}}}).signals.length,0);
});


function goldScalpFrames() {
  return Object.fromEntries(Object.entries(setupFrames()).map(([frame, bars]) => [frame, bars.map(b => ({...b,
    open: 3250 + b.open * 5, high: 3250 + b.high * 5, low: 3250 + b.low * 5, close: 3250 + b.close * 5
  }))]));
}
const goldScalpCosts = { spread: .14, commission: .10, slippage: .10 };
const goldNeutral = (at = NOW + 5) => macro(at, { bias: "neutral" });
const flatGold = bars => bars.map(b => ({ ...b, open: 3750, close: 3750, high: 3751, low: 3749 }));

test("v4.5 Gold M5: neutral news permits confirmed sweep in LIVE and SIM, never backdated", () => {
  const frames = goldScalpFrames();
  const input = { market: "XAUUSD", frames, asOf: NOW + 5, fundamental: goldNeutral(), costs: goldScalpCosts };
  const live = evaluate(input).signals.find(s => s.timeframe === "5m");
  const sim = evaluate({ ...input, mode: "technical-replay" }).signals.find(s => s.timeframe === "5m" && s.sourceClosedAt === NOW);
  assert.ok(live && sim, JSON.stringify(evaluate(input).rejections));
  assert.equal(live.method, "liquidity-sweep");
  assert.equal(live.createdAt, NOW + 5);
  assert.equal(live.validFrom, NOW + 300);
  assert.equal(live.status, "pending");
  assert.equal(live.filledAt, null);
  assert.ok(live.netRR >= 1.45);
  assert.ok(live.sl < live.entry && live.entry < live.tp);
  assert.deepEqual([sim.entry, sim.tp, sim.sl], [live.entry, live.tp, live.sl]);
  assert.notEqual(sim.id, live.id);
  assert.equal(evaluate({...input, fundamental: null}).signals.filter(s => s.timeframe === "5m").length, 0);
  assert.equal(evaluate({...input, fundamental: goldNeutral(), asOf: NOW, mode: "technical-replay"}).signals.filter(s => s.sourceClosedAt === NOW).length, 0);
});

test("v4.5 Gold M5: observed neutral secondary is allowed, missing or opposing HTF is not", () => {
  const frames = goldScalpFrames();
  frames["1h"] = flatGold(frames["1h"]);
  const input = { market: "XAUUSD", frames, asOf: NOW + 5, fundamental: goldNeutral(), costs: goldScalpCosts };
  assert.ok(evaluate(input).signals.some(s => s.timeframe === "5m"));
  const missing = evaluate({...input, frameAvailability: { "1h": { available: false } }});
  assert.equal(missing.signals.filter(s => s.timeframe === "5m").length, 0);
  const opposite = frames["1h"].map((b, i) => ({...b, open: 3800-i*.2, close: 3800-i*.2, high: 3801-i*.2, low: 3799-i*.2}));
  assert.equal(evaluate({...input, frames: {...frames, "1h": opposite}}).signals.filter(s => s.timeframe === "5m").length, 0);
  assert.equal(evaluate({...input, fundamental: goldNeutral(NOW+5), frames: {...frames, "15m": flatGold(frames["15m"])}}).signals.filter(s => s.timeframe === "5m").length, 0);
  assert.equal(evaluate({...input, fundamental: macro(NOW+5, {bias: "neutral", blocked: true, allowNewSignals: false})}).signals.filter(s => s.timeframe === "5m").length, 0);
  assert.equal(evaluate({...input, fundamental: macro(NOW+5, {bias: "bearish"})}).signals.filter(s => s.timeframe === "5m").length, 0);
});

test("v4.5 Gold M15: range sweep can qualify with two observed neutral HTFs", () => {
  const frames = setupFrames();
  frames["1h"] = trend("1h").map(b => ({...b,open:110,close:110,high:110.2,low:109.8}));
  frames["4h"] = trend("4h").map(b => ({...b,open:110,close:110,high:110.2,low:109.8}));
  const m15 = frames["15m"].map((candle, i) => { const shift = i*.09; return {...candle, open:candle.open+shift, high:candle.high+shift, low:candle.low+shift, close:candle.close+shift}; });
  const zone = Math.min(...m15.slice(-13,-1).map(c => c.low));
  const sweep = m15.at(-1);
  Object.assign(sweep, {open:zone+.16, high:zone+.58, low:zone-.14, close:zone+.52, volume:200});
  frames["15m"] = m15;
  frames["5m"][frames["5m"].length-1] = bar(sweep.open,sweep.high,sweep.low,sweep.close,NOW-300);
  const input = {market:"XAUUSD",frames,asOf:NOW+5,fundamental:goldNeutral(), costs:COSTS};
  const live = evaluate(input).signals.find(s => s.method === "gold-m15-sweep");
  const sim = evaluate({...input, mode:"technical-replay"}).signals.find(s => s.method === "gold-m15-sweep");
  assert.ok(live && sim, JSON.stringify(evaluate(input).rejections));
  assert.ok(live.htf.every(h => h.trend === 0 && h.status === "confirmed"));
  const sourceOnly = { ...input, frames: { ...frames, "5m": [] } };
  const coarse = evaluate({ ...sourceOnly, mode: "technical-replay" }).signals.find(s => s.method === "gold-m15-sweep");
  assert.ok(coarse);
  assert.equal(coarse.executionTimeframe, "15m");
  assert.equal(coarse.createdAt, NOW);
  assert.equal(coarse.status, "pending");
  assert.deepEqual([coarse.entry, coarse.sl, coarse.tp], [live.entry, live.sl, live.tp]);
  assert.ok(!evaluate(sourceOnly).signals.some(s => s.method === "gold-m15-sweep"));
  assert.equal(evaluate({...input,frameAvailability:{"4h":{available:false}}}).signals.filter(s => s.method === "gold-m15-sweep").length,0);
});


function goldM30RangeFrames() {
  const frames = goldScalpFrames();
  frames["1h"] = flatGold(trend("1h"));
  frames["4h"] = flatGold(trend("4h"));
  const m30 = trend("30m").map((b,i) => ({...b, open: 3250+5*(b.open+i*.09), high:3250+5*(b.high+i*.09), low:3250+5*(b.low+i*.09), close:3250+5*(b.close+i*.09)}));
  const zone = Math.min(...m30.slice(-13,-1).map(c=>c.low));
  Object.assign(m30.at(-1), {open:zone+.8, high:zone+2.9, low:zone-.7, close:zone+2.6, volume:200});
  frames["30m"] = m30;
  const sweep = m30.at(-1);
  frames["5m"][frames["5m"].length-1] = bar(sweep.open,sweep.high,sweep.low,sweep.close,NOW-300);
  return frames;
}

test("v4.6 M30 range sweep produces a fixed limit immediately after close, also in replay", () => {
  const frames = goldM30RangeFrames();
  const input = {market:"XAUUSD", frames, asOf:NOW+5, fundamental:goldNeutral(), costs:goldScalpCosts};
  const report = evaluate(input);
  const live = report.signals.find(s=>s.method==="gold-m30-sweep");
  const sim = evaluate({...input, mode:"technical-replay"}).signals.find(s=>s.method==="gold-m30-sweep");
  assert.ok(live && sim, JSON.stringify(report.rejections));
  assert.equal(live.timeframe,"30m");
  assert.equal(live.executionTimeframe,"5m");
  assert.equal(live.confirmationClosedAt,NOW);
  assert.equal(live.createdAt,NOW+5);
  assert.equal(live.validFrom,NOW+300);
  assert.equal(live.status,"pending");
  assert.equal(live.filledAt,null);
  assert.ok(live.netRR>=1.005);
  assert.deepEqual([live.entry,live.sl,live.tp],[sim.entry,sim.sl,sim.tp]);
  assert.notEqual(live.id,sim.id);
  assert.ok(live.htf.every(h=>h.status==="confirmed" && h.trend===0));
});

test("v4.6 M30 direct range cannot bypass missing/opposing HTF, news or M5 coverage", () => {
  const frames = goldM30RangeFrames();
  const input = {market:"XAUUSD",frames,asOf:NOW+5,fundamental:goldNeutral(),costs:goldScalpCosts};
  const has = overrides=>evaluate({...input,...overrides}).signals.some(s=>s.method==="gold-m30-sweep");
  assert.equal(has({}),true);
  assert.equal(has({frameAvailability:{"4h":{available:false}}}),false);
  assert.equal(has({fundamental:null}),false);
  assert.equal(has({fundamental:macro(NOW+5,{bias:"bearish"})}),false);
  assert.equal(has({fundamental:macro(NOW+5,{blocked:true,allowNewSignals:false})}),false);
  const opposite = frames["4h"].map((b,i)=>({...b,open:3800-i*.2,close:3800-i*.2,high:3801-i*.2,low:3799-i*.2}));
  assert.equal(has({frames:{...frames,"4h":opposite}}),false);
  assert.equal(has({frames:{...frames,"5m":frames["5m"].slice(0,-1)},mode:"technical-replay"}),false);
});


test("v4.6 M30 trend pullback uses reclaimed structure instead of an already broken pivot as target barrier", () => {
  const make = (tf, step) => Array.from({length:90},(_,i)=>{
    const close=3700+i*step, time=NOW-(90-i)*periods[tf];
    return {time,end:time+periods[tf],open:close-step,high:close+1,low:close-1,close,volume:100,closed:true};
  });
  const frames={"5m":make("5m",.5),"15m":make("15m",.5),"30m":make("30m",.15),"1h":make("1h",0),"4h":make("4h",0)};
  const a=frames["30m"], base=a.at(-5).close;
  Object.assign(a.at(-4),{open:base-1.5,close:base+1,high:base+2,low:base-2});
  Object.assign(a.at(-3),{open:base+1,close:base-.5,high:base+1.5,low:base-1.5});
  Object.assign(a.at(-2),{open:base-.5,close:base-1,high:base,low:base-2});
  Object.assign(a.at(-1),{open:base-1,close:base+3,high:base+3.5,low:base-1.5,volume:200});
  Object.assign(frames["5m"].at(-1),{open:base+2.9,close:base+3,high:base+3.2,low:base+2.7});
  for (const [side,data] of [["buy",frames],["sell",Object.fromEntries(Object.entries(frames).map(([tf,bs])=>[tf,bs.map(b=>({...b,open:7500-b.open,close:7500-b.close,high:7500-b.low,low:7500-b.high}))]))]]) {
    const input={market:"XAUUSD",frames:data,asOf:NOW+5,fundamental:goldNeutral(),costs:goldScalpCosts};
    const live=evaluate(input).signals.find(s=>s.timeframe==="30m"&&s.method==="trend-pullback");
    const sim=evaluate({...input,mode:"technical-replay"}).signals.find(s=>s.timeframe==="30m"&&s.method==="trend-pullback");
    assert.ok(live && sim, JSON.stringify(evaluate(input).rejections));
    assert.equal(live.side,side);
    assert.equal(live.validFrom,NOW+300);
    assert.ok(live.netRR>=1.45);
    assert.deepEqual([live.entry,live.sl,live.tp],[sim.entry,sim.sl,sim.tp]);
    const again=evaluate({...input,previousSignals:[live]}).signals.filter(s=>s.id===live.id);
    assert.equal(again.length,1);
    assert.deepEqual([again[0].entry,again[0].sl,again[0].tp],[live.entry,live.sl,live.tp]);
  }
});

// A real source-frame setup, not a copied M30 signal, for each newly opened horizon.
function allHorizonPullback(frame, end = NOW) {
  const make = (tf, step, last) => Array.from({length:90},(_,i)=>{
    const close=3700+i*step,time=last-(90-i)*periods[tf];
    return {time,end:time+periods[tf],open:close-step,high:close+1,low:close-1,close,volume:100,closed:true};
  });
  const frames=Object.fromEntries(GOLDEN_FRAMES.map(tf=>[tf,make(tf,0,tf==="5m"?NOW:end)]));
  frames[frame]=make(frame,.15,end);
  const a=frames[frame],base=a.at(-5).close;
  Object.assign(a.at(-4),{open:base-1.5,close:base+1,high:base+2,low:base-2});
  Object.assign(a.at(-3),{open:base+1,close:base-.5,high:base+1.5,low:base-1.5});
  Object.assign(a.at(-2),{open:base-.5,close:base-1,high:base,low:base-2});
  Object.assign(a.at(-1),{open:base-1,close:base+3,high:base+3.5,low:base-1.5,volume:200});
  Object.assign(frames["5m"].at(-1),{open:base+2.9,close:base+3,high:base+3.2,low:base+2.7});
  return frames;
}
for (const frame of ["15m","1h","4h","1d","1w"]) test(`v4.7 ${frame} independent source setup in LIVE and SIM`,()=>{
  const frames=allHorizonPullback(frame);
  for (const [side,data] of [["buy",frames],["sell",Object.fromEntries(Object.entries(frames).map(([tf,bs])=>[tf,bs.map(b=>({...b,open:7500-b.open,close:7500-b.close,high:7500-b.low,low:7500-b.high}))]))]]) {
    const input={market:"XAUUSD",frames:data,asOf:NOW+5,fundamental:goldNeutral(),costs:goldScalpCosts};
    const report=evaluate(input),live=report.signals.find(s=>s.timeframe===frame&&s.method==="trend-pullback");
    const sim=evaluate({...input,mode:"technical-replay"}).signals.find(s=>s.timeframe===frame&&s.method==="trend-pullback");
    assert.ok(live&&sim,JSON.stringify(report.rejections.filter(r=>r.timeframe===frame)));
    assert.equal(live.side,side); assert.equal(sim.side,side);
    assert.equal(live.executionTimeframe,"5m");
    assert.equal(sim.executionTimeframe,frame==="15m"?"5m":frame);
    assert.equal(live.validFrom,NOW+300);
    assert.equal(sim.validFrom,frame==="15m"?NOW+300:NOW);
    assert.equal(sim.status,"pending");
    assert.deepEqual([live.entry,live.sl,live.tp],[sim.entry,sim.sl,sim.tp]);
    assert.equal(evaluate({...input,fundamental:null}).signals.some(s=>s.timeframe===frame),false);
    assert.equal(evaluate({...input,frameAvailability:{"5m":{available:false}}}).signals.some(s=>s.timeframe===frame),false);
    const parent={"15m":"1h","1h":"4h","4h":"1d","1d":"1w"}[frame];
    if(parent) assert.equal(evaluate({...input,frameAvailability:{[parent]:{available:false}}}).signals.some(s=>s.timeframe===frame),false);
  }
});

test("v4.7 historical H4 SIM outside M5 coverage is never a LIVE signal or retroactive fill",()=>{
  const frame="4h",end=NOW-10*periods[frame],frames=allHorizonPullback(frame,end);
  const input={market:"XAUUSD",frames,asOf:NOW+5,fundamental:goldNeutral(),costs:goldScalpCosts};
  const sim=evaluate({...input,mode:"technical-replay"}).signals.find(s=>s.timeframe===frame&&s.method==="trend-pullback");
  assert.ok(sim); assert.equal(sim.executionTimeframe,frame); assert.equal(sim.status,"unresolved");
  // v4.30 observes the later M5 tail. The missing interval between the
  // source setup and that tail is unknown, not a safely pending order.
  assert.match(sim.resolution,/interval candle/);
  const sourceOnly=evaluate({...input,mode:"technical-replay",frameAvailability:{"5m":{available:false}}}).signals.find(s=>s.id===sim.id);
  assert.equal(sourceOnly.status,"pending");
  assert.equal(sim.createdAt,end); assert.equal(sim.filledAt,null);
  assert.equal(evaluate(input).signals.some(s=>s.timeframe===frame),false);
  const next={time:end,end:end+periods[frame],open:sim.entry,high:sim.tp+.1,low:sim.sl-.1,close:sim.entry,volume:100,closed:true};
  frames[frame].push(next);
  const resolved=evaluate({...input,mode:"technical-replay"}).signals.find(s=>s.id===sim.id);
  assert.equal(resolved.status,"sl"); assert.equal(resolved.ambiguous,true);
});

for (const tf of ["5m","15m","30m","1h","1w"]) test(`v4.8 ${tf}: local range sweep, neutral news, immutable limit`, () => {
  const template = goldM30RangeFrames()["30m"];
  const frames = Object.fromEntries(GOLDEN_FRAMES.map(f => [f,flatGold(trend(f))]));
  const source = template.map((b,i) => ({...b,time:NOW-(template.length-i)*periods[tf],end:NOW-(template.length-i-1)*periods[tf]}));
  frames[tf] = source;
  if (tf !== "5m") {
    const sweep = source.at(-1);
    frames["5m"][frames["5m"].length-1] = bar(sweep.open,sweep.high,sweep.low,sweep.close,NOW-300);
  }
  const input = {market:"XAUUSD",frames,asOf:NOW+5,fundamental:goldNeutral(),costs:goldScalpCosts};
  const method = `gold-${tf === "1h" ? "h1" : tf === "1w" ? "w1" : "m"+parseInt(tf)}-sweep`;
  const report = evaluate(input);
  const live = report.signals.find(s=>s.timeframe===tf&&s.method===method);
  assert.ok(live, JSON.stringify(report.rejections));
  assert.equal(live.status,"pending");
  assert.ok(live.sl<live.entry && live.entry<live.tp && live.netRR>=1.005);
  assert.equal(live.createdAt,NOW+5);
  assert.equal(evaluate({...input,fundamental:macro(NOW+5,{bias:"bearish"})}).signals.some(s=>s.timeframe===tf&&s.method===method),false);
  assert.equal(evaluate({...input,fundamental:null}).signals.some(s=>s.timeframe===tf&&s.method===method),false);
  const again=evaluate({...input,previousSignals:[live]}).signals.find(s=>s.id===live.id);
  assert.deepEqual([again.entry,again.tp,again.sl],[live.entry,live.tp,live.sl]);
});

test("v4.8 M5 eight-bar range detects a fresh sweep even if the older twelve-bar range has a lower floor", () => {
  const template = goldM30RangeFrames()["30m"];
  const frames = Object.fromEntries(GOLDEN_FRAMES.map(f => [f,flatGold(trend(f))]));
  const source = template.map((b,i) => ({...b,time:NOW-(template.length-i)*300,end:NOW-(template.length-i-1)*300}));
  const zone = Math.min(...source.slice(-9,-1).map(b=>b.low));
  source.at(-12).low = zone - 1.4;
  const latest = source.at(-1);
  Object.assign(latest,{open:zone+.8,low:zone-.7,high:zone+2.9,close:zone+2.6,volume:200});
  frames["5m"] = source;
  const input = {market:"XAUUSD",frames,asOf:NOW+5,fundamental:goldNeutral(),costs:goldScalpCosts};
  const report = evaluate(input);
  const signal = report.signals.find(s=>s.method==="gold-m5-sweep" && s.sourceClosedAt===NOW);
  assert.ok(signal, JSON.stringify(report.rejections));
  assert.ok(signal.reasons.includes("Sweep batas range 8 candle"));
  assert.equal(evaluate({...input,frameAvailability:{"15m":{available:false}}}).signals.some(s=>s.method==="gold-m5-sweep"),false);
  assert.equal(evaluate({...input,options:{minScore:100}}).signals.some(s=>s.method==="gold-m5-sweep"),false);
});

function confirmedLocalStructureFrames(frame, side, phase = 'resumption') {
  const frames=Object.fromEntries(GOLDEN_FRAMES.map(tf=>[tf,trend(tf,100).map(b=>({
    ...b,open:b.open+3600,close:b.close+3600,high:b.high+3600,low:b.low+3600,
  }))]));
  const a=frames[frame];
  for(let i=0;i<a.length;i++) {
    const close=3700+i*.12;
    Object.assign(a[i],{open:close-.12,close,high:close+.75,low:close-.75});
  }
  const sequence=[
    [3711.60,3712.25,3711.40,3712.00],
    [3712.00,3712.15,3711.45,3711.70],
    [3711.70,3712.10,3711.55,3711.85],
    [3711.85,3712.90,3711.75,3712.75], // Closed break, no retest yet.
    [3712.70,3712.78,3712.08,3712.42], // Later held test, still retracing.
    [3712.38,3712.95,3712.18,3712.85], // Resumption after the held test.
  ].slice(0,phase==='break'?4:phase==='retest'?5:6);
  for(const [j,shape] of sequence.entries()) {
    const [open,high,low,close]=shape;
    Object.assign(a[a.length-sequence.length+j],{open,high,low,close});
  }
  if(frame!=='5m') {
    const close=a.at(-1).close;
    Object.assign(frames['5m'].at(-1),{open:close-.1,close,high:close+.1,low:close-.2});
  }
  return side===1?frames:Object.fromEntries(Object.entries(frames).map(([tf,bars])=>[tf,bars.map(b=>({
    ...b,open:7500-b.open,close:7500-b.close,high:7500-b.low,low:7500-b.high,
  }))]));
}

for(const frame of GOLDEN_FRAMES) test(`v4.17 ${frame} structure retest waits for a later held test and resumption`,()=>{
  const parent={'5m':'15m','15m':'1h','30m':'1h','1h':'4h','4h':'1d','1d':'1w'}[frame];
  const find=report=>report.signals.find(s=>s.method==='structure-retest'&&s.timeframe===frame);
  for(const side of [1,-1]) {
    const input={market:'XAUUSD',frames:confirmedLocalStructureFrames(frame,side),asOf:NOW+5,fundamental:goldNeutral(),costs:goldScalpCosts};
    for(const phase of ['break','retest']) {
      assert.equal(find(evaluate({...input,frames:confirmedLocalStructureFrames(frame,side,phase)})),undefined,`${side} ${phase}`);
    }
    const report=evaluate(input),signal=find(report);
    assert.ok(signal,JSON.stringify(report.rejections));
    assert.equal(signal.side,side===1?'buy':'sell');
    assert.equal(signal.status,'pending');
    assert.equal(signal.createdAt,NOW+5);
    assert.equal(signal.filledAt,null);
    assert.ok(side*(signal.entry-signal.sl)>0&&side*(signal.tp-signal.entry)>0);
    assert.ok(signal.priceAction.breakoutClosedAt<signal.priceAction.retestClosedAt);
    assert.ok(signal.priceAction.retestClosedAt<signal.priceAction.confirmationClosedAt);
    assert.equal(signal.priceAction.confirmationClosedAt,NOW);
    assert.equal(find(evaluate({...input,fundamental:null})),undefined);
    assert.equal(find(evaluate({...input,fundamental:macro(NOW+5,{bias:side===1?'bearish':'bullish'})})),undefined);
    assert.equal(find(evaluate({...input,costs:{spread:10,commission:0,slippage:0}})),undefined);
    if(parent) assert.equal(find(evaluate({...input,frameAvailability:{[parent]:{available:false}}})),undefined);
    const again=evaluate({...input,asOf:NOW+15,previousSignals:[signal]}).signals.find(s=>s.id===signal.id);
    assert.deepEqual([again.createdAt,again.entry,again.sl,again.tp],[signal.createdAt,signal.entry,signal.sl,signal.tp]);
  }
});

test('v4.9 live scanner recovers an untouched fourth recent close without backdating', () => {
  const frames=setupFrames();
  const original=evaluate().signals[0];
  const mid=(original.entry+original.tp)/2;
  for(let i=0;i<3;i++) frames['5m'].push(bar(mid,mid+.03,mid-.03,mid,NOW+i*300));
  const at=NOW+900;
  const result=evaluate({frames,asOf:at,fundamental:macro(at)});
  const signal=result.signals.find(s=>s.id===original.id);
  assert.ok(signal,JSON.stringify(result.rejections));
  assert.equal(signal.issuedAt,at);
  assert.equal(signal.filledAt,null);
  assert.deepEqual([signal.entry,signal.tp,signal.sl],[original.entry,original.tp,original.sl]);
});

// Several moderate directional candles, no single-candle sweep/BOS at the final close.
function sustainedGoldImpulse(frame, side = 1) {
  const frames = Object.fromEntries(GOLDEN_FRAMES.map(tf => [tf, trend(tf).map(c => ({...c,open:c.open+3600,close:c.close+3600,high:c.high+3600,low:c.low+3600}))]));
  const bars=frames[frame];
  for(let i=0;i<bars.length;i++) {
    const c=3700+i*.24;
    Object.assign(bars[i],{open:c-.24,close:c,high:c+.4,low:c-.55});
  }
  const base=bars.at(-8).close;
  for(let j=0;j<4;j++) Object.assign(bars[bars.length-7+j],{open:base,close:base+(j%2)*.05,high:base+.40,low:base-.45});
  for(let j=0;j<3;j++) {
    const c=base+.48*(j+1);
    Object.assign(bars[bars.length-3+j],{open:c-.48,close:c,high:c+.65,low:c-.55,volume:120});
  }
  if(frame!=="5m") {
    const c=bars.at(-1).close;
    Object.assign(frames['5m'].at(-1),{open:c-.10,close:c,high:c+.15,low:c-.15});
  }
  if(side===-1) return Object.fromEntries(Object.entries(frames).map(([tf,bs])=>[tf,bs.map(b=>({...b,open:7500-b.open,close:7500-b.close,high:7500-b.low,low:7500-b.high}))]));
  return frames;
}
for(const frame of GOLDEN_FRAMES) test(`v4.10 ${frame}: distributed impulse generates new limit without a one-candle BOS`,()=>{
  for(const direction of [1,-1]) {
    const frames=sustainedGoldImpulse(frame,direction);
    const input={market:'XAUUSD',frames,asOf:NOW+5,fundamental:goldNeutral(),costs:goldScalpCosts};
    const report=evaluate(input);
    const s=report.signals.find(s=>s.timeframe===frame&&s.method==='impulse-base-retest');
    assert.ok(s,JSON.stringify({frame,direction,candidates:report.candidates.filter(c=>c.timeframe===frame).map(c=>[c.method,c.score,c.rejectionReasons]),signals:report.signals.map(c=>[c.timeframe,c.method])}));
    assert.equal(s.side,direction===1?'buy':'sell');
    assert.equal(s.issuedAt,NOW+5);
    assert.equal(s.filledAt,null);
    assert.ok(direction*(s.entry-s.sl)>0&&direction*(s.tp-s.entry)>0&&s.netRR>=1.2);
    assert.equal(evaluate({...input,fundamental:null}).signals.some(c=>c.method==='impulse-base-retest'&&c.timeframe===frame),false);
    assert.equal(evaluate({...input,fundamental:macro(NOW+5,{bias:direction===1?'bearish':'bullish'})}).signals.some(c=>c.method==='impulse-base-retest'&&c.timeframe===frame),false);
    const parent={'5m':'15m','15m':'1h','30m':'1h','1h':'4h','4h':'1d','1d':'1w'}[frame];
    if(parent) assert.equal(evaluate({...input,frameAvailability:{[parent]:{available:false}}}).signals.some(c=>c.method==='impulse-base-retest'&&c.timeframe===frame),false);
  }
});

test('v4.10 impulse: neutral HTF permitted, opposing primary vetoed, costly plan rejected',()=>{
  const frames=sustainedGoldImpulse('5m');
  frames['15m']=flatGold(frames['15m']);
  frames['1h']=flatGold(frames['1h']);
  const input={market:'XAUUSD',frames,asOf:NOW+5,fundamental:goldNeutral(),costs:goldScalpCosts};
  const has=result=>result.signals.some(s=>s.method==='impulse-base-retest'&&s.timeframe==='5m');
  assert.ok(has(evaluate(input)));
  const opposing=sustainedGoldImpulse('15m',-1)['15m'];
  assert.equal(has(evaluate({...input,frames:{...frames,'15m':opposing}})),false);
  assert.equal(has(evaluate({...input,costs:{spread:5,commission:0,slippage:0}})),false);
  assert.equal(has(evaluate({...input,fundamental:macro(NOW+5,{allowNewSignals:false,blocked:true})})),false);
});

// A genuine shallow continuation without a wick break or a sweep. No inputs
// after the decision timestamp are used to choose the plan.
function v411Resume(frame, side=1) {
  const frames=Object.fromEntries(GOLDEN_FRAMES.map(tf=>[tf,flatGold(trend(tf))]));
  const a=frames[frame];
  for(let i=0;i<a.length;i++) {const c=3700+i*.32;Object.assign(a[i],{open:c-.32,close:c,high:c+.45,low:c-.65});}
  const base=a.at(-6).close;
  for(const [j,[o,h,l,c]] of [[-.05,.30,-.75,-.28],[-.28,.15,-.9,-.48],[-.48,.10,-1.05,-.72],[-.72,.85,-.85,-.10],[-.10,.95,-.20,.68]].entries()) {
    Object.assign(a[a.length-5+j],{open:base+o,high:base+h,low:base+l,close:base+c,volume:130});
  }
  if(frame!=="5m") {const c=a.at(-1).close;Object.assign(frames['5m'].at(-1),{open:c-.10,close:c,high:c+.15,low:c-.15});}
  return side===1?frames:Object.fromEntries(Object.entries(frames).map(([tf,bs])=>[tf,bs.map(b=>({...b,open:7500-b.open,close:7500-b.close,high:7500-b.low,low:7500-b.high}))]));
}
for(const frame of GOLDEN_FRAMES) test(`v4.11 ${frame}: fresh trend resumption without a one-candle BOS`,()=>{
  for(const side of [1,-1]) {
    const frames=v411Resume(frame,side);
    const input={market:"XAUUSD",frames,asOf:NOW+5,fundamental:goldNeutral(),costs:goldScalpCosts};
    const report=evaluate(input);
    const s=report.signals.find(s=>s.timeframe===frame&&s.method==='trend-resume');
    assert.ok(s,JSON.stringify({frame,side,candidates:report.candidates.filter(c=>c.timeframe===frame).map(c=>[c.method,c.score,c.netRR,c.rejectionReasons]),signals:report.signals.map(c=>[c.timeframe,c.method])}));
    assert.equal(s.createdAt,NOW+5);assert.equal(s.sourceClosedAt,NOW);assert.equal(s.filledAt,null);
    assert.equal(s.side,side===1?'buy':'sell');assert.ok(s.netRR>=1.2);assert.ok(side*(s.entry-s.sl)>0&&side*(s.tp-s.entry)>0);
    const duration=frame==='5m'||frame==='15m'?3:2;
    assert.equal(s.expiresAt,NOW+duration*periods[frame]);
    for(const fundamental of [null,macro(NOW+5,{bias:side===1?'bearish':'bullish'}),macro(NOW+5,{blocked:true,allowNewSignals:false})]) assert.ok(!evaluate({...input,fundamental}).signals.some(c=>c.timeframe===frame&&c.method==='trend-resume'));
    const parent={'5m':'15m','15m':'1h','30m':'1h','1h':'4h','4h':'1d','1d':'1w'}[frame];
    if(parent) assert.ok(!evaluate({...input,frameAvailability:{[parent]:{available:false}}}).signals.some(c=>c.timeframe===frame&&c.method==='trend-resume'));
  }
});

test('v4.11 a touched entry is not incorrectly reported as a missing M5 path',()=>{
  const original=evaluate().signals[0];const frames=setupFrames();const mid=(original.entry+original.tp)/2;
  frames['5m'].push(bar(mid,mid+.03,original.entry,mid,NOW));
  frames['5m'].push(bar(mid,mid+.03,mid-.03,mid,NOW+300));
  const result=evaluate({frames,asOf:NOW+600,fundamental:macro(NOW+600)});
  const c=result.candidates.find(c=>c.id===original.id);
  assert.ok(c);assert.ok(c.rejectionReasons.some(r=>/sudah menyentuh entry atau TP/.test(r)));
  assert.ok(!c.rejectionReasons.some(r=>/Jalur M5 setelah setup belum terverifikasi/.test(r)));
  assert.ok(!result.signals.some(s=>s.id===original.id));
});

test('v4.11 range edge rejection does not require a new sweep and remains a fresh limit',()=>{
  const frames=Object.fromEntries(GOLDEN_FRAMES.map(tf=>[tf,flatGold(trend(tf))]));
  const a=frames['5m'];
  for(let i=0;i<a.length;i++) {
    const c=3750+1.6*Math.sin((i+1)*Math.PI*2/9), o=3750+1.6*Math.sin(i*Math.PI*2/9);
    Object.assign(a[i],{open:o,close:c,high:Math.max(c,o)+.3,low:Math.min(c,o)-.3});
  }
  const level=Math.min(...a.slice(-17,-2).map(c=>c.low));
  Object.assign(a.at(-2),{open:level+1,high:level+1.5,low:level+.25,close:level+.8});
  Object.assign(a.at(-1),{open:level+.7,high:level+1.8,low:level+.05,close:level+1.65,volume:150});
  for(const side of [1,-1]) {
    const data=side===1?frames:Object.fromEntries(Object.entries(frames).map(([tf,bs])=>[tf,bs.map(b=>({...b,open:7500-b.open,close:7500-b.close,high:7500-b.low,low:7500-b.high}))]));
    const input={market:'XAUUSD',frames:data,asOf:NOW+5,costs:goldScalpCosts,fundamental:goldNeutral()};
    const report=evaluate(input),s=report.signals.find(s=>s.timeframe==='5m'&&s.method==='range-edge-retest');
    assert.ok(s,JSON.stringify(report.candidates));assert.equal(s.status,'pending');assert.ok(s.netRR>=1.2);assert.equal(s.side,side===1?'buy':'sell');
    assert.equal(evaluate({...input,fundamental:null}).signals.some(s=>s.method==='range-edge-retest'),false);
  }
});

test('Gold M5 wide stop is rejected before issuance, with no artificial SL clipping',()=>{
  const frames=v411Resume('5m',-1);
  for(const bars of Object.values(frames))for(const b of bars){for(const k of ['open','high','low','close'])b[k]=3750+(b[k]-3750)*25;}
  const input={market:'XAUUSD',frames,asOf:NOW+5,fundamental:goldNeutral(),costs:goldScalpCosts};
  const result=evaluate(input);
  assert.ok(result.candidates.some(s=>s.timeframe==='5m'&&s.rejectionReasons.some(r=>/batas 80 pip/.test(r))));
  assert.ok(result.signals.filter(s=>s.timeframe==='5m').every(s=>s.riskWithCosts<=8+1e-8));
});

test("a v4.22 active limit resolves from a same-feed coarse candle covering the full M5 gap", () => {
  const prior = issued({ version: "4.22.0", status: "active", filledAt: NOW - 300 });
  const coarse = { ...bar(100, 106, 99, 104), end: NOW + 900 };
  const later = bar(102, 103, 101, 102, NOW + 900);
  const frames = { "5m": [later], "15m": [coarse] };
  const input = { frames, previousSignals: [prior], asOf: NOW + 1200 };
  const result = evaluate(input).signals[0];
  assert.equal(result.status, "tp");
  assert.equal(result.outcomeTimeframe, "15m");
  assert.equal(result.resolvedAt, NOW + 900);
  assert.equal(result.version, "4.22.0");
  assert.deepEqual([result.entry, result.sl, result.tp], [prior.entry, prior.sl, prior.tp]);
  assert.equal(evaluate({ ...input, frameAvailability: { "15m": { available: false } } }).signals[0].status, "unresolved");
  const contradicts = bar(101, 102, 97, 99, NOW + 600);
  assert.equal(evaluate({ ...input, frames: { ...frames, "5m": [contradicts, later] } }).signals[0].status, "unresolved");
  assert.equal(evaluate({ ...input, previousSignals: [issued()] }).signals[0].status, "unresolved");
  const both = { ...coarse, low: 97 };
  const loss = evaluate({ ...input, frames: { ...frames, "15m": [both] } }).signals[0];
  assert.equal(loss.status, "sl");
  assert.equal(loss.ambiguous, true);
});

test("replay crosses only the core Gold or Forex weekend and preserves opening gap loss", () => {
  const saturday = Date.UTC(2026, 11, 5) / 1000;
  const sunday20 = saturday + 44 * 3600;
  const resume = { ...bar(95, 101, 94, 100, sunday20), end: sunday20 + 14400 };
  const prior = issued({
    version: "4.23.0", mode: "technical-replay", status: "active",
    timeframe: "4h", executionTimeframe: "4h",
    createdAt: saturday - 43200, validFrom: saturday - 43200,
    filledAt: saturday - 14400, expiresAt: saturday, lastEvaluatedAt: saturday,
  });
  const replay = (market, overrides = {}) => evaluateGoldenSignals({
    market, frames: { "4h": [resume] }, asOf: resume.end, mode: "technical-replay",
    previousSignals: [{ ...prior, market }], ...overrides,
  }).signals[0];
  for (const market of ["XAUUSD", "EURUSD"]) {
    const loss = replay(market);
    assert.equal(loss.status, "sl");
    assert.equal(loss.exit, 94.95);
    assert.equal(loss.replayWeekendGaps, 1);
    assert.equal(loss.version, "4.23.0");
  }
  assert.equal(replay("BTCUSDT").status, "unresolved");
  const weekdayExposure = { ...prior, market: "EURUSD", lastEvaluatedAt: saturday - 300 };
  assert.equal(replay("EURUSD", { previousSignals: [weekdayExposure] }).status, "unresolved");
  assert.equal(replay("EURUSD", { frames: { "4h": [{ ...resume, time: sunday20 + 900 }] } }).status, "unresolved");
  const observed = bar(100, 101, 99, 100, saturday + 3600);
  assert.equal(replay("EURUSD", { frames: { "4h": [resume], "5m": [observed] } }).status, "unresolved");
});

// v4.27 regression: reproduce the exact pending SL case in the full evaluator.
test("XAU pre-validity invalidation and auditable old SL correction in LIVE evaluator", () => {
  const t = 1796802000;
  const prior = issued({ market: "XAUUSD", version:"4.25.0", side:"sell", timeframe:"5m", executionTimeframe:"5m", method:"gold-m5-sweep", createdAt:t-248.767, issuedAt:t-248.767, sourceClosedAt:t-300,
    validFrom:t, lastEvaluatedAt:t-248.767, expiresAt:t+1500, entry:3760.66, sl:3764.26, tp:3755.75, tick:.01, riskWithCosts:4.1, filledAt:null, exit:null, r:null });
  const candles = [bar(3757.911,3765.45,3757.323,3764.912,t-300),bar(3764.971,3768.144,3764.556,3766.864,t)];
  const options = { market:"XAUUSD", frames:{"5m":candles}, asOf:t+300, fundamental:macro(t+300,{bias:"neutral"}) };
  const result=evaluateGoldenSignals({...options,previousSignals:[prior]});
  assert.equal(result.signals[0].status,"cancelled");assert.equal(result.metrics.losses,0);assert.equal(result.signals[0].filledAt,null);
  const legacy={...prior,status:"sl",filledAt:t,fillObservedAt:t+300,fillPrice:prior.entry,resolvedAt:t+300,lastEvaluatedAt:t+300,exit:3765.071,r:-1.17341463};
  const fixed=evaluateGoldenSignals({...options,previousSignals:[legacy]});
  assert.equal(fixed.metrics.losses,0);assert.equal(fixed.metrics.cancelled,1);assert.equal(fixed.signals[0].outcomeCorrection.priorR,legacy.r);
  assert.deepEqual([fixed.signals[0].entry,fixed.signals[0].sl,fixed.signals[0].tp],[legacy.entry,legacy.sl,legacy.tp]);
});
