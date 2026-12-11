/** Confirmed local failed auction. A wick alone never creates an entry. */
export const GOLD_M5_COMPACT='gold-m5-compact-retest';
const lo=(b,s)=>s===1?b.low:-b.high;
const hi=(b,s)=>s===1?b.high:-b.low;
export function goldM5CompactSetups(bars,values,index){
 const b=bars[index],p=bars[index-1],f=values[index],atr=values[index-1]?.atr;
 if(index<54||!b||!f||!(atr>0))return [];
 const recent=bars.slice(index-12,index+1);
 if(recent.some((c,i)=>c.closed!==true||(i&&c.time!==recent[i-1].end)))return [];
 if(recent.slice(-2).some((c,j)=>c.high-c.low>values[index-2+j]?.atr*2.8))return [];
 const out=[];
 for(const s of [1,-1]){
  const close=s*b.close,r=b.high-b.low,body=s*(b.close-b.open);
  if(r<atr*.20||r>atr*2.3||body<atr*.12||close-lo(b,s)<r*.60||s*(b.close-p.close)<atr*.06)continue;
  for(const n of [6,10]){
   const hist=bars.slice(index-n-1,index-1),floor=Math.min(...hist.map(x=>lo(x,s))),roof=Math.max(...hist.map(x=>hi(x,s)));
   // Separate confirmation following a failed attempt at the boundary. Also
   // allow rejection of the previously tested boundary without new penetration.
   const prange=p.high-p.low,plow=lo(p,s),pc=s*p.close;
   if(roof-floor<atr*1.7||roof-floor>atr*8||plow>floor+atr*.18||plow<floor-atr*.8||pc<floor+atr*.10||pc-plow<prange*.45||pc-plow<atr*.20)continue;
   if(lo(b,s)<plow-atr*.05||close<pc+atr*.08||close<floor+atr*.35||close>floor+(roof-floor)*.60||f.efficiency>.50)continue;
   const structure=Math.min(plow,floor,lo(b,s));
   const entry=Math.min(close-atr*.18,Math.max(floor+atr*.10,structure+atr*.70));
   if(entry-structure<atr*.10||close-entry>atr*1.20||close-structure>atr*1.95)continue;
   out.push({method:GOLD_M5_COMPACT,direction:s,entry:s*entry,structure:s*structure,anchor:p.time,patternQuality:11,rangeRoof:s*roof,priceAction:{compactRetest:true,confirmationClosedAt:b.end,pivot:s*structure},reasons:['Gold M5: upaya penembusan batas range gagal','Candle berikutnya bertahan di luar ekstrem dan mengonfirmasi reclaim','Limit kembali ke batas teruji; SL di luar wick dan pivot']});break;
  }
 }
 return out;
}
export function goldM5CompactHTF({checked,side,own}){
 const [p,h]=checked;
 return !!p&&!!h&&checked.every(x=>x.status==='confirmed'&&x.structureSide!==-side&&x.heldStructureSide!==-side)&&
  !(p.trend===-side&&p.efficiency>=.32)&&!(h.trend===-side&&h.efficiency>=.35)&&
  !(p.trend===-side&&h.trend===-side);
}
