/** XAU-only two-stage structure route. Closed candles, mirrored price axes,
 * no future bars, no direction flipping. The entry is placed in the actual
 * retested base; stop is beyond that base and target before opposing structure. */
export const GOLD_M5_STRUCTURE='gold-m5-structure-v430';
export const GOLD_M5_EDGE='gold-m5-edge-v430';
export const goldM5StructureMethod=m=>m===GOLD_M5_STRUCTURE||m===GOLD_M5_EDGE;
const lo=(b,s)=>s===1?b.low:-b.high;
const hi=(b,s)=>s===1?b.high:-b.low;
const close=(b,s)=>s*b.close;
export function goldM5StructureSetups(bars,values,i){
 const b=bars[i],p=bars[i-1],a=values[i-1]?.atr,f=values[i];
 if(i<54||!b||!f||!(a>0))return [];
 const recent=bars.slice(i-12,i+1);
 if(recent.some((c,k)=>!c.closed||(k&&c.time!==recent[k-1].end)))return [];
 if(recent.slice(-3).some(c=>c.high-c.low>2.6*a))return [];
 const out=[];
 for(const s of [1,-1]){
  const c=close(b,s),pc=close(p,s),body=s*(b.close-b.open),r=b.high-b.low;
  if(r<.22*a||body<.10*a||c-lo(b,s)<.60*r||c<pc+.04*a)continue;
  // Local pullback after a confirmed directional leg. Retest must be held,
  // and confirmation must reclaim a closed micro level rather than a wick.
  const base=bars.slice(i-3,i),leg=bars.slice(i-12,i-3);
  const floor=Math.min(...base.map(x=>lo(x,s)),lo(b,s));
  const baseRoof=Math.max(...base.map(x=>close(x,s)));
  const legMove=close(leg.at(-1),s)-close(leg[0],s);
  const correction=Math.max(...leg.slice(-4).map(x=>hi(x,s)))-floor;
  if(f.trend!==-s&&s*(f.fast-values[i-5].fast)>.06*a&&legMove>.65*a&&correction>.55*a&&
     c>=baseRoof+.03*a&&lo(b,s)>=Math.min(...base.map(x=>lo(x,s)))-.10*a&&c-floor>=.45*a&&c-floor<=1.85*a){
   const entry=Math.min(c-.12*a,floor+1.1*a,Math.max(floor+.50*a,pc,s*b.open));
   if(entry-floor>=.18*a)out.push({method:GOLD_M5_STRUCTURE,direction:s,entry:s*entry,structure:s*floor,anchor:base.find(x=>lo(x,s)===Math.min(...base.map(z=>lo(z,s)))).time,patternQuality:12,
     priceAction:{pivot:s*floor,confirmationClosedAt:b.end},reasons:['Gold M5: impuls lokal, koreksi tiga candle dan close reclaim','Limit di dalam base retest terkonfirmasi; stop di luar ekstrem base']});
  }
  // A separate breakout/retest. The earlier close must break a range;
  // this candle tests the broken level and holds above it.
  for(let j=i-1;j>=i-3;j--){
   const prior=bars.slice(j-8,j),level=Math.max(...prior.map(x=>hi(x,s))),breakout=bars[j];
   if(close(breakout,s)<level+.10*a||s*(breakout.close-breakout.open)<.35*a)continue;
   if(bars.slice(j+1,i+1).some(x=>close(x,s)<level-.06*a))continue;
   const retest=bars.slice(j+1,i+1),pivot=Math.min(...retest.map(x=>lo(x,s)));
   if(pivot>level+.25*a||pivot<level-.40*a||c<level+.22*a||c-pivot>1.55*a||f.trend===-s)continue;
   const entry=Math.min(c-.13*a,Math.max(level+.06*a,Math.min(pc,pivot+.95*a)));
   if(entry-pivot>=.15*a)out.push({method:GOLD_M5_STRUCTURE,direction:s,entry:s*entry,structure:s*pivot,anchor:breakout.time,patternQuality:12,priceAction:{bos:s*level,pivot:s*pivot,confirmationClosedAt:b.end},reasons:['Gold M5: breakout tertutup dan retest pada candle terpisah','Limit pada level break yang sudah diuji; stop di luar retest']});break;
  }
  // Failed auction at a range boundary, then a separate close away from it.
  const hist=bars.slice(i-12,i-1),edge=Math.min(...hist.map(x=>lo(x,s))),roof=Math.max(...hist.map(x=>hi(x,s))),width=roof-edge;
  const extreme=Math.min(lo(p,s),lo(b,s),edge);
  if(f.efficiency<=.46&&width>=2.0*a&&width<=9*a&&lo(p,s)<=edge+.16*a&&lo(p,s)>=edge-.75*a&&
    pc-lo(p,s)>=.20*a&&lo(b,s)>=lo(p,s)-.04*a&&c>=edge+.30*a&&c>=pc+.10*a&&c<=edge+.48*width&&c-extreme<=1.8*a){
   const entry=Math.min(c-.18*a,Math.max(edge+.08*a,extreme+.50*a));
   if(entry-extreme>=.18*a)out.push({method:GOLD_M5_EDGE,direction:s,entry:s*entry,structure:s*extreme,anchor:p.time,rangeRoof:s*roof,patternQuality:12,priceAction:{pivot:s*extreme,confirmationClosedAt:b.end},reasons:['Gold M5: retest batas range dan rejection dua candle','Target dibatasi ujung range; limit kembali ke struktur']});
  }
 }
 return out;
}
export function goldM5StructureHTF({checked,side,own,method}){
 const [p,h]=checked;
 if(!p||!h||checked.some(x=>x.status!=='confirmed'||x.structureSide===-side))return false;
 if(p.trend===-side||h.trend===-side&&h.efficiency>=.30)return false;
 return method===GOLD_M5_EDGE ? own.efficiency<=.46 : own.trend!==-side&&(p.trend===side||own.trend===side||p.structureSide===side);
}
/** Re-entry protection uses only already resolved losses. No retroactive edits. */
export function goldReentryIssue(signals,signal,sourceFeature,period){
 if(signal.market!=='XAUUSD'||!['5m','15m','30m','1h'].includes(signal.timeframe))return null;
 const since=signal.createdAt-3*period;
 const recent=signals.filter(s=>s.side===signal.side&&(s.status==='sl'||s.status==='cut'&&s.r<0)&&Number.isFinite(s.resolvedAt)&&s.resolvedAt>=since&&s.resolvedAt<=signal.createdAt).sort((a,b)=>b.resolvedAt-a.resolvedAt);
 if(!recent.length)return null;
 const last=recent[0];
 // Do not immediately recycle a setup that was already present when the previous limit failed.
 const fresh=signal.confirmationClosedAt??signal.triggerClosedAt??signal.sourceClosedAt;
 if(fresh<=last.resolvedAt)return 'Gold: tunggu struktur baru setelah posisi rugi; setup lama tidak dipakai ulang.';
 if(recent.length>=2&&sourceFeature.structureSide!==(signal.side==='buy'?1:-1))return 'Gold: dua posisi rugi searah dalam tiga candle sumber; tunggu close break struktur baru.';
 return null;
}
