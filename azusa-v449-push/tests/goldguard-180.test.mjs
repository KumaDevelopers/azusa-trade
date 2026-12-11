import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
test('Golden Moment replaces the old method-parity gate with exact 180/400 budget contract', () => {
  const output = execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/check-goldguard-180.mjs', import.meta.url))], { encoding: 'utf8' });
  assert.match(output, /gold\/forex 180, crypto 400/);
  assert.match(output, /No winrate guarantee/);
});
