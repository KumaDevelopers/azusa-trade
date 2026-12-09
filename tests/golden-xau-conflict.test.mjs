import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { advanceGoldenSignal, evaluateGoldenSignals } from '../lib/golden-engine.mjs';
import { GOLDEN_VERSION as LEDGER_VERSION, readGoldenLedger, signalVisuals } from '../lib/golden-display.mjs';
import { goldenResultLabel } from '../lib/golden-result-label.mjs';
import { planGoldConflict } from '../lib/golden-xau-conflict.mjs';

const raw = JSON.parse(readFileSync(new URL('./fixtures/xau-conflict-dec09.json', import.meta.url)));
const closedAt = raw.asOf - 5;
const bar = raw.frames['5m'].find(row => row.end === closedAt);
const signal = {
  market: 'XAUUSD', mode: 'live', version: '4.35.0', method: 'gold-snr-flip-v432',
  id: 'existing-buy', setupKey: 'existing-buy', side: 'buy', timeframe: '5m', executionTimeframe: '5m',
  score: 78, status: 'active', entry: bar.close + 1, entryLow: bar.close + .9, entryHigh: bar.close + 1.1,
  sl: bar.close - 4, tp: bar.close + 8, lastEvaluatedAt: closedAt,
  createdAt: closedAt - 900, validFrom: closedAt - 600, expiresAt: closedAt + 900,
  filledAt: closedAt - 600, fillObservedAt: closedAt - 300, riskWithCosts: 5.5, costs: raw.costs,
};
const live = {
  ...raw, mode: 'live',
  fundamental: { available: true, fresh: true, allowNewSignals: true, blocked: false,
    bias: 'neutral', knownAt: closedAt, validUntil: closedAt + 90 },
};
const opposite = { id: 'sell-m15', timeframe: '15m', side: 'sell', score: 91, createdAt: raw.asOf };
const quote = () => ({ bar, at: closedAt, frame: '5m' });

test('M15 countertrend requires broken M30 structure and a fresh own break', () => {
  const prior = { ...signal, timeframe: '30m' };
  const compare = params => planGoldConflict({ signal: opposite, existing: [prior], structure: true,
    priorStructure: () => 0, quote, ...params });
  assert.match(compare().reason, /M30 BUY/);
  assert.equal(compare({ priorStructure: () => -1, structure: false }).changes.length, 0);
  const switched = compare({ priorStructure: () => -1 });
  assert.equal(switched.reason, null);
  assert.equal(switched.changes[0].status, 'cut');
  assert.ok(switched.changes[0].r < 0);
  assert.equal(prior.status, 'active');
});

test('conflict preflight is atomic and cannot cancel a possibly filled limit', () => {
  const pending = { ...signal, id: 'pending', status: 'pending', filledAt: null, fillObservedAt: null };
  const former = { ...bar, closed: false, time: closedAt, high: signal.entry + 2, low: signal.entry - 1 };
  const request = { signal: opposite, existing: [signal, pending], structure: true, priorStructure: () => 0 };
  const uncertain = planGoldConflict({ ...request,
    quote: old => old.id === signal.id ? quote() : { bar: former, at: raw.asOf, frame: '5m' } });
  assert.match(uncertain.reason, /Fill/);
  assert.equal(uncertain.changes.length, 0);
  const safe = planGoldConflict({ ...request, existing: [{ ...pending, validFrom: raw.asOf + 60 }],
    quote: () => null });
  assert.equal(safe.changes[0].status, 'cancelled');
  assert.equal(safe.changes[0].filledAt, null);
  assert.equal(planGoldConflict({ ...request, quote: () => null }).changes.length, 0);
});

test('live engine cuts weaker active M5 and displays and counts the real virtual loss', () => {
  const result = evaluateGoldenSignals({ ...live, previousSignals: [signal] });
  const cut = result.signals.find(s => s.id === signal.id);
  const sell = result.signals.find(s => s.timeframe === '15m' && s.side === 'sell');
  assert.equal(cut.status, 'cut');
  assert.equal(sell.status, 'pending');
  assert.equal(cut.conflictExit.signalId, sell.id);
  assert.equal(cut.conflictExit.observedAt, closedAt);
  assert.equal(cut.resolvedAt, raw.asOf);
  assert.equal(cut.sl, signal.sl);
  assert.ok(cut.exit > cut.sl && cut.r < 0);
  assert.equal(result.metrics.losses, 1);
  assert.equal(result.metrics.cutLosses, 1);
  assert.equal(result.metrics.stopLosses, 0);
  assert.equal(result.daily.days[result.daily.today].outcomes.cutLosses, 1);
  assert.match(goldenResultLabel(cut, { id: 'XAUUSD', precision: 2 }), /CUT LOSS[\s\S]+Lawan M15 SELL/);
  const source = 'biquote MT5';
  assert.ok(readGoldenLedger({ version: LEDGER_VERSION, market: 'XAUUSD', source, signals: result.signals }, { market: 'XAUUSD', source }));
  const label = signalVisuals([cut], { bars: raw.frames['5m'], period: 300 }).labels[0];
  assert.equal(label.color, '#7f1d1d');
  assert.equal(label.textcolor, '#fff');
  assert.equal(label.y, cut.exit);
  assert.deepEqual(advanceGoldenSignal(cut, raw.frames['5m'].at(-1)), cut);
});

test('blocked opposing live setup keeps M30 BUY, and legacy SL remains final', () => {
  const previousLoss = { ...signal, id: 'prior-sl', setupKey: 'prior-sl', status: 'sl', r: -1,
    exit: signal.sl, resolvedAt: closedAt - 300 };
  const stronger = { ...signal, timeframe: '30m', score: 95 };
  const result = evaluateGoldenSignals({ ...live, previousSignals: [stronger, previousLoss] });
  assert.equal(result.signals.find(s => s.id === stronger.id).status, 'active');
  assert.equal(result.signals.find(s => s.id === previousLoss.id).status, 'sl');
  assert.equal(result.signals.some(s => s.timeframe === '15m' && s.side === 'sell'), false);
  assert.ok(result.rejections.some(row => /Konflik arah XAUUSD dengan M30 BUY/.test(row.reason)));
});

test('future candles cannot trigger a live reversal ahead of their close', () => {
  const before = closedAt - 1;
  const result = evaluateGoldenSignals({ ...live, asOf: before, fundamental: { ...live.fundamental, knownAt: before },
    previousSignals: [{ ...signal, lastEvaluatedAt: closedAt - 300 }] });
  assert.equal(result.signals.find(s => s.id === signal.id).status, 'active');
  assert.ok(!result.signals.some(s => s.conflictExit));
});

test('replay keeps a single direction across overlapping intraday publication windows', () => {
  const r = evaluateGoldenSignals({ ...raw, asOf: raw.asOf + 800, mode: 'technical-replay' });
  const signals = r.signals.filter(s => ['5m', '15m', '30m', '1h'].includes(s.timeframe));
  assert.ok(signals.length);
  const end = signal => signal.resolvedAt ?? Infinity;
  for (const a of signals) for (const b of signals) {
    if (a.timeframe === b.timeframe || a.side === b.side) continue;
    assert.ok(Math.max(a.createdAt, b.createdAt) >= Math.min(end(a), end(b)), `${a.id} vs ${b.id}`);
  }
});
