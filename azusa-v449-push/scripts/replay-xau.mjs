import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { aggregateBars, validBar } from "../lib/instruments.mjs";
import { applyDollarTrend, measureDollarTrend } from "../lib/dollar-context.mjs";

const [source, from, to, output, ...tail] = process.argv.slice(2);
const dollarFlag = tail.indexOf("--dxy");
const dollarPath = dollarFlag >= 0 ? tail[dollarFlag + 1] : null;
const enginePath = tail[0] === "--dxy" ? null : tail[0];
const start = Date.parse(from) / 1000;
const finish = Date.parse(to) / 1000;
if (!source || !output || !Number.isFinite(start) || !Number.isFinite(finish) || finish <= start ||
  (dollarFlag >= 0 && !dollarPath)) {
  throw new Error("Gunakan node scripts/replay-xau.mjs MID-M5.csv FROM-UTC TO-UTC OUTPUT.json [ENGINE.mjs] [--dxy DXY-H1.csv]");
}
const engine = await import(enginePath ? pathToFileURL(resolve(enginePath)).href : "../lib/golden-engine.mjs");
async function readCandles(path, period) {
  const csv = (await readFile(path, "utf8")).trim().split(/\r?\n/);
  if (csv.shift() !== "datetime,open,high,low,close,volume") throw new Error("Header CSV tidak valid.");
  const rows = csv.map(row => {
    const [timestamp, open, high, low, close, volume] = row.split(",");
    const time = Date.parse(timestamp) / 1000;
    return { time, end: time + period, open: +open, high: +high, low: +low, close: +close, volume: +volume, closed: true };
  });
  if (!rows.length || rows.some((bar, i) => !validBar(bar) || bar.time % period || (i > 0 && bar.time <= rows[i - 1].time))) {
    throw new Error("Timestamp candle harus UTC, unik, sejajar dengan periodenya, dan terurut.");
  }
  return rows;
}
const bars = await readCandles(source, 300);

const frames = ["5m", "15m", "30m", "1h", "4h", "1d"];
const native = Object.fromEntries(frames.map(frame => [frame,
  frame === "5m" ? bars : aggregateBars(bars, frame).filter(bar => bar.closed),
]));
const offsets = Object.fromEntries(frames.map(frame => [frame, 0]));
const costs = { spread: .30, commission: .10, slippage: .10 };
const delay = 5;
const market = "XAUUSD";
const cap = engine.candleLimit(market);
const hourly = dollarPath ? await readCandles(dollarPath, 3600) : [];
const dollar = hourly.map((bar, i) => measureDollarTrend(hourly.slice(Math.max(0, i - 47), i + 1),
  bar.end + delay, "CSV historis · DXY H1"));
function macroAt(at) {
  const calendar = { available: true, fresh: true, allowNewSignals: true, bias: "neutral", assetBias: 0, knownAt: at };
  let low = 0, high = dollar.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (dollar[middle].observedAt <= at) low = middle + 1;
    else high = middle;
  }
  return applyDollarTrend(calendar, dollar[low - 1], at);
}
const history = new Map();
let ledger = [];

for (const bar of bars) {
  const asOf = bar.end + delay;
  if (asOf < start) continue;
  if (asOf >= finish) break;
  const windows = {};
  for (const frame of frames) {
    const series = native[frame];
    while (series[offsets[frame]]?.end <= asOf) offsets[frame]++;
    windows[frame] = series.slice(Math.max(0, offsets[frame] - cap), offsets[frame]);
  }
  const result = engine.evaluateGoldenSignals({ market, frames: windows, costs, asOf, previousSignals: ledger, macroAt });
  for (const signal of result.signals) history.set(signal.id, signal);
  ledger = result.signals.filter(signal => signal.status === "pending" || signal.status === "active" ||
    asOf - signal.createdAt < 7 * 86400);
}

const signals = [...history.values()];
const report = {
  mode: dollarPath ? "price-and-dxy-point-in-time" : "technical-point-in-time",
  version: engine.GOLDEN_VERSION,
  market, from, to, cap, delay, costs,
  metrics: engine.summarizeGoldenSignals(signals, "technical-replay"),
  signals,
};
await writeFile(output, JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report.metrics, null, 2));
