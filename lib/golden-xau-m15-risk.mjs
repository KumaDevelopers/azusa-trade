/** Final virtual MARKET levels for newly issued XAUUSD M15 reverse triggers.
 * The source limit is only a trigger; do not change its discovery/qualification.
 * Price distance convention: 1 Gold pip = 0.10 USD. Gross distances below
 * exclude fees; realized loss can be larger after fees, gaps or slippage.
 */
export const GOLD_M15_REVERSE_DISTANCE = Object.freeze({minStop:10,maxStop:13,minTarget:12,maxTarget:20});
export function goldM15ReverseDistances(signal, entry, direction, bar, tick) {
  const {minStop,maxStop,minTarget,maxTarget}=GOLD_M15_REVERSE_DISTANCE;
  const clampTicks=(distance,min,max)=>Math.min(Math.floor(max/tick+1e-8),Math.max(Math.ceil(min/tick-1e-8),Math.ceil(distance/tick-1e-8)))*tick;
  const atr=Number.isFinite(signal.atr)&&signal.atr>0?signal.atr:0;
  const wick=direction===1?entry-bar.low:bar.high-entry;
  const stop=clampTicks(Math.max(minStop,Math.abs(signal.entry-signal.sl),atr*1.1,wick+Math.max(tick,atr*.1)),minStop,maxStop);
  const {spread=0,commission=0,slippage=0}=signal.costs??{};
  const fees=spread+commission;
  const target=clampTicks(Math.max(minTarget,Math.abs(signal.tp-signal.entry),stop*1.45,(stop+fees+slippage)*1.15+fees),minTarget,maxTarget);
  return {stopDistance:stop,targetDistance:target};
}
