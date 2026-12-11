// Compatibility smoke of the Golden Moment manual Pine companion on LOCAL real data.
// This does not backtest the app's live fundamental engine or certify winrate.
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { readArchive, archivePath, frameSeconds } from '../lib/market-archive.mjs';
import { runAdvancedPine } from '../lib/pine-advanced.mjs';
import { byId, primaryFrames } from '../lib/instruments.mjs';

const root = resolve(import.meta.dirname, '..');
const symbol = (process.argv[2] || 'BTCUSDT').toUpperCase();
const frame = process.argv[3] || '15m';
if (!byId[symbol] || !primaryFrames.includes(frame)) throw Error('Gunakan simbol aplikasi dan timeframe M5–W1 yang valid.');
const limit = byId[symbol].category === 'Crypto' ? 400 : 180;
const source = await readFile(resolve(root, 'indicators/GoldGuard.pine'), 'utf8');
async function local(symbol, timeframe) {
  for (const path of [resolve(root, 'public', 'snapshots', `${symbol}-${timeframe}.json`), resolve(root, 'public', archivePath(symbol, timeframe).slice(1))]) {
    try {
      const payload = JSON.parse(await readFile(path, 'utf8'));
      return payload.bars || readArchive(payload, symbol, timeframe);
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  return [];
}
const input = (await local(symbol, frame)).filter(bar => bar.closed !== false).slice(-limit);
if (input.length < 60) throw Error(`Data lokal ${symbol} ${frame} belum cukup (${input.length}); tambahkan data asli. Tidak perlu menaikkan cap ${limit}.`);
const fetchImpl = async address => {
  const url = new URL(address, 'http://local.test');
  const rows = await local(url.searchParams.get('symbol'), url.searchParams.get('frame'));
  return { ok: rows.length > 0, status: rows.length ? 200 : 404, json: async () => ({ bars: rows.filter(bar => bar.closed !== false).slice(-limit), stale: false, error: 'Data HTF lokal belum tersedia.' }) };
};
const started = performance.now();
const result = await runAdvancedPine(source, input.map(bar => ({ ...bar, end: bar.end ?? bar.time + frameSeconds(frame), closed: true })), { market: symbol, frame, fetchImpl });
console.log(`PineTS companion ${symbol} ${frame}: ${input.length}/${limit} bars, ${Math.round(performance.now() - started)}ms, ${result.warnings.length} warnings.`);
console.log('Default v3.4 is a technical SIM; manual fundamental mode blocks signals until verified. This is runtime validation only, not an 80% winrate or TradingView parity claim.');
