import { GOLD_BOX } from "./golden-frequency-routes.mjs";
import { GOLD_MULTI_METHODS } from "./golden-xau-confluence.mjs";
import { GOLD_SNR_FLIP, GOLD_SNR_RECLAIM } from "./golden-xau-snr.mjs";
import { GOLD_AUCTION_METHODS } from "./golden-xau-strategy.mjs";

const reclaimMethods = new Set([GOLD_SNR_RECLAIM, GOLD_MULTI_METHODS[3]]);
const displacementZones = new Set([GOLD_MULTI_METHODS[0], GOLD_MULTI_METHODS[1], GOLD_AUCTION_METHODS.fvg]);

/** Entry confirmation checks the structure in front of the proposed limit.
 * All bands exclude the decision candle and are expressed in ATR units. */
export function goldEntryConfirmationIssue({ bars, index, side, atr, entry, target, method, range, frame, primaryTrend, htf = [], recentStructure = [], priceAction }) {
  const bar = bars[index];
  if (!(atr > 0) || bar?.closed !== true) return null;
  let first = index;
  while (first > Math.max(0, index - 8) && bars[first - 1].closed === true &&
      bars[first - 1].end === bars[first].time) first--;
  const previous = bars.slice(first, index);
  if (previous.length < 2) return "XAUUSD: struktur sebelum entry belum memiliki dua candle tertutup berurutan.";
  const forwardEdge = candle => side === 1 ? candle.high : -candle.low;
  const close = side * bar.close;
  const edge = Math.max(...previous.map(forwardEdge));
  const brokeEdge = close >= edge + .04 * atr;

  const sweptWithoutBreak = frame !== "5m" && forwardEdge(bar) > edge + .15 * atr &&
    close >= edge - .45 * atr && !brokeEdge;
  const chasingWall = !brokeEdge && close >= edge - .20 * atr && side * entry >= edge - .40 * atr;
  if (!range && !displacementZones.has(method) && (chasingWall || recentStructure.length && sweptWithoutBreak) &&
      side * target > edge + .15 * atr) {
    return "XAUUSD: limit continuation terlalu dekat batas yang belum ditembus dengan close.";
  }

  if (method === GOLD_BOX && Math.min(side * (bar.close - bar.open), side * (bar.close - previous.at(-1).close)) < .08 * atr) {
    return "XAUUSD: pantulan range belum ditutup searah setelah pivot.";
  }

  const localBreak = close >= Math.max(...previous.slice(-2).map(forwardEdge)) + .04 * atr;
  const approach = previous.length >= 6 ? side * (previous.at(-1).close - previous.at(-6).close) : 0;
  const mayFade = range || method === GOLD_SNR_FLIP;
  const recent = recentStructure.slice(-Math.min(previous.length, 3));
  const lastBreak = recent.findLastIndex(value => value !== 0);
  const flipLevel = method === GOLD_SNR_FLIP ? priceAction?.level : undefined;
  const flipHeld = lastBreak >= 0 && Number.isFinite(flipLevel) &&
    previous.slice(previous.length - recent.length + lastBreak).every(candle => side * (candle.close - flipLevel) >= 0) &&
    side * (bar.close - flipLevel) >= .15 * atr;
  if (mayFade && recent[lastBreak] === -side && !localBreak && !flipHeld) {
    return "XAUUSD: struktur sumber masih patah ke arah lawan; tunggu reclaim baru.";
  }
  const opposition = htf.filter(row => row.status === "confirmed" &&
    (row.recentStructureSide === -side || row.structureSide === -side || row.trend === -side));
  if (mayFade && opposition.length >= 2 && !brokeEdge) {
    return "XAUUSD: reversal melawan dua timeframe di atas belum menembus batas struktur.";
  }
  if (mayFade && approach < -1.45 * atr && !localBreak) {
    return "XAUUSD: impuls lawan menuju zona masih utuh; tunggu close menembus dua candle terakhir.";
  }
  if (mayFade && frame === "5m" && primaryTrend === -side && !localBreak) {
    return "XAUUSD M5: reversal melawan tren M15 belum menembus struktur lokal.";
  }
  if (previous.length >= 3 && reclaimMethods.has(method) && side * (bar.close - previous.at(-3).close) < -.45 * atr && !localBreak) {
    return "XAUUSD: reclaim masih melawan tekanan tiga candle; tunggu break struktur pendek.";
  }
  return null;
}
