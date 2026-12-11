/** XAUUSD only. Gold UI convention: one pip = 0.10 USD price movement.
 * Limits apply to planned risk including supplied spread, commission and
 * stop slippage. They cannot guarantee the realized loss in a market gap.
 */
export const GOLD_INTRADAY_MAX_RISK_PIPS = Object.freeze({'5m':80,'15m':120,'30m':200});
export function goldIntradayRiskIssue(frame, riskWithCosts, adaptive = false) {
  const limit = adaptive && frame === "5m" ? 100 : GOLD_INTRADAY_MAX_RISK_PIPS[frame];
  if (!limit) return null;
  return !Number.isFinite(riskWithCosts) || riskWithCosts <= 0 || riskWithCosts > limit * .1 + 1e-8
    ? `Gold ${frame}: risiko SL terencana termasuk biaya melebihi batas ${limit} pip atau tidak valid.` : null;
}
/** A late continuation near the directional edge of an extended move is
 * not a pullback into value. Mirror both sides and inspect only closed bars
 * through the decision index, never future outcomes. A deeper limit back in
 * the range can still qualify through the normal structural and RR gates.
 */
export function goldLateEntryIssue({frame,bars,index,side,entry,atr}) {
  if (!GOLD_INTRADAY_MAX_RISK_PIPS[frame] || index < 11 || !(atr > 0) || !Number.isFinite(entry) || ![1,-1].includes(side)) return null;
  const recent = bars.slice(index-11,index+1);
  if(recent.length!==12 || recent.some((b,i)=>b.closed!==true || (i && b.time!==recent[i-1].end))) return null;
  const high=Math.max(...recent.map(b=>b.high)), low=Math.min(...recent.map(b=>b.low));
  const width=high-low;
  const edge=side===1?high:-low;
  const close=recent.at(-1).close;
  if(width>=atr*3.5 && side*(close-recent[0].close)>=atr*1.2 &&
     edge-side*close<=width*.25 && edge-side*entry<=width*.40) {
    return 'Gold: entry terlalu dekat ujung impuls; tunggu pullback ke area struktur, bukan mengejar harga.';
  }
  return null;
}
