import { effectiveGoldenStop } from "./golden-xau-trailing.mjs";
import { frames, validBar } from "./instruments.mjs";

const timeframes = { "5m": "M5", "15m": "M15", "30m": "M30", "1h": "H1" };
const tf = signal => timeframes[signal.timeframe];
const directionOf = signal => signal.side === "buy" ? 1 : -1;
const clean = value => Number(value.toFixed(8));

/** A switch is atomic. The live or simulated book is changed only after
 * every opposing order can be resolved on evidence available at decision time. */
export function planGoldConflict({ signal, existing, structure, priorStructure, quote, requireRoom = false, sameM5Reverse = false }) {
  const changes = [];
  const side = directionOf(signal);
  const at = signal.createdAt;
  for (const prior of existing) {
    if (!tf(prior) || (sameM5Reverse ? prior.timeframe !== "5m" || signal.timeframe !== "5m" : prior.timeframe === signal.timeframe) || prior.side === signal.side || prior.createdAt > at ||
        !["pending", "active"].includes(prior.status)) continue;
    const name = `${tf(prior)} ${prior.side.toUpperCase()}`;
    const failedStructure = priorStructure(prior) === side;
    const higher = frames[signal.timeframe] > frames[prior.timeframe];
    const margin = Number(signal.score) - Number(prior.score);
    const htfAligned = signal.htf?.some(row => row.status === "confirmed" &&
      (row.trend === side || row.structureSide === side));
    const beatsPrior = higher
      ? ((structure || failedStructure) && margin >= -4) || (htfAligned && margin >= 6)
      : failedStructure && structure && margin >= 6;
    if (!sameM5Reverse && !beatsPrior) return { reason: `Konflik arah XAUUSD dengan ${name}. Sinyal lawan belum cukup kuat.`, changes: [] };

    const opponent = { signalId: signal.id, timeframe: signal.timeframe, side: signal.side };
    const detail = `Konflik arah dengan ${tf(signal)} ${signal.side.toUpperCase()}.`;
    const validFrom = prior.validFrom ?? prior.createdAt;
    if (prior.status === "pending" && at <= validFrom && !Number.isFinite(prior.filledAt)) {
      changes.push({ ...prior, status: "cancelled", resolvedAt: at, cancelledAt: at, lastEvaluatedAt: at,
        conflictExit: opponent, resolution: `${detail} Limit dibatalkan sebelum berlaku.` });
      continue;
    }

    const observation = quote(prior);
    if (!observation || observation.at > at ||
        prior.lastEvaluatedAt !== (observation.bar.closed ? observation.bar.end : observation.bar.time) ||
        !validBar(observation.bar)) {
      return { reason: `Konflik arah XAUUSD dengan ${name}. Harga exit belum terverifikasi.`, changes: [] };
    }
    const { bar } = observation;
    if (requireRoom && prior.status === "active") {
      const retreat = side * (bar.close - signal.entry);
      const room = side * (signal.tp - bar.close);
      // Do not close verified exposure to chase an opposite limit whose
      // target is already much nearer than the retracement to its entry.
      if (room <= 0 || retreat > 2 * room) {
        return { reason: `Konflik arah XAUUSD dengan ${name}. TP setup lawan terlalu dekat dibanding jarak ke entry.`, changes: [] };
      }
    }
    if (prior.status === "pending") {
      const sidePrior = directionOf(prior);
      const touched = sidePrior === 1 ? bar.low <= prior.entry : bar.high >= prior.entry;
      if (Number.isFinite(prior.filledAt) || !bar.closed && touched) {
        return { reason: `Konflik arah XAUUSD dengan ${name}. Fill pada candle berjalan belum dapat dipastikan.`, changes: [] };
      }
      changes.push({ ...prior, status: "cancelled", resolvedAt: at, cancelledAt: at, lastEvaluatedAt: at,
        conflictExit: opponent, resolution: `${detail} Limit belum terisi saat dibatalkan.` });
      continue;
    }
    if (!Number.isFinite(prior.filledAt) || !Number.isFinite(prior.fillObservedAt) || prior.fillObservedAt > observation.at) {
      return { reason: `Konflik arah XAUUSD dengan ${name}. Waktu fill posisi lama belum terverifikasi.`, changes: [] };
    }
    const dir = directionOf(prior);
    const stop = effectiveGoldenStop(prior);
    // Closed bars have already run through TP/SL. A forming candle that
    // crosses either boundary first must wait for normal execution handling.
    if ((!bar.closed && (dir === 1 ? bar.low <= stop || bar.high >= prior.tp : bar.high >= stop || bar.low <= prior.tp)) ||
        dir * (bar.close - stop) <= 0 || dir * (prior.tp - bar.close) <= 0) {
      return { reason: `Konflik arah XAUUSD dengan ${name}. Tunggu verifikasi TP/SL posisi lama.`, changes: [] };
    }
    const fees = prior.costs ?? {};
    const slippage = Math.max(0, Number(fees.slippage) || 0);
    const cost = Math.max(0, Number(fees.spread) || 0) + Math.max(0, Number(fees.commission) || 0);
    const risk = prior.riskWithCosts || Math.abs(prior.entry - prior.sl) + cost + slippage;
    const exit = clean(bar.close - dir * slippage);
    const r = clean((dir * (exit - prior.entry) - cost) / risk);
    changes.push({ ...prior, status: "cut", resolvedAt: at, lastEvaluatedAt: at, exit, r,
      outcomeTimeframe: observation.frame,
      conflictExit: { ...opponent, observedAt: observation.at, price: bar.close },
      resolution: `${detail} Posisi virtual ditutup menurut harga teramati dan biaya.` });
  }
  return { reason: null, changes };
}

// Conflict-only reverse: confirmed BUY pressure selects SELL, and vice versa.
// This never invents an opposite setup or uses the eventual outcome of a trade.
export function goldM5ReverseSide(pressure) {
  return pressure === 1 ? "sell" : pressure === -1 ? "buy" : null;
}

export function planGoldM5ReverseConflict({ signal, existing, pressure, quote, requireRoom = false }) {
  if (signal.market !== "XAUUSD" || signal.timeframe !== "5m" || !["buy", "sell"].includes(signal.side) || !Number.isFinite(signal.createdAt)) return { reason: "M5 REVERSE: identitas atau waktu sinyal tidak valid.", changes: [] };
  const open = existing.filter(row => row.market === "XAUUSD" && row.timeframe === "5m" &&
    row.mode === signal.mode && !row.reverseAtActivation && row.id !== signal.id &&
    ["pending", "active"].includes(row.status));
  const opponents = open.filter(row => row.side !== signal.side);
  if (!opponents.length) return { reason: null, changes: [] };
  const preferred = goldM5ReverseSide(pressure);
  if (!preferred) return { reason: "Konflik M5 REVERSE: dominasi belum terkonfirmasi; tahan sinyal baru.", changes: [] };
  if (signal.side !== preferred) return { reason: `Konflik M5 REVERSE: pertahankan ${preferred.toUpperCase()}, jangan terbitkan ${signal.side.toUpperCase()}.`, changes: [] };
  const plan = planGoldConflict({ signal, existing: opponents, structure: false, priorStructure: () => 0, quote, requireRoom, sameM5Reverse: true });
  return { ...plan, changes: plan.changes.map(row => ({ ...row, resolution: `M5 REVERSE (${pressure === 1 ? "BUY" : "SELL"} dominan → ${preferred.toUpperCase()}). ${row.resolution}` })) };
}
