// Fixed price-unit policy, explicitly matching the requested pip convention.
export const limitOffset = market => ({ XAUUSD: 3, BTCUSDT: 200 })[market] ?? 0;
const clean = n => Number(n.toFixed(8));
// A hidden reverse trigger's raw side is used for price execution, but its
// eventual MARKET side is used for exposure and direction arbitration.
export const plannedSide = signal => signal.status === 'pending' && signal.reverseAtActivation && signal.market === 'XAUUSD' && ['5m','15m','30m','1h'].includes(signal.timeframe)
  ? (signal.side === 'buy' ? 'sell' : 'buy') : signal.side;
export function offsetPendingLimit(signal, costs = signal.costs, preserveReverse = false) {
  const distance = limitOffset(signal.market);
  if (!distance || signal.status !== 'pending' || signal.limitOffset || Number.isFinite(signal.filledAt)) return signal;
  const direction = signal.side === 'buy' ? 1 : -1;
  const delta = -direction * distance;
  const shift = n => clean(n + delta);
  const entry = shift(signal.entry), sl = shift(signal.sl), tp = shift(signal.tp);
  const risk = clean(Math.abs(entry - sl));
  const spread = costs?.spread ?? 0, commission = costs?.commission ?? 0, slippage = costs?.slippage ?? 0;
  const riskWithCosts = clean(risk + spread + commission + slippage);
  if (!(entry > 0 && sl > 0 && tp > 0 && riskWithCosts > 0 && direction * (tp-entry) > spread + commission)) return null;
  return { ...signal, entry, entryLow: shift(signal.entryLow), entryHigh: shift(signal.entryHigh), sl, tp, risk, riskWithCosts,
    costs, netRR: clean((Math.abs(tp-entry)-spread-commission)/riskWithCosts),
    reverseAtActivation: preserveReverse && signal.reverseAtActivation ? true : undefined,
    m15WideRisk: preserveReverse && signal.reverseAtActivation ? signal.m15WideRisk : undefined,
    originalTarget: undefined, targetTimeframe: undefined,
    limitOffset: { distance, delta, originalEntry: signal.entry, originalSL: signal.sl, originalTP: signal.tp },
    targetBasis: `${signal.targetBasis ?? ''} | Limit offset ${delta > 0 ? '+' : ''}${delta}; jarak SL/TP awal dipertahankan.`,
    reasons: [...(signal.reasons ?? []), `Limit ${signal.side.toUpperCase()} digeser ${delta > 0 ? '+' : ''}${delta} satuan harga; SL/TP dan RR dihitung ulang.`] };
}
// Shifted orders use an inclusive touch, never the original limit.
export const limitTouched = (signal, bar) => signal.side === 'buy'
  ? bar.low <= signal.entry - (signal.limitOffset ? 0 : (signal.tick || 0))
  : bar.high >= signal.entry + (signal.limitOffset ? 0 : (signal.tick || 0));
export const limitExpired = (signal, end) => ({ ...signal, status: signal.limitOffset ? 'cancelled' : 'expired',
  ...(signal.limitOffset ? { cancelledAt: signal.expiresAt } : {}), resolvedAt: signal.expiresAt, lastEvaluatedAt: end,
  resolution: 'Limit tidak tersentuh sebelum kedaluwarsa; tidak dihitung SL.' });
