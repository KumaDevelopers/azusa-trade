/** Additional causal Gold setups. All seven source horizons, including W1.
 * One method = one confirmed structural location. No quota, no future OHLC. */
export const GOLD_FLEX_CONT = 'gold-flex-pullback-v461';
export const GOLD_FLEX_RANGE = 'gold-flex-range-retest-v461';
export const goldFlexMethod = m => m === GOLD_FLEX_CONT || m === GOLD_FLEX_RANGE;
const lo=(b,d)=>d===1?b.low:-b.high;
const hi=(b,d)=>d===1?b.high:-b.low;
const min=(bars,d)=>Math.min(...bars.map(b=>lo(b,d)));
const max=(bars,d)=>Math.max(...bars.map(b=>hi(b,d)));
const contiguous=(bars,frame)=>bars.every((b,i)=>{
 if(b.closed!==true)return false;
 if(!i||b.time===bars[i-1].end)return true;
 // On the daily/swing source a scheduled weekend closure is not a missing
 // trading day. Do not bridge unknown intraday gaps or weekday gaps.
 if(!['4h','1d','1w'].includes(frame))return false;
 const start=bars[i-1].end, gap=b.time-start, day=new Date(start*1000).getUTCDay();
 return gap>0&&gap<=2*86400&&[5,6,0].includes(day)&&new Date(b.time*1000).getUTCDay()<=1;
});
export function goldFlexSetups(frame,bars,values,index){
 if(index<54)return [];
 const b=bars[index],p=bars[index-1],q=bars[index-2],f=values[index],a=values[index-1]?.atr;
 if(!(a>0)||!contiguous(bars.slice(index-4,index+1),frame)||b.high-b.low<.23*a||b.high-b.low>2.1*a)return [];
 if(bars.slice(index-3,index).some((c,i)=>c.high-c.low>2.8*values[index-4+i]?.atr))return [];
 const out=[];
 for(const d of [1,-1]){
  const c=d*b.close, pc=d*p.close, body=d*(b.close-b.open), position=(c-lo(b,d))/(b.high-b.low);
  if(body<.12*a||position<.60||c-pc<.06*a)continue;
  const prior=bars.slice(index-10,index-2), recent=bars.slice(index-3,index+1);
  const leg=d*(prior.at(-1).close-prior[0].close), floor=min(recent,d), roof=max(prior,d);
  const retrace=recent.slice(1,-1).some((x,i)=>d*(x.close-recent[i].close)<-.12*a);
  const rebound=c-d*q.close;
  // Trend route accepts a verified short pause/reclaim even without a huge
  // displacement candle or an EMA20/50 crossover at the exact decision.
  if(contiguous(bars.slice(index-10,index+1),frame)&&leg>=.45*a&&retrace&&c-floor>=.38*a&&c-floor<=1.95*a&&
     f.trend!==-d&&d*(f.fast-values[index-3].fast)>=-.02*a&&c>=d*f.fast-.25*a&&
     (rebound>=.18*a||c>=d*p.open+.10*a)&&c<=roof+.55*a&&
     d*(b.close-bars[index-4].close)>=-.60*a){
   const entry=Math.min(c-.16*a,floor+.55*a);
   if(entry-floor>=.14*a)out.push({method:GOLD_FLEX_CONT,direction:d,entry:d*entry,structure:d*floor,anchor:p.time,patternQuality:11,
    priceAction:{pivot:d*floor,confirmationClosedAt:b.end},reasons:['Gold: impuls lokal dan pullback terukur','Close reclaim setelah koreksi; SL di luar pivot teramati']});
  }
  // Tested S/R: two separate tests of the same zone and a fresh bounce.
  const hist=bars.slice(index-17,index), edge=min(hist,d), ceiling=max(hist,d),width=ceiling-edge;
  if(!contiguous(hist,frame)||width<2.2*a||width>9*a||f.efficiency>.42||c-edge>.48*width||c-edge<.3*a)continue;
  const tests=[];
  for(let j=1;j<hist.length-1;j++){
   const x=hist[j];if(lo(x,d)<=edge+.38*a&&lo(x,d)<=lo(hist[j-1],d)&&lo(x,d)<=lo(hist[j+1],d)&&d*hist[j+1].close>=lo(x,d)+.20*a)tests.push(j);
  }
  const pivot=tests.at(-1);
  if(pivot===undefined||pivot<hist.length-5||!tests.some(j=>pivot-j>=3)||min([p,b],d)<edge-.20*a||min([p,b],d)>edge+.65*a||c<pc+.12*a)continue;
  const anchor=Math.min(edge,min([p,b],d));
  const entry=Math.min(c-.16*a,Math.max(anchor+.24*a,edge+.20*a));
  if(entry-anchor>=.12*a&&c-entry<=1.5*a)out.push({method:GOLD_FLEX_RANGE,direction:d,entry:d*entry,structure:d*anchor,rangeRoof:d*ceiling,anchor:hist[pivot].time,patternQuality:12,
   priceAction:{pivot:d*anchor,confirmationClosedAt:b.end},reasons:['Gold: dua tes S/R terpisah dan close pantulan','Target dibatasi struktur range lawan']});
 }
 return out;
}
/** Allow a neutral or mildly lagging secondary HTF, never missing data or
 * a strong/new opposing structure. Primary trend support can be structural. */
export function goldFlexHTF(checked,side,own,method){
 if(!checked.length)return own.trend===side||own.structureSide===side||(method===GOLD_FLEX_RANGE&&own.trend===0&&own.efficiency<=.42);
 if(checked.some(h=>h.status!=='confirmed'))return false;
 const primary=checked[0];
 if(primary.structureSide===-side||checked.some(h=>h.trend===-side&&h.efficiency>=.32||h.structureSide===-side&&h.efficiency>=.25))return false;
 if(method===GOLD_FLEX_RANGE)return own.efficiency<=.42&&primary.trend!==-side;
 return own.trend!==-side&&primary.trend!==-side&&(primary.trend===side||primary.structureSide===side||own.trend===side||own.structureSide===side);
}
