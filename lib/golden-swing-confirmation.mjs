/** Causal verification before publication only. A fully observed coarse candle
 * can prove neither limit nor target was touched; never use it to infer fills. */
export function verifyUntouchedSwingPath({frames,periods,sourceFrame,from,to,side,entry,tp}){
  if(!Number.isFinite(from)||!Number.isFinite(to)||to<from)return {ok:false,reason:'Batas waktu verifikasi swing tidak valid.'};
  const used=new Set();let cursor=from;
  const eligible=Object.keys(periods).filter(tf=>periods[tf]<=periods[sourceFrame]&&frames[tf]?.available!==false&&Array.isArray(frames[tf]?.bars)).sort((a,b)=>periods[b]-periods[a]);
  const indices=eligible.map(tf=>[tf,new Map(frames[tf].bars.map(b=>[b.time,b]))]);
  // If any fully covered observation contradicts the coarse path, fail closed.
  for(const tf of eligible)for(const b of frames[tf].bars){
    if(b.closed!==true||b.time<from||b.end>to)continue;
    if(side===1?b.low<=entry||b.high>=tp:b.high>=entry||b.low<=tp)return {ok:false,reason:'Setup lama sudah menyentuh entry atau TP sebelum publikasi.'};
  }
  while(cursor<to){
    let found=null,frame=null;
    for(const [tf,map] of indices){const b=map.get(cursor);if(b?.closed===true&&b.end>cursor&&b.end<=to){found=b;frame=tf;break;}}
    if(!found)return {ok:false,reason:'Riwayat sebelum publikasi swing tidak lengkap; tidak diasumsikan aman.'};
    if(side===1?found.low<=entry||found.high>=tp:found.high>=entry||found.low<=tp)return {ok:false,reason:'Setup lama sudah menyentuh entry atau TP sebelum publikasi.'};
    used.add(frame);cursor=found.end;
  }
  return {ok:true,frames:[...used]};
}
/** A swing structure may precede a news release, but the execution trigger
 * must have a fresh, independently confirmed directional M5 close after it. */
export function freshSwingNewsClose(bars,values,cutoff,side,asOf){
  const b=bars.at(-1),p=bars.at(-2),f=values.at(-1),atr=values.at(-2)?.atr;
  if(!b||!p||!f||!(atr>0)||b.closed!==true||p.closed!==true||p.end!==b.time||p.time<cutoff||b.end>asOf||asOf-b.end>300)return null;
  return f.structureSide===side&&side*(b.close-p.close)>=atr*.20&&side*(b.close-b.open)>=atr*.25?b.end:null;
}
