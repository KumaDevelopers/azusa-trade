/** Selection heuristic, not a win probability. Only pre-publication geometry.
 * Avoid preferring a method by its historical name; prioritize plausible
 * retracement distance and remaining room to the structural target, keeping
 * every existing quality, cost, risk and news gate intact. */
export function goldOpportunityRank(signal,close) {
  const side=signal.side==='buy'?1:-1;
  const atr=signal.atr,entryDistance=side*(close-signal.entry),targetDistance=side*(signal.tp-close);
  if(![close,atr,entryDistance,targetDistance,signal.score,signal.netRR].every(Number.isFinite)||atr<=0||entryDistance<=0||targetDistance<=0)return -Infinity;
  const reachable=targetDistance/(targetDistance+entryDistance);
  const geometry=12*reachable-3*Math.min(2,entryDistance/atr);
  return signal.score+(signal.dollarPreferenceAligned?2:0)+geometry+2*Math.min(signal.netRR,2);
}
export function compareGoldOpportunities(a,b,close){
  const diff=goldOpportunityRank(b.signal,close)-goldOpportunityRank(a.signal,close);
  return Number.isNaN(diff)?0:diff;
}
