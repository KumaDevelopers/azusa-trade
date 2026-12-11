// Compatibility command retained; verifies the new 180/400 contract, not legacy parity.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source = readFileSync(new URL('../indicators/GoldGuard.pine', import.meta.url), 'utf8');
const companion = readFileSync(new URL('../indicators/GoldGuard-Golden-Moment.pine', import.meta.url), 'utf8');
assert.equal(source, companion, 'Default Pine and exported companion must be identical.');
assert.match(source, /GOLDEN_MOMENT_V3/);
assert.match(source, /int historyBars = isCrypto \? 400 : 180/);
const requests = source.split('\n').filter(line => line.includes('request.security('));
assert.equal(requests.length, 3);
for (const line of requests) {
  assert.match(line, /calc_bars_count = historyBars/);
  assert.match(line, /close\[1\]/, 'HTF values must be confirmed before publication.');
  assert.match(line, /barmerge.lookahead_on/);
}
assert.doesNotMatch(source, /reverseOutput|request\.security_lower_tf|ta\.ema\(close, 200\)/);
assert.match(source, /if barstate\.isconfirmed and inWindow/);
assert.match(source, /state == 1 and bar_index > born/);
assert.match(source, /BELUM TERVERIFIKASI/);
console.log('[OK] Golden Moment: gold/forex 180, crypto 400; 3 confirmed HTF requests; next-bar limit fills; frozen levels.');
console.log('[CATATAN] Static integrity only. Pine companion uses manual macro; app supplies live fundamental and canonical MTF. No winrate guarantee.');
