import { GOLDEN_VERSION, GOLDEN_LABELS } from './golden-display.mjs';
import { supportsGoldenSignalVersion } from './golden-engine.mjs';

const outcomes = new Set(['tp', 'sl', 'cut']);
export function isRecoverableLiveOutcome(s, market, asOf) {
  return Boolean(s && s.mode === 'live' && s.market === market && !s.reverseAtActivation &&
    supportsGoldenSignalVersion(s.version) && outcomes.has(s.status) &&
    typeof s.id === 'string' && s.id.startsWith('gm3:') && typeof s.method === 'string' &&
    Object.hasOwn(GOLDEN_LABELS, s.timeframe) && ['buy','sell'].includes(s.side) &&
    [s.entry,s.entryLow,s.entryHigh,s.sl,s.tp,s.createdAt,s.expiresAt,s.filledAt,s.resolvedAt,s.lastEvaluatedAt,s.exit,s.r].every(Number.isFinite) &&
    s.entryLow <= s.entry && s.entry <= s.entryHigh && s.exit > 0 && s.entry > 0 && s.sl > 0 && s.tp > 0 &&
    (s.side === 'buy' ? s.sl < s.entry && s.entry < s.tp : s.tp < s.entry && s.entry < s.sl) &&
    s.createdAt <= s.filledAt && s.filledAt <= s.resolvedAt && s.resolvedAt <= asOf && s.lastEvaluatedAt <= asOf &&
    s.lastEvaluatedAt >= s.filledAt && (!Number.isFinite(s.fillObservedAt) || s.fillObservedAt <= s.resolvedAt) &&
    (s.status !== 'tp' || (s.side === 'buy' ? s.exit >= s.tp - 1e-7 : s.exit <= s.tp + 1e-7)));
}

// Only exported, completed LIVE observations. A SIM, a screenshot, or an
// arbitrary OHLC crossing is never promoted into a LIVE history record.
export function readLiveHistory(raw, identity, asOf) {
  if (!raw || raw.market !== identity.market || raw.source !== identity.source) throw new Error('Market atau sumber data arsip berbeda.');
  let rows, exportedAt;
  if (raw.version === GOLDEN_VERSION && raw.report) {
    if (raw.report.mode !== 'live' || raw.report.market !== identity.market) throw new Error('Laporan bukan ledger LIVE.');
    rows = raw.report.signals; exportedAt = raw.exportedAt;
  } else if (raw.schemaVersion === 3) {
    rows = raw.signals; exportedAt = raw.asOf;
  } else if (raw.version === GOLDEN_VERSION && Array.isArray(raw.signals)) {
    rows = raw.signals; exportedAt = raw.updatedAt;
  } else throw new Error('Gunakan JSON ledger/diagnostik Golden asli.');
  if (!Array.isArray(rows) || !Number.isFinite(exportedAt) || exportedAt > asOf) throw new Error('Waktu atau isi arsip tidak valid.');
  const seen = new Set();
  const completed = [];
  for (const row of rows) {
    if (!row || row.mode !== 'live' || row.market !== identity.market || typeof row.id !== 'string' || seen.has(row.id)) throw new Error('Ledger bercampur atau ID ganda.');
    seen.add(row.id);
    if (!outcomes.has(row.status)) continue;
    if (!isRecoverableLiveOutcome(row, identity.market, exportedAt)) throw new Error('Bukti hasil LIVE tidak lengkap: ' + row.id);
    completed.push(row);
  }
  return completed;
}

// A recorded terminal result may settle an identical stale open copy from
// another browser tab. Never replace a terminal result or a different plan.
const samePlan = (a,b) => ['version','market','mode','timeframe','method','side','createdAt','entry','entryLow','entryHigh','sl','tp'].every(key=>a[key]===b[key]);
export function mergeLiveHistory(current, archived, identity, asOf) {
  const merged = new Map(current.map(s=>[s.id,s]));
  let added = 0;
  for (const s of archived) {
    if (!isRecoverableLiveOutcome(s, identity.market, asOf)) continue;
    const existing = merged.get(s.id);
    if (existing && (!['active','pending'].includes(existing.status) || !samePlan(existing,s) || existing.lastEvaluatedAt > s.resolvedAt)) continue;
    merged.set(s.id,s); added++;
  }
  return { signals: [...merged.values()].sort((a,b)=>a.createdAt-b.createdAt||a.id.localeCompare(b.id)), added };
}
export function liveHistorySnapshot(signals, identity, asOf) {
  const completed = signals.filter(s=>isRecoverableLiveOutcome(s, identity.market, asOf));
  return { version:GOLDEN_VERSION, ...identity, updatedAt:asOf, startedAt:completed.length?Math.min(...completed.map(s=>s.createdAt)):asOf, signals:completed };
}
