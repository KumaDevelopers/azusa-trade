/** Fixed price offsets requested for newly published virtual limits only.
 * BTC custom "20 pips" means 200 USDT, not the exchange's tick or standard FX pip.
 * Preserve gross stop/target distances. Reverse triggers retain their original
 * side until the existing market-reverse activation at a confirmed close.
 */
const DISTANCES = Object.freeze({ XAUUSD: 3, BTCUSDT: 200 });
export const pendingOffsetDistance = market => DISTANCES[market] ?? 0;
const clean = n => Number(n.toFixed(8));
export function offsetPendingLimit(signal, costAt = () => signal.costs) {
  const distance = pendingOffsetDistance(signal.market);
  if (!distance || signal.status !== 'pending' || Number.isFinite(signal.filledAt) || signal.pendingEntryOffset) return signal;
  const d = signal.side === 'buy' ? 1 : -1;
  const shift = -d * distance;
  const entry = clean(signal.entry + shift), sl = clean(signal.sl + shift), tp = clean(signal.tp + shift);
  if (![entry,sl,tp].every(n => Number.isFinite(n) && n > 0) || d*(entry-sl)<=0 || d*(tp-entry)<=0) return null;
  const costs = costAt(entry) ?? {};
  const risk = clean(Math.abs(entry-sl));
  const fee = (costs.spread ?? 0) + (costs.commission ?? 0);
  const riskWithCosts = clean(risk + fee + (costs.slippage ?? 0));
  const netRR = clean((Math.abs(tp-entry)-fee)/riskWithCosts);
  if (!(riskWithCosts>0 && Number.isFinite(netRR) && netRR>0)) return null;
  return {...signal, entry, sl, tp, risk, riskWithCosts, netRR, costs,
    entryLow:clean((signal.entryLow ?? signal.entry)+shift), entryHigh:clean((signal.entryHigh ?? signal.entry)+shift),
    pendingEntryOffset:{policy:'fixed-offset-v452', originalEntry:signal.entry, originalSL:signal.sl, originalTP:signal.tp, side:signal.side, distance, shift},
    targetBasis:`${signal.targetBasis ?? ''} | Offset limit: ${shift>0?'+':''}${shift}; SL/TP digeser dengan jarak tetap.`,
    reasons:[...(signal.reasons ?? []),`Offset limit wajib ${signal.market}: ${shift>0?'+':''}${shift} satuan harga.`]};
}
// Exact observed touch for new offset limits only; keep the historical
// one-tick penetration convention for old/other instruments.
export const pendingTouchBuffer = signal => signal.pendingEntryOffset?.policy === 'fixed-offset-v452' ? 0 : Math.max(Number(signal.tick)||0,Math.abs(signal.entry)*1e-12);
export function pendingExpired(signal, observedAt) {
  const shifted = signal.pendingEntryOffset?.policy === 'fixed-offset-v452';
  return {...signal,status:shifted?'cancelled':'expired',resolvedAt:signal.expiresAt,lastEvaluatedAt:observedAt,
    ...(shifted?{cancelledAt:signal.expiresAt,exit:null,r:null,filledAt:null,fillObservedAt:null,fillPrice:null}:{}),
    resolution:shifted?'CANCEL: limit offset tidak tersentuh sampai masa berlaku habis pada data teramati.':'Limit kedaluwarsa tanpa fill dalam candle yang teramati.'};
}
