/** Rendering adapter only. Never infer trades from chart candles or alter a level. */
export const GOLDEN_VERSION = "golden-v3.0";
export const GOLDEN_LABELS = { "5m": "M5", "15m": "M15", "30m": "M30", "1h": "H1", "4h": "H4", "1d": "D1", "1w": "W1" };
export const GOLDEN_STATUS = { pending: "Menunggu limit", active: "Limit terisi", tp: "TP", sl: "SL", expired: "Kedaluwarsa", cancelled: "Dibatalkan", unresolved: "Data hasil belum lengkap" };
export const isLegacyGoldGuard = script => Boolean(script?.language === "pine" && /GoldGuard v2|GGPermStats|f_mtf_life_ms\(|regimeRouterOnly/.test(script.source || ""));

export function initialGoldenCosts(market, lastPrice = 0) {
  const tick = 10 ** -(market?.precision ?? 2);
  if (market?.category === "Crypto") return { spread: Math.max(tick, lastPrice * .00015), commission: Math.max(tick, lastPrice * .002), slippage: Math.max(tick, lastPrice * .0002) };
  if (market?.asset === "XAU") return { spread: .30, commission: .10, slippage: .10 };
  return { spread: 3 * tick, commission: 2 * tick, slippage: 2 * tick };
}

export function validateCosts(costs) {
  return costs && ["spread", "commission", "slippage"].every(k => typeof costs[k] === "number" && Number.isFinite(costs[k]) && costs[k] >= 0);
}

export function signalVisuals(signals, { bars, period, selectedId, enabled = true } = {}) {
  const visuals = { labels: [], lines: [], boxes: [], tables: [], shapes: [] };
  if (!enabled || !bars?.length) return visuals;
  const first = bars[0].time, last = bars.at(-1).time;
  const end = last + period * 5;
  for (const signal of signals || []) {
    if (!Number.isFinite(signal.createdAt) || !Number.isFinite(signal.entry)) continue;
    if (signal.createdAt < first || signal.createdAt > end) continue;
    const color = signal.mode === "technical-replay" ? "#8493ae" : signal.status === "sl" ? "#e67383" : signal.status === "tp" ? "#3fcba5" : ["cancelled", "expired", "unresolved"].includes(signal.status) ? "#8896a9" : signal.side === "buy" ? "#37bda0" : "#d69964";
    const label = (signal.mode === "technical-replay" ? "SIM · " : "") + (GOLDEN_LABELS[signal.timeframe] || signal.timeframe) + " " + (signal.side === "buy" ? "B" : "S") + (["tp", "sl"].includes(signal.status) ? " · " + signal.status.toUpperCase() : "");
    visuals.labels.push({ id: signal.id, x: signal.createdAt * 1000, y: signal.entry, xloc: "bar_time", yloc: "price", text: label,
      color, textcolor: "#08141b", style: signal.side === "buy" ? "label_up" : "label_down", size: "tiny",
      tooltip: `${signal.id} | ${signal.side.toUpperCase()} ${signal.timeframe} | Entry ${signal.entry} | TP ${signal.tp} | SL ${signal.sl} | ${GOLDEN_STATUS[signal.status] || signal.status}` });
  }
  const chosen = (signals || []).find(s => s.id === selectedId);
  if (chosen && ["entry", "sl", "tp"].every(k => Number.isFinite(chosen[k]))) {
    const start = Math.max(first, Math.min(chosen.createdAt, last));
    const finish = Math.max(start + period, end);
    for (const [field, color] of [["entry", "#dcb974"], ["sl", "#d66f7c"], ["tp", "#3fcba5"]]) {
      visuals.lines.push({ id: chosen.id + ":" + field, x1: start * 1000, x2: finish * 1000, y1: chosen[field], y2: chosen[field], xloc: "bar_time", color, style: field === "entry" ? "solid" : "dashed", width: 1 });
    }
    visuals.boxes.push({ id: chosen.id + ":entry", left: start * 1000, right: finish * 1000,
      top: chosen.entryHigh, bottom: chosen.entryLow, xloc: "bar_time", border_color: "#dcb97470", bgcolor: "#dcb97415", border_width: 1 });
  }
  return visuals;
}

/** Validate only generated ledger structure; the engine validates execution fields too. */
export function readGoldenLedger(raw, { market, source }) {
  if (!raw || raw.version !== GOLDEN_VERSION || raw.market !== market || raw.source !== source || !Array.isArray(raw.signals)) return null;
  const ids = new Set();
  for (const signal of raw.signals) {
    if (!signal || typeof signal.id !== "string" || ids.has(signal.id)
      || !["entry", "entryLow", "entryHigh", "sl", "tp", "createdAt", "expiresAt"].every(k => Number.isFinite(signal[k]))
      || !["buy", "sell"].includes(signal.side)
      || !Object.hasOwn(GOLDEN_LABELS, signal.timeframe)
      || !Object.hasOwn(GOLDEN_STATUS, signal.status)
      || (signal.side === "buy" ? !(signal.sl < signal.entry && signal.tp > signal.entry) : !(signal.tp < signal.entry && signal.sl > signal.entry))) return null;
    ids.add(signal.id);
  }
  return raw;
}
