import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evaluateGoldenSignals, GOLDEN_VERSION } from '../lib/golden-engine.mjs';
import { GOLD_AUCTION_METHODS, goldStackingIssue, goldStrategySetups } from '../lib/golden-xau-strategy.mjs';

const row = (index, open, high, low, close) => ({
  time: index * 300, end: (index + 1) * 300, open, high, low, close, closed: true,
});

test('SMC uses a confirmed three-candle imbalance and its observed first return', () => {
  const bars = Array.from({ length: 60 }, (_, i) => row(i, 100, 100.35, 99.65, 100.1));
  bars[54] = row(54, 100.15, 102, 100.05, 101.95);
  bars[55] = row(55, 101.95, 102.2, 101.15, 102);
  bars[56] = row(56, 102, 102.1, 101.4, 101.8);
  bars[57] = row(57, 101.8, 101.9, 101.3, 101.4);
  bars[58] = row(58, 101.05, 101.2, 100.75, 100.95);
  bars[59] = row(59, 100.9, 101.45, 100.8, 101.4);
  const values = bars.map(() => ({ atr: 1, trend: 0, efficiency: .2, fast: 100.5 }));
  const fvg = (frame, series) => goldStrategySetups(frame, series, values, 59)
    .find(setup => setup.method === GOLD_AUCTION_METHODS.fvg);
  const buy = fvg('5m', bars);
  assert.ok(buy);
  assert.equal(buy.direction, 1);
  assert.ok(buy.structure < buy.entry && buy.entry < bars[59].close);
  assert.ok(buy.priceAction.displacementClosedAt < buy.priceAction.confirmationClosedAt);
  const mirror = bars.map(bar => ({ ...bar, open: 200 - bar.open, high: 200 - bar.low,
    low: 200 - bar.high, close: 200 - bar.close }));
  const sell = fvg('5m', mirror);
  assert.equal(sell.direction, -1);
  assert.ok(Math.abs(sell.entry + buy.entry - 200) < 1e-8);
  const m30 = bars.map(bar => ({ ...bar, time: bar.time * 6, end: bar.end * 6 }));
  assert.ok(fvg('30m', m30));
  assert.equal(fvg('4h', bars), undefined);
  assert.deepEqual(fvg('5m', [...bars, row(60, 105, 106, 90, 96)]), buy);
  const touched = bars.map((bar, i) => i === 56 ? { ...bar, low: 101.1 } : bar);
  assert.equal(fvg('5m', touched), undefined);
  const forming = bars.map((bar, i) => i === 59 ? { ...bar, closed: false } : bar);
  assert.equal(fvg('5m', forming), undefined);
});

test('extra same-side signal needs a distinct invalidation after the first trade reaches one R', () => {
  const prior = { status: 'active', side: 'buy', entry: 100, riskWithCosts: 3 };
  const next = { side: 'buy', sl: 101 };
  assert.ok(goldStackingIssue([prior], next, 102.9));
  assert.ok(goldStackingIssue([prior], { ...next, sl: 99 }, 104));
  assert.equal(goldStackingIssue([prior], next, 103), null);
});

test('default Gold scanner is causal, keeps v4.34 ledger, and honors news and costs', () => {
  const raw = JSON.parse(readFileSync(new URL('./fixtures/xau-snr-dec09.json', import.meta.url)));
  const replay = evaluateGoldenSignals({ ...raw, mode: 'technical-replay' });
  const signal = replay.signals.find(row => row.method === GOLD_AUCTION_METHODS.micro && row.timeframe === '5m');
  assert.ok(signal);
  assert.equal(replay.config.goldStrategy, 'xau-v435');
  assert.equal(replay.limits.perTimeframe, 180);
  assert.ok(signal.netRR >= 1.15 && signal.riskWithCosts <= 8);
  const asOf = signal.sourceClosedAt + 5;
  const fundamental = { available: true, fresh: true, allowNewSignals: true, blocked: false,
    bias: 'neutral', knownAt: asOf - 1, validUntil: asOf + 90 };
  const input = { ...raw, asOf, mode: 'live', fundamental };
  const scan = evaluateGoldenSignals(input);
  const live = scan.signals.find(row => row.method === signal.method && row.timeframe === '5m');
  assert.ok(live);
  assert.equal(live.version, GOLDEN_VERSION);
  assert.equal(live.createdAt, asOf);
  assert.equal(live.filledAt, null);
  assert.ok(live.validFrom > live.createdAt);
  const levels = ({ entry, sl, tp }) => [entry, sl, tp];
  assert.deepEqual(levels(live), levels(signal));
  assert.ok(!evaluateGoldenSignals({ ...input, fundamental: { ...fundamental, blocked: true, allowNewSignals: false } }).signals.length);
  assert.ok(!evaluateGoldenSignals({ ...input, costs: { spread: 10, commission: 1, slippage: 1 } }).signals.some(row => row.timeframe === '5m'));
  const prior = { ...live, version: '4.34.0' };
  const restored = evaluateGoldenSignals({ ...input, previousSignals: [prior] }).signals.filter(row => row.id === prior.id);
  assert.equal(restored.length, 1);
  assert.equal(restored[0].version, prior.version);
  assert.deepEqual(levels(restored[0]), levels(prior));
});
