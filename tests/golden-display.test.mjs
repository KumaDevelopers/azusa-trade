import test from "node:test";
import assert from "node:assert/strict";
import { GOLDEN_VERSION, signalVisuals, readGoldenLedger, isLegacyGoldGuard } from "../lib/golden-display.mjs";

const signal = { id: "gm3:XAUUSD:5m:900:buy:liquidity-sweep", timeframe: "5m", side: "buy", method: "liquidity-sweep", createdAt: 900, expiresAt: 3000,
  entry: 100, entryLow: 99.8, entryHigh: 100.2, sl: 98, tp: 104, netRR: 1.5, score: 90, status: "sl", r: -1 };
const bars = [{ time: 0, open: 99, high: 101, low: 98, close: 100, closed: true }, { time: 1800, open: 100, high: 105, low: 96, close: 101, closed: true }];

test("M5 records remain visible on higher chart frames with original times and fixed prices", () => {
  const original = structuredClone(signal);
  for (const period of [300, 900, 3600, 86400]) {
    const visual = signalVisuals([signal], { bars, period, selectedId: signal.id });
    assert.equal(visual.labels.length, 1);
    assert.equal(visual.labels[0].x, signal.createdAt * 1000);
    assert.match(visual.labels[0].text, /M5 B.*SL/);
    assert.deepEqual(visual.lines.map(line => line.y1), [100, 98, 104]);
  }
  assert.deepEqual(signal, original);
});

test("ledger reload retains losses and rejects source or symbol mixing and invalid frozen levels", () => {
  const saved = { version: GOLDEN_VERSION, market: "XAUUSD", source: "biquote MT5", signals: [signal] };
  const identity = { market: "XAUUSD", source: "biquote MT5" };
  assert.equal(readGoldenLedger(saved, identity).signals[0].r, -1);
  assert.equal(readGoldenLedger(saved, { ...identity, source: "Binance Spot" }), null);
  assert.equal(readGoldenLedger(saved, { ...identity, market: "BTCUSDT" }), null);
  assert.equal(readGoldenLedger({ ...saved, signals: [{ ...signal, sl: 101 }] }, identity), null);
  assert.equal(readGoldenLedger({ ...saved, signals: [signal, signal] }, identity), null);
});

test("retired GoldGuard methods are detected without muting unrelated custom Pine", () => {
  assert.equal(isLegacyGoldGuard({ language: "pine", source: "// GoldGuard v2.0\nindicator('custom renamed')" }), true);
  assert.equal(isLegacyGoldGuard({ language: "pine", source: "indicator('My EMA')\nplot(ta.ema(close,20))" }), false);
  assert.equal(isLegacyGoldGuard({ language: "pine", source: "// GOLDEN_MOMENT_V3\nindicator('GoldGuard Golden Moment v3')" }), false);
});

test('technical replay is clearly labelled SIM, not an observed live TP/SL', () => {
  const visual = signalVisuals([{...signal, id: 'gm3-sim:fixture', mode: 'technical-replay'}], {bars, period: 300});
  assert.match(visual.labels[0].text, /^SIM · M5 B/);
  assert.equal(visual.labels[0].color, '#8493ae');
});
