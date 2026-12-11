/**
 * Reproducible descriptive smoke audit of the ORIGINAL bundled snapshots.
 * No downloads, candle synthesis, parameter search, or 80% performance claim.
 * Intentionally rewrites docs/GOLDEN-SNAPSHOT-AUDIT.{json,md} on every run.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { evaluateGoldenSignals, GOLDEN_FRAMES, GOLDEN_VERSION, candleLimit, summarizeGoldenSignals } from "../lib/golden-engine.mjs";
import { initialGoldenCosts } from "../lib/golden-display.mjs";
import { byId, frames as frameSeconds } from "../lib/instruments.mjs";

const root = resolve(import.meta.dirname, "..");
const snapshotDirectory = resolve(root, "public/snapshots");
const outputDirectory = resolve(root, "docs");
const symbols = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT", "XRPUSDT"];
const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
const iso = seconds => Number.isFinite(seconds) ? new Date(seconds * 1000).toISOString() : null;
const seconds = value => Number.isFinite(value) ? value > 1e11 ? value / 1000 : value : null;
const fixed = value => Number.isFinite(value) ? value.toFixed(2) : "—";
const compact = value => Number.isFinite(value) ? String(Number(value.toPrecision(10))) : "—";
const timestamp = value => iso(value)?.replace("T", " ").replace(/\.\d{3}Z$/, " UTC") ?? "—";
const names = new Set(await readdir(snapshotDirectory));
const engineBytes = await readFile(resolve(root, "lib/golden-engine.mjs"));
const displayBytes = await readFile(resolve(root, "lib/golden-display.mjs"));
const scriptBytes = await readFile(resolve(root, "scripts/audit-golden.mjs"));
const audits = [];

for (const symbol of symbols) {
  const market = byId[symbol];
  const cap = candleLimit(market);
  if (cap !== 400) throw new Error(`Cap crypto berubah untuk ${symbol}: ${cap}; audit dihentikan.`);
  const loaded = [];
  for (const frame of GOLDEN_FRAMES) {
    const fileName = `${symbol}-${frame}.json`;
    if (!names.has(fileName)) continue;
    const bytes = await readFile(resolve(snapshotDirectory, fileName));
    const payload = JSON.parse(bytes);
    if (!Array.isArray(payload.bars) || !payload.bars.length || !Number.isFinite(payload.updated)) throw new Error(`Snapshot asli tidak valid: ${fileName}`);
    loaded.push({ frame, fileName, hash: sha256(bytes), bytes: bytes.length, source: payload.source, capturedAt: seconds(payload.updated), bars: payload.bars });
  }
  if (!loaded.length || !loaded.some(input => input.frame === "5m")) throw new Error(`Snapshot asli ${symbol} / M5 tidak tersedia.`);
  // The cut-off is the original collection time for this symbol, not today's date.
  const asOf = Math.max(...loaded.map(input => input.capturedAt));
  const supplied = Object.fromEntries(loaded.map(input => [input.frame, input.bars.slice(-cap)]));
  const lastFiveMinute = supplied["5m"].filter(bar => bar.closed === true && (bar.end ?? bar.time + 300) <= asOf).at(-1);
  if (!lastFiveMinute || !Number.isFinite(lastFiveMinute.close)) throw new Error(`Harga referensi biaya ${symbol} tidak valid.`);
  const costs = initialGoldenCosts(market, lastFiveMinute.close);
  const result = evaluateGoldenSignals({ market, frames: supplied, asOf, mode: "technical-replay", costs, options:{limitEntryOffsetPolicy:true,goldAdaptiveDirection:true,wibSessionPolicy:true,nonGoldProtection:true} });
  const inputs = GOLDEN_FRAMES.map(frame => {
    const input = loaded.find(item => item.frame === frame);
    if (!input) return { frame, available: false, rawCount: 0, suppliedCount: 0, usedClosedCount: 0, cap, note: "Tidak tersedia; tidak diagregasi, disalin, atau disintesis." };
    const rawFirst = input.bars[0];
    const rawLast = input.bars.at(-1);
    return {
      frame, available: true, file: `public/snapshots/${input.fileName}`, sha256: input.hash, bytes: input.bytes,
      source: input.source, capturedAt: input.capturedAt, capturedAtISO: iso(input.capturedAt),
      rawCount: input.bars.length, suppliedCount: supplied[frame].length, usedClosedCount: result.coverage[frame].bars, cap,
      rawFirstOpen: rawFirst.time, rawFirstOpenISO: iso(rawFirst.time),
      rawLastEnd: rawLast.end ?? rawLast.time + frameSeconds[frame], rawLastEndISO: iso(rawLast.end ?? rawLast.time + frameSeconds[frame]),
      firstUsedOpen: result.coverage[frame].first, firstUsedOpenISO: iso(result.coverage[frame].first),
      lastUsedClose: result.coverage[frame].lastClosedAt, lastUsedCloseISO: iso(result.coverage[frame].lastClosedAt),
      engineCoverage: result.coverage[frame],
    };
  });
  audits.push({
    symbol, asOf, asOfISO: iso(asOf), availableFrames: inputs.filter(input => input.available).map(input => input.frame),
    missingFrames: inputs.filter(input => !input.available).map(input => input.frame),
    inputs, costs: { ...costs, referenceFrame: "5m", referenceClose: lastFiveMinute.close, referenceAt: lastFiveMinute.end ?? lastFiveMinute.time + 300,
      method: "initialGoldenCosts(market, last confirmed M5 close)",
      convention: "Biaya dalam satuan harga, ditetapkan sekali pada harga referensi dan tetap untuk seluruh replay; asumsi UI, bukan tarif venue yang diverifikasi." },
    result,
  });
}

const allSignals = audits.flatMap(audit => audit.result.signals);
const aggregate = summarizeGoldenSignals(allSignals, "technical-replay");
const availableInputs = audits.flatMap(audit => audit.inputs.filter(input => input.available));
const inputCounts = [...new Set(availableInputs.map(input => input.rawCount))].sort((a, b) => a - b);
const report = {
  title: "Audit deskriptif snapshot asli — Golden Moment",
  schemaVersion: 1, generatedAt: new Date().toISOString(), engineVersion: GOLDEN_VERSION,
  reproduction: { command: "npm run audit:golden", node: process.version, engineSha256: sha256(engineBytes), displayHelperSha256: sha256(displayBytes), auditScriptSha256: sha256(scriptBytes) },
  protocol: {
    mode: "technical-replay", optimization: false, parameterOverrides: false, networkRequests: false,
    syntheticCandles: false, resampling: false, dateShifting: false,
    perTimeframeCaps: { crypto: 400, forexAndGold: 180 },
    actualInput: `${availableInputs.length} snapshot asli Binance Spot; jumlah candle per file: ${inputCounts.join(", ")}. Cap tetap 400, data tidak ditambah agar mencapai cap.`,
    asOfPolicy: "Waktu pengambilan paling akhir dalam snapshot asli masing-masing simbol; timestamp harga tidak diubah.",
    costPolicy: "Asumsi biaya UI dipanggil sekali pada close M5 terakhir masing-masing simbol; tidak ada pencarian biaya/parameter yang memperbagus hasil.",
    executionModel: "Replay OHLC timeframe sumber; lihat resolution/ambiguous setiap sinyal. Ini bukan eksekusi broker dan berbeda dari lifecycle live berbasis M5.",
    fundamentalHistoryAvailable: false, goldHistoryAvailable: false, outOfSample: false, targetWinRate: 80, targetVerified: false,
  },
  limitations: [
    "Audit smoke/in-sample deskriptif pada sampel yang pendek dan tidak seragam antar-timeframe; bukan validasi strategi menyeluruh.",
    "Tidak ada arsip fundamental point-in-time. Filter actual/consensus, blackout, dan sinyal live teknikal+fundamental tidak diuji oleh replay ini.",
    "Tidak ada snapshot gold/forex asli dalam paket. Akurasi atau winrate XAUUSD belum dapat diukur dari berkas ini.",
    "M30 dan W1 tidak tersedia; tidak dibuat dari candle lain. Setup yang memerlukan konfirmasi timeframe tersebut tetap dibatasi engine.",
    "OHLC tidak memperlihatkan seluruh urutan intrabar. Hasil menggunakan konvensi konservatif engine dan bukan konfirmasi fill broker.",
    "Biaya merupakan asumsi UI dalam satuan harga, tetap sepanjang replay; belum diverifikasi terhadap venue atau setiap harga historis.",
    "Sinyal lintas timeframe/simbol dapat berkorelasi. CI Wilson deskriptif dan drawdown 1R/sinyal bukan interval/jumlah risiko portofolio yang terverifikasi.",
    "Tidak ada tuning terhadap hasil ini; winrate 80% belum terbukti, termasuk jika persentase sampel kecil kebetulan melebihi target.",
  ],
  summary: {
    symbols: audits.length, snapshotFiles: audits.reduce((sum, audit) => sum + audit.inputs.filter(input => input.available).length, 0),
    rawCandlesAcrossFrames: audits.reduce((sum, audit) => sum + audit.inputs.reduce((subtotal, input) => subtotal + input.rawCount, 0), 0),
    usedCandlesAcrossFrames: audits.reduce((sum, audit) => sum + audit.inputs.reduce((subtotal, input) => subtotal + input.usedClosedCount, 0), 0),
    aggregate,
  },
  audits,
};

const metricRows = audits.map(({ symbol, result }) => {
  const m = result.metrics;
  return `| ${symbol} | ${m.totalSignals} | ${m.closed} | ${m.wins} | ${m.losses} | ${m.winRate === null ? "—" : `${fixed(m.winRate)}%`} | ${fixed(m.netR)} | ${m.pending} / ${m.active} | ${m.expired} / ${m.cancelled} / ${m.unresolved} |`;
});
const firstInputs = audits[0].inputs;
const dateRows = firstInputs.map(input => `| ${input.frame} | ${input.available ? `${input.rawCount} / ${input.usedClosedCount}` : "0 / 0"} | ${input.cap} | ${input.available ? timestamp(input.rawFirstOpen) : "Tidak tersedia"} | ${input.available ? timestamp(input.rawLastEnd) : "Tidak tersedia"} |`);
const costRows = audits.map(({ symbol, costs }) => `| ${symbol} | ${compact(costs.referenceClose)} | ${compact(costs.spread)} | ${compact(costs.commission)} | ${compact(costs.slippage)} |`);
const asOfRows = audits.map(({ symbol, asOf }) => `| ${symbol} | ${timestamp(asOf)} |`);
const allDiagnostics = allSignals.length ? allSignals.map(signal => `| ${signal.market} | ${signal.timeframe} | ${signal.method} | ${signal.side} | ${timestamp(signal.createdAt)} | ${signal.status} | ${signal.entry} | ${signal.sl} | ${signal.tp} | ${fixed(signal.r)} |`).join("\n") : "Tidak ada sinyal yang lolos seluruh aturan replay pada snapshot ini. Tidak ada winrate yang dapat dihitung.";
const countsText = `${aggregate.totalSignals} sinyal, ${aggregate.closed} selesai (${aggregate.wins} untung / ${aggregate.losses} rugi), net ${fixed(aggregate.netR)}R`;
const markdown = `# Audit snapshot asli — Golden Moment

Hasil deskriptif: **${countsText}**. Winrate sampel: **${aggregate.winRate === null ? "belum dapat dihitung" : `${fixed(aggregate.winRate)}%`}**. **Target 80% belum terbukti.**

Audit ini hanya smoke/replay teknikal pada data bawaan. Tidak ada fundamental historis point-in-time maupun data gold; hasil ini tidak menilai performa sinyal live teknikal+fundamental. Tidak ada pencarian parameter, penggandaan candle, agregasi timeframe, atau penggeseran tanggal untuk memperbaiki hasil.

## Protokol dan cakupan

- Jalankan ulang: \`npm run audit:golden\`. Perintah ini sengaja menulis ulang JSON dan Markdown audit di folder \`docs\`.
- Engine: ${GOLDEN_VERSION}. Parameter default engine dipakai tanpa perubahan.
- ${report.summary.snapshotFiles} snapshot asli Binance Spot, ${report.summary.rawCandlesAcrossFrames} candle jika seluruh timeframe dijumlahkan; ini bukan ${report.summary.rawCandlesAcrossFrames} observasi harga yang independen.
- Jumlah candle per file: ${inputCounts.join(", ")}. Batas crypto tetap **400** per timeframe; batas gold/forex tetap **180**. Tidak ada data buatan untuk memenuhi batas maksimum.
- M30 dan W1 tidak tersedia. Engine tidak menganggap timeframe kosong sebagai konfirmasi.
- Ledger replay memakai OHLC timeframe sumber. Lifecycle live memakai M5 bersama; tidak ada klaim kesetaraan fill broker.

Timestamp awal/akhir dan jumlah candle sama untuk kelima simbol pada masing-masing timeframe. Hash SHA-256 setiap file, waktu pengambilan per file, coverage engine, alasan penolakan, kandidat, serta seluruh objek sinyal tercatat dalam JSON audit.

| Timeframe | Candle asli / terpakai | Cap | Awal candle pertama | Akhir candle terakhir |
| --- | ---: | ---: | --- | --- |
${dateRows.join("\n")}

Waktu evaluasi memakai timestamp pengambilan asli per simbol:

| Simbol | As-of asli |
| --- | --- |
${asOfRows.join("\n")}

## Hasil sampel

| Simbol | Sinyal | Selesai | Untung | Rugi | Winrate | Net R | Pending / aktif | Expired / batal / unresolved |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
${metricRows.join("\n")}

Gabungan equal-risk 1R/sinyal: expectancy ${fixed(aggregate.expectancyR)}R; profit factor ${aggregate.profitFactorUnbounded ? "tidak terbatas pada sampel tanpa loss, belum informatif" : fixed(aggregate.profitFactor)}; drawdown urutan hasil ${fixed(aggregate.maxDrawdownR)}R. Gabungan ini bukan simulasi modal/portofolio. Hasil pending, aktif, expired, batal, dan unresolved tidak dimasukkan sebagai kemenangan.

${aggregate.closed ? `Interval Wilson 95% deskriptif: ${fixed(aggregate.winRateCI95[0])}%–${fixed(aggregate.winRateCI95[1])}%. Karena observasi dapat berkorelasi dan jumlahnya terbatas, interval ini tidak memvalidasi target winrate.` : "Tanpa trade selesai, tidak ada estimasi winrate atau interval yang dapat dilaporkan."}

## Asumsi biaya

Biaya diambil tepat dari \`initialGoldenCosts(market, closeM5Terakhir)\`, dalam satuan harga, sekali per simbol. Nilainya tetap sepanjang replay. Komisi default crypto pada UI saat audit adalah 0,2% round-trip dari harga referensi; ini asumsi, bukan tarif exchange yang diverifikasi.

| Simbol | Close M5 referensi | Spread | Komisi round-trip | Slippage stop |
| --- | ---: | ---: | ---: | ---: |
${costRows.join("\n")}

## Semua sinyal yang diterbitkan replay

${allSignals.length ? `| Simbol | TF | Metode | Arah | Terbit | Status | Entry | SL | TP | Hasil R |\n| --- | --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: |\n${allDiagnostics}` : allDiagnostics}

## Batas kesimpulan

${report.limitations.map(item => `- ${item}`).join("\n")}

JSON: \`GOLDEN-SNAPSHOT-AUDIT.json\`. Manifest mencakup hash engine, helper biaya, skrip audit, dan setiap snapshot agar perubahan input/versi dapat diketahui saat reproduksi.
`;

await mkdir(outputDirectory, { recursive: true });
await writeFile(resolve(outputDirectory, "GOLDEN-SNAPSHOT-AUDIT.json"), JSON.stringify(report, null, 2) + "\n");
await writeFile(resolve(outputDirectory, "GOLDEN-SNAPSHOT-AUDIT.md"), markdown);
console.log(`Golden Moment snapshot audit: ${countsText}; WR ${aggregate.winRate === null ? "n/a" : `${fixed(aggregate.winRate)}%`}.`);
console.log(`${report.summary.snapshotFiles} original files, ${report.summary.usedCandlesAcrossFrames} used candles across frames; cap crypto400 / forex-gold180 unchanged.`);
console.log("Wrote docs/GOLDEN-SNAPSHOT-AUDIT.json and docs/GOLDEN-SNAPSHOT-AUDIT.md. Technical-only descriptive sample; 80% target NOT verified.");
