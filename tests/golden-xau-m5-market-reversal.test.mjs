import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { advanceGoldenSignal, evaluateGoldenSignals, GOLDEN_VERSION } from "../lib/golden-engine.mjs";
import { visibleGoldenSignals } from "../lib/golden-display.mjs";
import { goldenResultLabel } from "../lib/golden-result-label.mjs";

const start = 1796798100;
const candle = (time, open, high, low, close) => ({ time, end: time + 60, open, high, low, close, closed: true });

for (const side of ["buy", "sell"]) {
  test(`Gold M5 reverses ${side} only when the source becomes active, using its observed close`, () => {
    const direction = side === "buy" ? 1 : -1;
    const trigger = {
      id: side, version: GOLDEN_VERSION, market: "XAUUSD", timeframe: "5m", executionTimeframe: "1m",
      side, status: "pending", mode: "live", reverseAtActivation: true,
      entry: 100, entryLow: 99.9, entryHigh: 100.1, sl: 100 - 2 * direction, tp: 100 + 3 * direction,
      createdAt: start - 5, validFrom: start, lastEvaluatedAt: start - 5, expiresAt: start + 300,
      tick: .01, costs: { spread: .1, commission: .05, slippage: .05 },
    };
    const untouched = side === "buy" ? candle(start, 101, 102, 100.5, 101) : candle(start, 99, 99.5, 98, 99);
    const waiting = advanceGoldenSignal(trigger, untouched);
    assert.equal(waiting.status, "pending");
    assert.deepEqual(visibleGoldenSignals([waiting], untouched.end), []);
    const activation = candle(untouched.end, 100, 105, 95, 100.5);
    const opened = advanceGoldenSignal(waiting, activation);
    assert.equal(opened.status, "active");
    assert.equal(opened.activationSource.side, side);
    assert.equal(opened.side, side === "buy" ? "sell" : "buy");
    assert.equal(opened.entry, 100.5);
    assert.equal(opened.sl, 100.5 + 2 * direction);
    assert.equal(opened.tp, 100.5 - 3 * direction);
    assert.equal(opened.filledAt, activation.end);
    assert.equal(opened.createdAt, activation.end);
    assert.equal(opened.fillEvidence.kind, "activation-close-market-virtual");
    assert.deepEqual(advanceGoldenSignal(opened, activation), opened);
    assert.equal(visibleGoldenSignals([opened], activation.end).length, 1);
    assert.match(goldenResultLabel(opened, {id:"XAUUSD",precision:2}), /MARKET ACTIVE/);
    const next = side === "buy" ? candle(activation.end, 100, 101, 97, 98) : candle(activation.end, 100, 104, 99, 103);
    assert.equal(advanceGoldenSignal(opened, next).status, "tp");
  });
}

test("the native reversal option only creates market reversals from XAUUSD M5 and leaves the old ledger intact", () => {
  const input = JSON.parse(readFileSync(new URL("./fixtures/xau-snr-dec09.json", import.meta.url)));
  const report = evaluateGoldenSignals({ ...input, mode: "technical-replay", options: { goldM5ReverseOnActivation: true } });
  const reversed = report.signals.filter(item => item.activationSource);
  assert.ok(reversed.length > 0);
  assert.ok(reversed.every(item => item.timeframe === "5m" && item.market === "XAUUSD" &&
    item.side !== item.activationSource.side && item.createdAt === item.fillObservedAt));
  assert.ok(report.signals.filter(item => item.reverseAtActivation).every(item => item.timeframe === "5m"));

  const baseline = evaluateGoldenSignals({ ...input, mode: "technical-replay" });
  const old = baseline.signals.find(item => item.timeframe === "5m" && ["tp", "sl"].includes(item.status));
  assert.ok(old);
  const prior = { ...old, version: "4.40.0" };
  const resumed = evaluateGoldenSignals({ ...input, mode: "technical-replay", previousSignals: [prior],
    options: { goldM5ReverseOnActivation: true, replayFrom: input.asOf } });
  assert.deepEqual(resumed.signals.find(item => item.id === prior.id), prior);
  const other = evaluateGoldenSignals({ market: "BTCUSDT", frames: input.frames, asOf: input.asOf,
    mode: "technical-replay", options: { goldM5ReverseOnActivation: true } });
  assert.equal(other.config.goldM5ReverseOnActivation, undefined);
  assert.ok(other.signals.every(item => !item.reverseAtActivation && !item.activationSource));
});

test("Gold M5 market reversal requires the activation close to clear the prior closed M5 range", () => {
  for (const side of ["buy", "sell"]) {
    const direction = side === "buy" ? 1 : -1;
    const trigger = {
      id: side, version: GOLDEN_VERSION, market: "XAUUSD", timeframe: "5m", executionTimeframe: "1m",
      side, status: "pending", mode: "live", reverseAtActivation: true,
      entry: 100, sl: 100 - 2 * direction, tp: 100 + 3 * direction,
      createdAt: start - 5, validFrom: start, lastEvaluatedAt: start - 5, expiresAt: start + 300, tick: .01,
    };
    const previousM5 = { high: 102, low: 98 };
    const blocked = advanceGoldenSignal(trigger, candle(start, 100, 103, 97, 100), { previousM5 });
    assert.equal(blocked.status, "cancelled");
    assert.equal(blocked.filledAt, undefined);
    const confirmed = advanceGoldenSignal(trigger, candle(start, 100, 103, 97, 100 - direction * 2.5), { previousM5 });
    assert.equal(confirmed.status, "active");
    assert.notEqual(confirmed.side, side);
  }
});

test("Gold M15 Fibonacci with an opposing impulse crossing the retest is cancelled", () => {
  const pending = {
    id: "fib", market: "XAUUSD", timeframe: "15m", executionTimeframe: "1m", method: "gold-fibonacci-v433",
    version: GOLDEN_VERSION, status: "pending", side: "sell", mode: "live", tick: .01,
    entry: 100, sl: 104, tp: 94, createdAt: start - 5, validFrom: start,
    lastEvaluatedAt: start - 5, expiresAt: start + 300,
  };
  const impulse = candle(start, 98, 103, 97.8, 102);
  assert.equal(advanceGoldenSignal(pending, impulse, {}).status, "cancelled");
  assert.equal(advanceGoldenSignal(pending, candle(start, 98, 101, 97.8, 99), {}).status, "active");
  assert.equal(advanceGoldenSignal({ ...pending, market: "EURUSD" }, impulse, {}).status, "active");
});
