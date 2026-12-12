import {CRYPTO_COST_MODEL,cryptoRateCosts} from "./golden-crypto-costs.mjs";
/** Rendering adapter only. Never infer trades from chart candles or alter a level. */
export const GOLDEN_VERSION = "golden-v3.0";
export const GOLDEN_LABELS = { "5m": "M5", "15m": "M15", "30m": "M30", "1h": "H1", "4h": "H4", "1d": "D1", "1w": "W1" };
export const GOLDEN_STATUS = { pending: "Menunggu limit", active: "Limit terisi", tp: "TP", sl: "SL", cut: "Exit dini", expired: "Kedaluwarsa", cancelled: "Dibatalkan", unresolved: "Data hasil belum lengkap" };
export const isGoldenOutcome = signal => ["tp", "sl", "cut"].includes(signal.status);
export const goldenCutLabel = signal => signal.r < 0 ? "CUT LOSS" : signal.r > 0 ? "CUT PROFIT" : "EXIT BE";
export const isOpenGoldenSignal = signal => signal.status === "pending" || signal.status === "active";
export const GOLDEN_GREY_RETENTION_SECONDS = 3 * 3600;
const greyStatuses = new Set(["cancelled", "expired", "unresolved"]);
// Expire the UI record three hours after publication, never erase the audit ledger.
export function visibleGoldenSignals(signals, asOf) {
  return (signals || []).filter(signal => {
    if (signal.reverseAtActivation) return false;
    if (!greyStatuses.has(signal.status) || !Number.isFinite(asOf)) return true;
    const releasedAt = Number.isFinite(signal.createdAt) ? signal.createdAt : signal.resolvedAt;
    return !Number.isFinite(releasedAt) || asOf - releasedAt < GOLDEN_GREY_RETENTION_SECONDS;
  });
}
// LIVE and SIM have different ID prefixes and may be published at different
// times. The setup is anchored to the decision candle used by the engine.
function goldenSetupIdentity(signal) {
  const decisionAt = signal.triggerClosedAt ?? signal.sourceClosedAt;
  if (signal.market && signal.timeframe && signal.side && signal.method && Number.isFinite(decisionAt)) {
    return [signal.market, signal.timeframe, decisionAt, signal.side, signal.method, ...(signal.activationSource ? ["market-reverse"] : [])].join(":");
  }
  // Older records can still carry the full setup identity in their native ID.
  const match = signal.id?.match(/^gm3(?:-sim)?:([^:]+:[^:]+:\d+(?:\.\d+)?:[^:]+:[^:]+)$/);
  return match?.[1] ?? null;
}

export function liveGoldenCounterparts(live, replay) {
  const bySetup = new Map();
  for (const signal of live) {
    const key = goldenSetupIdentity(signal);
    if (key !== null) bySetup.set(key, signal);
  }
  const counterparts = new Map();
  for (const signal of replay) {
    const key = goldenSetupIdentity(signal);
    const matchingLive = key !== null ? bySetup.get(key) : undefined;
    if (matchingLive) counterparts.set(signal.id, matchingLive);
  }
  return counterparts;
}

// The operational chart is not a merged execution ledger. A SIM record that
// disagrees with an open LIVE record on the same pair/timeframe is kept in
// simulation statistics and diagnostics, but must not look actionable.
export function opposingOpenGoldReplay(live, replay) {
  return replay.market === "XAUUSD" && !replay.reverseAtActivation && isOpenGoldenSignal(replay) &&
    live.some(signal => signal.market === replay.market && signal.timeframe === replay.timeframe &&
      !signal.reverseAtActivation && isOpenGoldenSignal(signal) && signal.side !== replay.side);
}
export function replayGoldenForDisplay(live, replay, counterparts = liveGoldenCounterparts(live, replay)) {
  return replay.filter(signal => !counterparts.has(signal.id) && !opposingOpenGoldReplay(live, signal));
}

export const isLegacyGoldGuard = script => Boolean(script?.language === "pine" && /GoldGuard v2|GGPermStats|f_mtf_life_ms\(|regimeRouterOnly/.test(script.source || ""));

export function initialGoldenCosts(market, lastPrice = 0) {
  const tick = 10 ** -(market?.precision ?? 2);
  if (market?.category === "Crypto") return { ...(cryptoRateCosts(lastPrice,tick) || {spread:tick,commission:tick,slippage:tick}), rateModel:CRYPTO_COST_MODEL };
  if (market?.asset === "XAU") return { spread: .30, commission: .10, slippage: .10 };
  return { spread: 3 * tick, commission: 2 * tick, slippage: 2 * tick };
}

export function validateCosts(costs) {
  return costs && (costs.rateModel===undefined||costs.rateModel===CRYPTO_COST_MODEL) && ["spread", "commission", "slippage"].every(k => typeof costs[k] === "number" && Number.isFinite(costs[k]) && costs[k] >= 0);
}

/** Show an older outcome at the exit when its entry is left of the chart. */
export function goldenLabelTime(signal, bars, period) {
  if (!bars?.length || !Number.isFinite(signal.createdAt)) return null;
  const first = bars[0].time, last = bars.at(-1);
  if (signal.status === "cut" && Number.isFinite(signal.resolvedAt)) {
    const end = last.end ?? last.time + period;
    return signal.resolvedAt >= first && signal.resolvedAt <= end + 5 ? Math.min(signal.resolvedAt, end - 1) : null;
  }
  if (signal.status === "active" && signal.createdAt < first &&
      signal.trailingStop?.updatedAt >= first && signal.trailingStop.updatedAt <= (last.end ?? last.time + period)) {
    return signal.trailingStop.updatedAt;
  }
  if (signal.createdAt >= first && signal.createdAt <= last.time + period * 5) return signal.createdAt;
  if (signal.createdAt < first && isGoldenOutcome(signal) && Number.isFinite(signal.resolvedAt) &&
      signal.resolvedAt > first && signal.resolvedAt <= (last.end ?? last.time + period)) {
    return Math.max(first, signal.resolvedAt - 1);
  }
  return null;
}

export function signalVisuals(signals, { bars, period, selectedId, enabled = true, asOf } = {}) {
  const visuals = { labels: [], lines: [], boxes: [], tables: [], shapes: [] };
  if (!enabled || !bars?.length) return visuals;
  signals = visibleGoldenSignals(signals, asOf);
  const first = bars[0].time, last = bars.at(-1).time;
  const end = last + period * 5;
  const statusTone = signal => signal.status === "cut" ? (signal.r < 0 ? "#7f1d1d" : "#0f766e")
    : signal.status === "sl" ? "#ef5350"
    : signal.status === "tp" ? "#22c55e"
    : signal.status === "active" ? "#f59e0b"
    : signal.status === "pending" ? "#3b82f6"
    : ["cancelled", "expired", "unresolved"].includes(signal.status) ? "#94a3b8"
    : signal.mode === "technical-replay" ? "#7c8aa5"
    : "#f59e0b";
  const statusText = signal => signal.status === "tp" ? "TP"
    : signal.status === "sl" ? "SL"
    : signal.status === "cut" ? goldenCutLabel(signal)
    : signal.status === "active" ? "ACTIVE"
    : signal.status === "pending" ? "PENDING"
    : signal.status === "expired" ? "EXP"
    : signal.status === "cancelled" ? "CANCEL"
    : signal.status === "unresolved" ? "?"
    : "ACTIVE";
  for (const signal of signals || []) {
    const x = goldenLabelTime(signal, bars, period);
    if (x === null || !Number.isFinite(signal.entry)) continue;
    const y = signal.status === "cut" || x !== signal.createdAt ? signal.exit ?? (signal.status === "tp" ? signal.tp : signal.trailingStop?.price ?? signal.sl) : signal.entry;
    const color = statusTone(signal);
    const label = `${signal.mode === "technical-replay" ? "SIM · " : ""}Signal ${signal.side === "buy" ? "BUY" : "SELL"} ${statusText(signal)}
E: ${signal.entry} | TP: ${signal.tp}
${signal.trailingStop ? "SL trail: " + signal.trailingStop.price : "SL: " + signal.sl} | ${GOLDEN_LABELS[signal.timeframe] || signal.timeframe}`;
    visuals.labels.push({ id: signal.id, x: x * 1000, y, xloc: "bar_time", yloc: "price", text: label,
      color, textcolor: signal.status === "cut" ? "#fff" : "#08141b", style: signal.side === "buy" ? "label_up" : "label_down", size: "tiny",
      tooltip: `${signal.id} | ${signal.side.toUpperCase()} ${signal.timeframe} | E ${signal.entry} | TP ${signal.tp} | SL ${signal.sl} | ${statusText(signal)}${(signal.conflictExit || signal.trailingExit || signal.structureExit) && typeof signal.resolution === "string" ? ` | ${signal.resolution}` : ""}` });
  }
  const chosen = (signals || []).find(s => s.id === selectedId);
  if (chosen && ["entry", "sl", "tp"].every(k => Number.isFinite(chosen[k]))) {
    const resolved = !["pending", "active"].includes(chosen.status) && Number.isFinite(chosen.resolvedAt);
    const start = Math.max(first, chosen.createdAt);
    const finish = Math.min(resolved ? chosen.resolvedAt : end, end);
    if (!Number.isFinite(start) || finish <= start) return visuals;
    const extend = resolved ? "none" : "right";
    visuals.lines.push({ id: chosen.id + ":entry", x1: start * 1000, x2: finish * 1000, y1: chosen.entry, y2: chosen.entry, xloc: "bar_time", color: chosen.status === "pending" ? "#3b82f6" : "#f59e0b", style: "solid", width: 2, extend });
    const trail = chosen.trailingStop;
    const riskEnd = trail ? Math.min(finish, trail.from) : finish;
    if (riskEnd > start) {
      visuals.lines.push({ id: chosen.id + ":sl", x1: start * 1000, x2: riskEnd * 1000, y1: chosen.sl, y2: chosen.sl,
        xloc: "bar_time", color: "#ef5350", style: "dashed", width: 2, extend: trail ? "none" : extend });
    }
    if (trail && finish > Math.max(start, trail.updatedAt)) {
      visuals.lines.push({ id: chosen.id + ":trailing-stop", x1: Math.max(start, trail.updatedAt) * 1000, x2: finish * 1000,
        y1: trail.price, y2: trail.price, xloc: "bar_time", color: "#2dd4bf", style: "dashed", width: 2, extend });
    }
    visuals.lines.push({ id: chosen.id + ":tp", x1: start * 1000, x2: finish * 1000, y1: chosen.tp, y2: chosen.tp, xloc: "bar_time", color: "#22c55e", style: "dashed", width: 2, extend });
    visuals.boxes.push({ id: chosen.id + ":entry-zone", left: start * 1000, right: finish * 1000,
      top: chosen.entryHigh, bottom: chosen.entryLow, xloc: "bar_time", border_color: "#ef535088", bgcolor: "#ef53501a", border_width: 1, text: "ENTRY" });
    const profitTop = Math.max(chosen.entry, chosen.tp), profitBottom = Math.min(chosen.entry, chosen.tp);
    visuals.boxes.push({ id: chosen.id + ":profit-zone", left: start * 1000, right: finish * 1000,
      top: profitTop, bottom: profitBottom, xloc: "bar_time", border_color: "#22c55e88", bgcolor: "#22c55e1f", border_width: 1, text: "TP" });
    const riskTop = Math.max(chosen.entry, chosen.sl), riskBottom = Math.min(chosen.entry, chosen.sl);
    if (riskEnd > start) visuals.boxes.push({ id: chosen.id + ":risk-zone", left: start * 1000, right: riskEnd * 1000,
      top: riskTop, bottom: riskBottom, xloc: "bar_time", border_color: "#ef535088", bgcolor: "#ef535022", border_width: 1, text: "SL" });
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

/** Only existing, rejected engine proposals. WATCH has no order or outcome. */
export function goldenWatchVisuals(candidates, bars, period) {
  if (!bars?.length || !Number.isFinite(period) || period <= 0) return [];
  const first = bars[0].time, last = bars.at(-1).time + period;
  const latest = new Map();
  for (const c of candidates || []) {
    if (!c || !['buy', 'sell'].includes(c.side) || c.status !== 'watch' || !Array.isArray(c.rejectionReasons) || !c.rejectionReasons.length || !Number.isFinite(c.sourceClosedAt) || c.sourceClosedAt < first || c.sourceClosedAt > last || !Number.isFinite(c.entry) || c.entry <= 0 || !Object.hasOwn(GOLDEN_LABELS, c.timeframe)) continue;
    const old = latest.get(c.timeframe);
    if (!old || c.sourceClosedAt > old.sourceClosedAt || (c.sourceClosedAt === old.sourceClosedAt && c.score > old.score)) latest.set(c.timeframe, c);
  }
  return [...latest.values()].map(c => ({ id: 'watch:' + c.id, x: c.sourceClosedAt * 1000, y: c.entry, xloc: 'bar_time', yloc: 'price', text: (c.tier === 'NEWS WATCH' ? 'NEWS WATCH ' : 'WATCH ') + GOLDEN_LABELS[c.timeframe], color: '#354254', textcolor: '#d3dbe8', style: c.side === 'buy' ? 'label_up' : 'label_down', size: 'tiny', tooltip: 'BUKAN SINYAL / ORDER | ' + c.side.toUpperCase() + ' | ' + c.rejectionReasons.join(' · ') }));
}

/** Read the actual Pine table, so the owner can copy stage counts without a screenshot. */
export function pineGoldenDiagnostics(visuals) {
  const wanted = /^(Status|Chart \/ HTF siap|Tren \/ pola cocok|Plan valid \/ terbit|Expired \/ cancel)$/;
  return (visuals?.tables || []).flatMap(t => t.cells || []).filter(r => wanted.test(r?.[0]?.text || '')).map(r => r[0].text + ': ' + (r[1]?.text || '—')).join(' | ');
}
