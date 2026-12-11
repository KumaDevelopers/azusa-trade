// Compare identical observed OHLC and fees over each WIB day.
import { readFileSync, writeFileSync } from 'node:fs';
import { evaluateGoldenSignals, GOLDEN_FRAMES, GOLDEN_VERSION, summarizeGoldenSignals } from '../lib/golden-engine.mjs';
import { goldenDailyReport } from '../lib/golden-daily.mjs';

const [diagnostic, output, ...olderDiagnostics] = process.argv.slice(2);
if (!diagnostic) throw new Error('Usage: node scripts/audit-golden-xau.mjs Golden-Diagnostic-XAUUSD.json [audit.json] [earlier-diagnostic.json ...]');
const raw = JSON.parse(readFileSync(diagnostic, 'utf8'));
if (raw.market !== 'XAUUSD' || !raw.frames || !Number.isFinite(raw.asOf)) throw new Error('Diagnostic XAUUSD tidak valid.');

const input = { market: raw.market, asOf: raw.asOf, frames: raw.frames, costs: raw.costs, frameAvailability: raw.frameAvailability };
const replay = { ...input, mode: 'technical-replay' };
const previous = evaluateGoldenSignals({ ...replay, options: { goldStrategy: 'legacy-v434' } });
const v435 = evaluateGoldenSignals({ ...replay, options: { goldConflictPolicy: false, goldProfitProtection: false, goldEntryConfirmation: false, goldNewsProtection: false, goldRiskSelection: false } });
const v436 = evaluateGoldenSignals({ ...replay, options: { goldProfitProtection: false, goldEntryConfirmation: false, goldNewsProtection: false, goldRiskSelection: false } });
const v437 = evaluateGoldenSignals({ ...replay, options: { goldEntryConfirmation: false, goldNewsProtection: false, goldRiskSelection: false } });
const v438 = evaluateGoldenSignals({ ...replay, options: { goldNewsProtection: false, goldRiskSelection: false, goldStructureGuard: false } });
const captures = [...olderDiagnostics.map(file => JSON.parse(readFileSync(file, "utf8"))), raw]
  .filter(report => report.market === "XAUUSD" && Number.isFinite(report.asOf) && report.asOf <= raw.asOf)
  .sort((a, b) => a.asOf - b.asOf);
const observedSchedules = captures.flatMap(report => [...(report.newsSchedule ?? []), ...(report.fundamental?.entryBlackouts ?? [])]);
const v439 = evaluateGoldenSignals({ ...replay, options: { newsSchedule: observedSchedules, goldStructureGuard: false } });
const v440 = evaluateGoldenSignals({ ...replay, options: { newsSchedule: observedSchedules } });
const current = evaluateGoldenSignals({ ...replay, options: { newsSchedule: observedSchedules, goldM5ReverseOnActivation: true, goldQuietHours: true, goldActivationCheck: true } });
let continued;
const sameCost = captures.filter(report => report.frames && JSON.stringify(report.costs) === JSON.stringify(raw.costs));
if (sameCost.length > 1) {
  for (const capture of sameCost) {
    continued = evaluateGoldenSignals({
      ...replay, frames: capture.frames, asOf: capture.asOf, frameAvailability: capture.frameAvailability,
      previousSignals: continued?.signals,
      options: { newsSchedule: observedSchedules, replayFrom: continued?.evaluatedAt, goldM5ReverseOnActivation: true, goldQuietHours: true, goldActivationCheck: true },
    });
  }
}
const capturedDay = (signals, mode, asOf, coverage) =>
  goldenDailyReport(signals ?? [], asOf, summarizeGoldenSignals, mode, GOLDEN_FRAMES, coverage ?? {});
const capturedLive = capturedDay(raw.signals, 'live', raw.asOf, raw.coverage);
const capturedSim = raw.replay &&
  capturedDay(raw.replay.signals, 'technical-replay', raw.replay.asOf ?? raw.asOf, raw.replay.coverage ?? raw.coverage);
const comparisons = {
  'LIVE diagnostic': capturedLive,
  'SIM diagnostic': capturedSim,
  'SIM v4.34': previous.daily,
  'SIM v4.35': v435.daily,
  'SIM v4.36': v436.daily,
  'SIM v4.37': v437.daily,
  'SIM v4.38': v438.daily,
  'SIM v4.39': v439.daily,
  'SIM v4.40': v440.daily,
  [`SIM v${GOLDEN_VERSION}`]: current.daily,
  [`SIM v${GOLDEN_VERSION} lanjutan`]: continued?.daily,
};
const rows = [];
for (const [label, report] of Object.entries(comparisons)) {
  if (!report) continue;
  for (const date of [current.daily.today, current.daily.yesterday]) {
    const row = report.days[date];
    if (!row) continue;
    const m = row.outcomes;
    rows.push({ basis: label, WIB: date, issued: row.issued.totalSignals, fills: row.fills,
      TP: m.takeProfits, SL: m.stopLosses, cutLoss: m.cutLosses, cutProfit: m.cutProfits, be: m.breakEvenExits, WR: m.winRate, netR: m.netR,
      cancel: m.cancelled, expired: m.expired, unresolved: m.unresolved });
  }
}
console.table(rows);
if (output) writeFileSync(output, JSON.stringify({
  market: raw.market, asOf: raw.asOf, timezone: 'Asia/Jakarta', version: GOLDEN_VERSION, inputVersion: raw.engineVersion,
  notes: [
    'Per-hari WIB, berdasarkan waktu hasil teramati. Kolom issued dan fills memakai tanggal terbit dan fill masing-masing.',
    'Replay memakai OHLC yang disediakan dan asumsi biaya. Jadwal yang diketahui diterapkan mulai v4.39. Actual historis dan fill broker tidak diuji.',
    'SIM lanjutan membawa catatan dari diagnostic lebih awal dengan asumsi biaya identik.',
    'Sampel pengembangan. Hasil di luar sampel dan performa forward belum diverifikasi.',
  ],
  rows, reports: comparisons,
}, null, 2) + '\n');
