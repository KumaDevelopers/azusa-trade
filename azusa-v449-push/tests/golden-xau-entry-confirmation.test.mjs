import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { evaluateGoldenSignals } from "../lib/golden-engine.mjs";
import { goldEntryConfirmationIssue } from "../lib/golden-xau-entry-confirmation.mjs";

function barsFrom(closes) {
  return closes.map((close, i) => {
    const open = closes[i - 1] ?? close;
    return {
      time: i * 300, end: (i + 1) * 300, closed: true,
      open, close, high: Math.max(open, close) + .2, low: Math.min(open, close) - .2,
    };
  });
}
const continuation = {
  bars: barsFrom([101.8, 101.9, 102, 102.8, 102.7, 102.5, 102.6, 102.75, 102.9]),
  index: 8, side: 1, atr: 1, entry: 102.72, target: 104,
  frame: "5m", primaryTrend: 1, method: "gold-local-trend-pullback", range: false,
};

test("continuation needs a close through an unbroken barrier near entry, mirrored SELL", () => {
  assert.match(goldEntryConfirmationIssue(continuation), /continuation terlalu dekat batas/);
  const mirror = continuation.bars.map(b => ({
    ...b, open: 210 - b.open, close: 210 - b.close, high: 210 - b.low, low: 210 - b.high,
  }));
  assert.match(goldEntryConfirmationIssue({
    ...continuation, bars: mirror, side: -1, entry: 210 - continuation.entry,
    target: 210 - continuation.target, primaryTrend: -1,
  }), /continuation terlalu dekat batas/);
  const bars = continuation.bars.map((b, i) => i === 8 ? { ...b, close: 103.2, high: 103.4 } : b);
  assert.equal(goldEntryConfirmationIssue({ ...continuation, bars }), null);
  assert.equal(goldEntryConfirmationIssue({ ...continuation, method: "gold-fvg-retest" }), null);
});

test("switching reversal method cannot bypass an intact opposing impulse", () => {
  const bars = barsFrom([105, 105.2, 104.9, 104.5, 104, 103.5, 103.1, 102.8, 103.2]);
  const input = { ...continuation, bars, entry: 103, target: 106, primaryTrend: -1, range: true };
  for (const [method, range] of [["range-rotation", true], ["gold-snr-flip-v432", false]]) {
    assert.match(goldEntryConfirmationIssue({ ...input, method, range }), /impuls lawan/);
  }
  const broke = bars.map((b, i) => i === 8 ? { ...b, close: 103.8, high: 103.95 } : b);
  assert.equal(goldEntryConfirmationIssue({ ...input, bars: broke, method: "range-rotation" }), null);
});

test("box requires a directional close and the gate never reads through an observation gap", () => {
  const bars = barsFrom([106, 106.1, 106, 106.1, 105.95, 106.05, 106, 106.05, 106]);
  assert.match(goldEntryConfirmationIssue({ ...continuation, bars, method: "gold-swing-rotation", range: true }), /belum ditutup searah/);
  const gap = bars.map((b, i) => i === 7 ? { ...b, end: b.end - 2 } : b);
  assert.match(goldEntryConfirmationIssue({ ...continuation, bars: gap }), /dua candle tertutup berurutan/);
});

test("default LIVE and SIM reject the premature 13:20 SELL and retain a previously issued v4.37 SL", () => {
  const raw = JSON.parse(readFileSync(new URL("./fixtures/xau-snr-dec09.json", import.meta.url)));
  const close = 1796797200;
  const asOf = close + 5;
  const fundamental = { available: true, fresh: true, allowNewSignals: true, blocked: false,
    bias: "neutral", knownAt: asOf - 1, validUntil: asOf + 90 };
  const live = { ...raw, asOf, fundamental, mode: "live" };
  const sameSetup = s => s.timeframe === "5m" && s.side === "sell" && s.sourceClosedAt === close;
  const old = evaluateGoldenSignals({ ...live, options: { goldEntryConfirmation: false } }).signals.find(sameSetup);
  assert.ok(old);
  const checked = evaluateGoldenSignals(live);
  assert.equal(checked.config.goldEntryConfirmation, true);
  assert.ok(!checked.signals.some(sameSetup));
  assert.ok(checked.rejections.some(row => /continuation terlalu dekat batas/.test(row.reason)));
  const sim = evaluateGoldenSignals({ ...raw, mode: "technical-replay" });
  assert.ok(!sim.signals.some(sameSetup));
  assert.ok(sim.signals.some(s => s.timeframe === "5m" && s.side === "buy" && s.status === "tp"));
  const ledger = { ...old, version: "4.37.0", status: "sl", r: -1, exit: old.sl,
    resolvedAt: asOf + 900, lastEvaluatedAt: asOf + 900 };
  const latest = evaluateGoldenSignals({ ...live, asOf: asOf + 900, previousSignals: [ledger] });
  assert.deepEqual(latest.signals.find(s => s.id === ledger.id), ledger);
});

test("a reversal against both higher frames needs a close beyond the local barrier", () => {
  const opposing = { status: "confirmed", trend: -1, structureSide: 0 };
  const input = { ...continuation, frame: "15m", primaryTrend: -1, range: true,
    method: "gold-sweep-reclaim-v433", htf: [opposing, { ...opposing, trend: 0, structureSide: -1 }] };
  assert.match(goldEntryConfirmationIssue(input), /melawan dua timeframe/);
  const bars = continuation.bars.map((b, i) => i === 8 ? { ...b, close: 103.2, high: 103.4 } : b);
  assert.equal(goldEntryConfirmationIssue({ ...input, bars }), null);
});

test("a continuation wick through the barrier without a confirming close is held", () => {
  const bars = continuation.bars.map((bar, i) => i === 8 ? { ...bar, high: 103.5 } : bar);
  const input = { ...continuation, bars, frame: "30m", entry: 102.4 };
  assert.equal(goldEntryConfirmationIssue(input), null);
  assert.match(goldEntryConfirmationIssue({ ...input, recentStructure: [0, 0, 0] }), /batas yang belum ditembus/);
  const closed = bars.map((bar, i) => i === 8 ? { ...bar, close: 103.2 } : bar);
  assert.equal(goldEntryConfirmationIssue({ ...input, bars: closed, recentStructure: [0, 0, 0] }), null);
});

test("a range BUY requires reclaim after an adverse local structure break", () => {
  const input = { ...continuation, entry: 102.4, frame: "15m", range: true,
    method: "gold-swing-rotation", recentStructure: [-1, 0, 0] };
  assert.match(goldEntryConfirmationIssue(input), /struktur sumber masih patah/);
  const bars = input.bars.map((bar, i) => i === 8 ? { ...bar, close: 103.2, high: 103.4 } : bar);
  assert.equal(goldEntryConfirmationIssue({ ...input, bars }), null);
});
