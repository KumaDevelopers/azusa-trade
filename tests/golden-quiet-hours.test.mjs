import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evaluateGoldenSignals } from '../lib/golden-engine.mjs';
import { GOLDEN_APP_POLICY, wibEntryBlocked } from '../lib/golden-session-wib.mjs';

// Exercise the same real price setup in two clock positions; only timestamps
// shift. This tests publication, rather than just the hour helper or metadata.
const raw = JSON.parse(readFileSync(new URL('./fixtures/xau-snr-dec09.json', import.meta.url)));
const decision = 1796798405;
// The adaptive engine publishes a first-retest SELL 300 seconds earlier in
// replay; LIVE still finds the fresh SNR BUY. Compare each mode to its own
// positive control, with identical prices and only the clock shifted.
const method = mode => mode === 'live' ? 'gold-snr-flip-v432' : 'gold-first-retest-v433';
function input(hours, mode) {
  const shift = hours * 3600;
  const asOf = decision + shift;
  const frames = Object.fromEntries(Object.entries(raw.frames).map(([tf, bars]) => [tf,
    bars.map(b => ({ ...b, time: b.time + shift, end: b.end + shift }))]));
  const fundamental = { available: true, fresh: true, allowNewSignals: true, blocked: false,
    bias: 'neutral', knownAt: asOf - 1, validUntil: asOf + 90 };
  return { ...raw, frames, mode, asOf, fundamental, options: GOLDEN_APP_POLICY };
}
const fresh = (report, asOf, mode) => report.signals.find(s => s.timeframe === '5m' && s.method === method(mode) && s.createdAt === asOf - (mode === 'live' ? 0 : 300));
for (const mode of ['live', 'technical-replay']) {
  test(`v4.43 ${mode}: same qualified XAU setup blocked before 07 WIB, allowed after reopening`, () => {
    const quiet = input(-7, mode); // 06:40:05 WIB
    const resumed = input(-6, mode); // 07:40:05 WIB
    assert.equal(wibEntryBlocked(quiet.asOf), true);
    assert.equal(wibEntryBlocked(resumed.asOf), false);
    // Positive control: disabling ONLY the clock restriction permits the setup.
    const control = evaluateGoldenSignals({ ...quiet, options: { ...GOLDEN_APP_POLICY, wibSessionGuard: false } });
    assert.ok(fresh(control, quiet.asOf, mode), 'Fixture must qualify without blackout');
    const blocked = evaluateGoldenSignals(quiet);
    assert.ok(!fresh(blocked, quiet.asOf, mode));
    assert.ok(blocked.signals.every(s => !wibEntryBlocked(s.createdAt) &&
      (!Number.isFinite(s.filledAt) || !wibEntryBlocked(s.filledAt))), 'No publications/fills inside blackout');
    const reopened = evaluateGoldenSignals(resumed);
    const published = fresh(reopened, resumed.asOf, mode);
    assert.ok(published, 'Fresh setup must qualify after 07 WIB');
    assert.equal(published.side, fresh(control, quiet.asOf, mode).side);
    assert.equal(published.status, 'pending');
    assert.ok(!published.reverseAtActivation && !published.activationSource);
    assert.ok(reopened.signals.every(s => !wibEntryBlocked(s.createdAt) &&
      (!Number.isFinite(s.filledAt) || !wibEntryBlocked(s.filledAt))));
  });
}

test('v4.43 midnight: retire legacy pending reverse; cut active M5/M15; preserve M30-W1 and allow their real TP', () => {
  const midnight = Date.parse('2026-12-11T00:00:00+07:00') / 1000;
  const seed = (timeframe, status = 'active', id = timeframe) => ({ id, setupKey: id, version: '4.40.1',
    market: 'XAUUSD', timeframe, executionTimeframe: '5m', side: 'buy', mode: 'live', status,
    createdAt: midnight - 900, validFrom: midnight - 900, expiresAt: midnight + 86400,
    lastEvaluatedAt: midnight - 300, entry: 3650, entryLow: 3650, entryHigh: 3650,
    sl: 3640, tp: 3670, tick: .01, riskWithCosts: 10.5,
    costs: { spread: .3, commission: .1, slippage: .1 },
    ...(status === 'active' ? { filledAt: midnight - 900, fillObservedAt: midnight - 600 } : {}) });
  const activeFrames = ['5m', '15m', '30m', '1h', '4h', '1d', '1w'];
  const previousSignals = [...activeFrames.map(tf => seed(tf)), { ...seed('5m', 'pending', 'legacy-reverse'), reverseAtActivation: true }];
  const before = { time: midnight - 300, end: midnight, open: 3650, high: 3654, low: 3648, close: 3652, closed: true, volume: 100 };
  const after = { time: midnight, end: midnight + 300, open: 3652, high: 3671, low: 3651, close: 3669, closed: true, volume: 100 };
  const run = (bars, asOf, prior) => evaluateGoldenSignals({ market: 'XAUUSD', mode: 'live', asOf,
    frames: { '5m': bars }, previousSignals: prior, options: GOLDEN_APP_POLICY });
  const atMidnight = run([before], midnight, previousSignals);
  const byId = Object.fromEntries(atMidnight.signals.map(s => [s.id, s]));
  assert.equal(byId['legacy-reverse'].status, 'cancelled');
  assert.ok(!byId['legacy-reverse'].filledAt);
  for (const tf of ['5m','15m']) {
    assert.equal(byId[tf].status, 'cut');
    assert.equal(byId[tf].resolvedAt, midnight);
    assert.equal(byId[tf].exit, 3651.9);
    assert.ok(byId[tf].r > 0);
  }
  for (const tf of activeFrames.slice(2)) assert.equal(byId[tf].status, 'active');
  const next = run([before, after], after.end, atMidnight.signals);
  const resolved = Object.fromEntries(next.signals.map(s => [s.id, s]));
  for (const tf of ['5m','15m']) assert.deepEqual(resolved[tf], byId[tf]);
  for (const tf of activeFrames.slice(2)) assert.equal(resolved[tf].status, 'tp');
  assert.equal(resolved['legacy-reverse'].status, 'cancelled');
});
