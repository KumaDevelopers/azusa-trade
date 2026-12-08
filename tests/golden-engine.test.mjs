import { test } from "node:test";
import assert from "node:assert/strict";
import { advanceGoldenSignal, candleLimit, defaultCosts, evaluateGoldenSignals, GOLDEN_FRAMES, GOLDEN_VERSION, summarizeGoldenSignals } from "../lib/golden-engine.mjs";
import { frames as periods } from "../lib/instruments.mjs";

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
function evaluate(overrides = {}) {
  return evaluateGoldenSignals({ market: "BTCUSDT", frames: setupFrames(), asOf: NOW, fundamental: macro(), costs: COSTS, ...overrides });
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

test('native scan stage counters identify real patterns and publications on XAU fixture', () => {
  const result = evaluate({market:'XAUUSD', mode:'technical-replay'});
  assert.ok(result.signals.length > 0);
  assert.equal(result.diagnostics['5m'].published, result.signals.filter(s=>s.timeframe==='5m').length);
  assert.ok(result.diagnostics['5m'].patterns >= result.diagnostics['5m'].published);
  assert.equal(result.coverage['5m'].cap,180);
  assert.ok(result.signals.every(s=>s.mode==='technical-replay'));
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
