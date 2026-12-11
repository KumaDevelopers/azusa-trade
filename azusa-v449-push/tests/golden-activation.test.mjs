import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { activateScriptConfig, normalizeGoldenConfigs } from '../lib/indicator-activation.mjs';
const scripts = [{ id: 'gold', language: 'pine', source: '// GOLDEN_MOMENT_V3' }];
const config = (uid, kind = 'gold', visible = true, frame = '') => ({ uid, kind, visible, frame });
test('Golden automatic mode does not remove manually registered Pine from chart/manager', () => {
  const original = [config('ema', 'ema'), config('g1')];
  assert.equal(normalizeGoldenConfigs(original, scripts), original);
  const terminal = readFileSync(new URL('../components/terminal.tsx', import.meta.url), 'utf8');
  assert.match(terminal, /normalizeGoldenConfigs\(savedIndicators, scripts\)/);
  assert.doesNotMatch(terminal, /savedIndicators\.filter/);
  assert.match(terminal, /useIndicators\(indicators, scripts/);
  assert.match(terminal, /<IndicatorManager[^>]+configs=\{indicators\}/);
});
test('recover duplicate registrations from v3.2 while preserving another timeframe and unrelated indicators', () => {
  const original = [config('ema', 'ema'), config('g1', 'gold', false), config('g2'), config('g3', 'gold', true, '4h')];
  assert.deepEqual(normalizeGoldenConfigs(original, scripts).map(c => c.uid), ['ema', 'g2', 'g3']);
});
test('running same script at capacity reuses active registration, without false slot error', () => {
  const original = [config('ema', 'ema'), config('g1')];
  const next = activateScriptConfig(original, config('g2'), 2);
  assert.equal(next.accepted, true);
  assert.equal(next.uid, 'g1');
  assert.deepEqual(next.configs, original);
});
test('Run registers or reactivates the script and respects capacity', () => {
  assert.equal(activateScriptConfig([config('ema', 'ema')], config('g1'), 1).accepted, false);
  assert.equal(activateScriptConfig([], config('g1'), 1).configs[0].uid, 'g1');
  assert.equal(activateScriptConfig([config('g1', 'gold', false)], config('g2'), 1).configs[0].visible, true);
});
