// Directional structure uses closed, contiguous candles only, never an
// unconditional direction reversal or the result of a future trade.
const contiguous = bars => bars.every((b,i)=>b.closed === true && (!i || b.time === bars[i-1].end));
const hi = (b,s) => s === 1 ? b.high : -b.low;
const lo = (b,s) => s === 1 ? b.low : -b.high;
export const GOLD_RECOVERY_RETEST = 'gold-recovery-retest-v443';
export function goldDirectionPressure(bars, values, index) {
  const tail=bars.slice(Math.max(0,index-7),index+1), atr=values[index-1]?.atr;
  if (tail.length !== 8 || !contiguous(tail) || !(atr>0)) return 0;
  const last=tail.at(-1), prev=tail.slice(0,-3);
  for (const s of [1,-1]) {
    const edge=Math.max(...prev.map(b=>hi(b,s)));
    const breakSeen=tail.slice(-3).some(b=>s*b.close>edge+.05*atr);
    const pressure=s*(last.close-tail[1].close)/atr;
    const short=s*(last.close-tail[4].close)/atr;
    if (breakSeen && pressure>=1.1 && short>=.35 && s*last.close>=edge-.18*atr) return s;
  }
  return 0;
}
export function goldDirectionIssue({bars,values,index,side}) {
  return goldDirectionPressure(bars,values,index)===-side
    ? 'Gold: close dan momentum struktur lokal sedang kuat ke arah lawan; tunggu reclaim/retest.' : null;
}
// Fresh breakout + first retest, symmetrical bullish/bearish; permits a
// developing local trend while lagging HTF averages catch up. Existing risk,
// fee, RR, structural stop, opposing pivot and macro gates still apply.
export function goldRecoverySetups(frame,bars,values,index) {
  if (!['5m','15m'].includes(frame) || index<54) return [];
  const atr=values[index-1]?.atr, recent=bars.slice(index-11,index+1), bar=bars[index];
  if (!(atr>0) || !contiguous(recent) || bar.high-bar.low>2.5*atr) return [];
  const result=[];
  for (const side of [1,-1]) {
    // Trend pause: a directional leg has already closed; the next 2-4
    // candles form a shallow higher-low/lower-high base before reclaim.
    const base=bars.slice(index-3,index), leg=bars.slice(index-10,index-3);
    const legMove=side*(leg.at(-1).close-leg[0].close), baseFloor=Math.min(...base.map(b=>lo(b,side)),lo(bar,side));
    const legRoof=Math.max(...leg.map(b=>hi(b,side))), legFloor=Math.min(...leg.map(b=>lo(b,side)));
    const baseRoof=Math.max(...base.map(b=>hi(b,side))), baseClose=Math.max(...base.map(b=>side*b.close));
    const close=side*bar.close;
    if(legMove>=1.10*atr && baseFloor>legFloor+.40*atr && legRoof-baseFloor>=.25*atr && legRoof-baseFloor<=1.6*atr &&
       baseRoof-baseFloor<=1.65*atr && close>=baseClose+.10*atr && close>=baseRoof-.08*atr &&
       close-baseFloor>=.30*atr && close-baseFloor<=1.5*atr && side*(bar.close-bar.open)>=.16*atr &&
       base.some((b,i)=>i>0 && side*(b.close-base[i-1].close)<0)) {
      const level=Math.max(baseFloor+.17*atr,Math.min(baseClose,close-.23*atr));
      const entry=Math.min(close-.16*atr,level+.05*atr);
      result.push({method:GOLD_RECOVERY_RETEST,direction:side,entry:side*entry,structure:side*baseFloor,anchor:base[0].time,patternQuality:14,
        priceAction:{level:side*level,pivot:side*baseFloor,bos:side*baseClose,breakClosedAt:bar.end,confirmationClosedAt:bar.end,firstRetest:true},
        reasons:['Kelanjutan leg lokal: base koreksi pendek dan reclaim dengan close','Limit di base teruji dengan SL di luar ekstrem']});
      continue;
    }
    for(let j=index-1;j>=index-4;j--) {
      const prev=bars.slice(j-5,j), level=Math.max(...prev.map(b=>hi(b,side))), impulse=bars[j];
      if(side*impulse.close<level+.12*atr || side*(impulse.close-impulse.open)<.28*atr) continue;
      const retest=bars.slice(j+1,index+1), pivot=Math.min(...retest.map(b=>lo(b,side))), close=side*bar.close;
      if(pivot<level-.40*atr || pivot>level+.40*atr || retest.slice(0,-1).some(b=>side*b.close<level-.12*atr))continue;
      if(close<level+.18*atr || close>level+1.05*atr || side*(bar.close-bar.open)<.10*atr || side*(bar.close-bars[index-1].close)<.03*atr)continue;
      if(close-lo(bar,side)<.58*(bar.high-bar.low))continue;
      const entry=Math.min(close-.18*atr,Math.max(level+.13*atr,pivot+.14*atr));
      result.push({method:GOLD_RECOVERY_RETEST,direction:side,entry:side*entry,structure:side*Math.min(pivot,level-.08*atr),anchor:impulse.time,patternQuality:14,
        priceAction:{level:side*level,pivot:side*pivot,bos:side*level,breakClosedAt:impulse.end,confirmationClosedAt:bar.end,firstRetest:true},
        reasons:['Break struktur lokal dengan close, lalu retest dan follow-through searah','Limit dekat level yang teruji, bukan mengejar impuls']});
      break;
    }
  }
  return result;
}
