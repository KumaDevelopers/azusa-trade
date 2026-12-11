// Local M5 pivot continuation, all evidence available at decision close.
export const GOLD_M5_MICRO='gold-m5-micro-retest';
const low=(b,d)=>d===1?b.low:-b.high;
const high=(b,d)=>d===1?b.high:-b.low;
export function goldM5MicroSetups(bars,values,index){
  const b=bars[index],p=bars[index-1],f=values[index],atr=values[index-1]?.atr;
  if(index<54||!b||!(atr>0))return [];
  const window=bars.slice(index-10,index+1);
  if(window.some((c,i)=>c.closed!==true||(i&&c.time!==window[i-1].end)))return [];
  const r=b.high-b.low;
  if(r<atr*.25||r>atr*2.3||window.slice(-3).some((c,i)=>c.high-c.low>values[index-3+i]?.atr*2.8))return [];
  const out=[];
  for(const d of [1,-1]){
    const c=d*b.close,body=d*(b.close-b.open);
    if(body<atr*.18||(c-low(b,d))/r<.65||c-d*p.close<atr*.08||c<d*f.fast-atr*.10||d*(f.fast-values[index-4].fast)<atr*.05||f.trend===-d)continue;
    // A two-candle correction followed by a strong reclaim can test
    // the previous low/high on the confirmation candle itself.
    const legBars=bars.slice(index-9,index-2), leg=d*(legBars.at(-1).close-legBars[0].close);
    const correction=d*(bars[index-3].close-p.close);
    const floor=Math.min(low(b,d),low(p,d)), priorRoof=Math.max(...bars.slice(index-4,index-1).map(x=>high(x,d)));
    if(leg>=atr*1.6&&correction>=atr*.50&&low(b,d)<=low(p,d)+atr*.12&&body>=atr*.35&&
       c>=d*p.close+atr*.30&&c-floor>=atr*.65&&c-floor<=atr*1.7&&c<priorRoof+atr*.35){
      const entry=Math.min(c-atr*.18,floor+atr*.55);
      if(c-entry<=atr*1.6&&entry-floor>=atr*.12){
        out.push({method:GOLD_M5_MICRO,direction:d,entry:d*entry,structure:d*floor,anchor:p.time,patternQuality:11,priceAction:{microPullback:true,confirmationClosedAt:b.end,pivot:d*floor},
          reasons:['Gold M5: impuls searah diikuti koreksi dua candle','Low/high koreksi diuji ulang dan ditutup kembali searah','SL di luar dua candle retest; limit pada struktur']});
        continue;
      }
    }
    for(let j=index-1;j>=index-3;j--){
      const pivot=bars[j],floor=low(pivot,d);
      if(floor>=low(bars[j-1],d)||floor>=low(bars[j+1],d)||d*(bars[j-2].close-pivot.close)<atr*.18)continue;
      if(bars.slice(j+1,index+1).some(x=>low(x,d)<floor))continue;
      const leg=d*(bars[j-2].close-bars[index-10].close);
      if(leg<atr*.40||c<Math.max(...bars.slice(j,index).map(x=>d*x.close))+atr*.10)continue;
      if(c-floor<atr*.55||c-floor>atr*2.2||c>=high(b,d)-atr*.02&&r>atr*1.6)continue;
      const entry=Math.min(c-atr*.16,floor+atr*.55);
      if(c-entry>atr*1.6||entry-floor<atr*.12)continue;
      out.push({method:GOLD_M5_MICRO,direction:d,entry:d*entry,structure:d*floor,anchor:pivot.time,patternQuality:10,
        reasons:['Gold M5: pivot pullback terkonfirmasi setelah leg searah','Close kembali searah dan EMA20 tidak berlawanan','Limit pada area pivot; risiko SL intraday tetap dibatasi']});
      break;
    }
  }
  return out;
}
export function goldM5MicroHTF({checked,side,own}){
  const [primary,secondary]=checked;
  return !!primary&&!!secondary&&checked.every(x=>x.status==='confirmed'&&x.structureSide!==-side&&x.heldStructureSide!==-side)&&primary.trend!==-side&&
    (primary.trend===side||primary.structureSide===side||primary.heldStructureSide===side)&&
    !(secondary.trend===-side&&secondary.efficiency>=.30)&&own.trend!==-side;
}

/** A genuinely confirmed retest is distinct from buying/selling the first
 * extension. Only the current closed confirmation may use this exception.
 * Limit must lie near the tested pivot, not near the current impulse tip. */
export function microPullbackEntryAllowed({bars,index,side,entry,atr,priceAction}){
 const b=bars[index],p=bars[index-1],q=bars[index-3];
 if(!priceAction?.microPullback||!b||!p||!q||priceAction.confirmationClosedAt!==b.end||!(atr>0))return false;
 const floor=Math.min(low(b,side),low(p,side)),distance=side*entry-floor;
 return bars.slice(index-3,index+1).every((c,i,a)=>c.closed===true&&(!i||c.time===a[i-1].end))&&
  side*(q.close-p.close)>=atr*.5&&low(b,side)<=low(p,side)+atr*.12&&
  side*(b.close-b.open)>=atr*.35&&side*(b.close-entry)>=atr*.50&&
  distance>=atr*.10&&distance<=atr*.60;
}

/** Retain only a recently confirmed structural break in a neutral HTF;
 * it must survive every intervening closed candle and any feed gap. */
export function heldMicroStructure(bars,values,index){
 if(index<2||values[index]?.trend!==0)return 0;
 for(let j=index;j>=Math.max(2,index-2);j--){
  const side=values[j]?.structureSide;
  if(side!==1&&side!==-1)continue;
  const level=Math.max(...bars.slice(j-2,j).map(c=>high(c,side)));
  const sequence=bars.slice(j-2,index+1);
  if(sequence.some((c,k)=>c.closed!==true||(k&&c.time!==sequence[k-1].end)))return 0;
  const since=bars.slice(j,index+1);
  return since.every((c,k)=>c.closed===true&&side*c.close>level&&(!k||c.time===since[k-1].end))?side:0;
 }
 return 0;
}
