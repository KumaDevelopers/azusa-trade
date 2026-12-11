/** Causal regime routes: confirmed breakout/retest or failed break + reclaim.
 * Closed bars only; a signal is still a future limit, never a market entry. */
export const REGIME_PULLBACK='regime-pullback-v428';
export const REGIME_RECLAIM='regime-reclaim-v428';
export const regimeMethod=m=>m===REGIME_PULLBACK||m===REGIME_RECLAIM;
const lo=(bars,d)=>Math.min(...bars.map(b=>d===1?b.low:-b.high));
const hi=(bars,d)=>Math.max(...bars.map(b=>d===1?b.high:-b.low));
const contiguous=bars=>bars.every((b,i)=>!i||b.time===bars[i-1].end);
export function regimeSetups(profile,frame,bars,values,index){
 if(index<54||!['5m','15m','30m','1h'].includes(frame)||!['crypto','forex','gold','other'].includes(profile))return [];
 const b=bars[index],p=bars[index-1],f=values[index],atr=values[index-1]?.atr;
 if(!(atr>0)||!b.closed||!contiguous(bars.slice(index-5,index+1)))return [];
 const range=b.high-b.low;if(range<atr*.25||range>atr*2.25)return [];
 const crypto=profile==='crypto',vol=f.averageVolume&&Number.isFinite(b.volume)?b.volume/f.averageVolume:0;
 if(crypto&&vol<.8)return [];
 const out=[];
 for(const d of [1,-1]){
  const c=d*b.close,body=d*(b.close-b.open),edge=lo([b],d),rejection=(c-edge)/range;
  if(body<atr*.12||rejection<.65||c<d*p.close+atr*.04)continue;
  // A continuation needs an impulse followed by a real retracement, not a chase.
  const pull=bars.slice(index-4,index+1),anchor=lo(pull,d),prior=bars.slice(index-14,index-4);
  const leg=d*(bars[index-5].close-bars[index-14].close);
  const pullback=pull.slice(0,-1).some((x,j)=>j>0&&d*(x.close-pull[j-1].close)<-atr*.10);
  const slope=d*(f.fast-values[index-4].fast),space=c-anchor;
  if(f.trend===d&&slope>atr*.08&&leg>atr*.55&&pullback&&space>=atr*.65&&space<atr*3.4&&
     c>=hi(pull.slice(-3,-1),d)-atr*.08&&c>d*f.fast&&c-d*f.fast<=atr*2.0&&anchor>=lo(prior,d)-atr*.15){
   out.push({method:REGIME_PULLBACK,direction:d,entry:d*Math.max(anchor+atr*.28,c-atr*.65),structure:d*anchor,anchor:p.time,patternQuality:12,reasons:['Regime continuation: impulse, retracement and closed reclaim','Limit into retest; stop outside actual pullback']});
  }
  // A range reversal requires a failed break of an established edge, then a
  // close back inside; no fading a strong directional trend.
  const history=bars.slice(index-24,index-2),floor=lo(history,d),roof=hi(history,d),width=roof-floor;
  const recent=bars.slice(index-2,index+1),sweep=lo(recent,d);
  const tests=history.filter((x,j)=>j>0&&j<history.length-1&&lo([x],d)<=floor+atr*.45&&lo([x],d)<=lo([history[j-1]],d)&&lo([x],d)<lo([history[j+1]],d));
  if(frame!=="1h"&&width>=atr*3&&width<=atr*12&&f.efficiency<=.34&&tests.length>=1&&sweep<=floor+atr*.25&&sweep>=floor-atr*.75&&lo([b],d)>=sweep-atr*.03&&
     c>=floor+atr*.4&&c<=floor+width*.50&&c-sweep<=atr*2.6&&c>=d*p.close+atr*.08&&
     !(f.trend===-d&&f.efficiency>.25)){
   out.push({method:REGIME_RECLAIM,direction:d,entry:d*Math.min(c-atr*.22,Math.max(floor+atr*.18,sweep+atr*.55)),structure:d*sweep,rangeRoof:d*roof,anchor:recent[0].time,patternQuality:13,reasons:['Regime reversal: failed break of observed range edge','Closed reclaim confirms rejection; target capped by range wall']});
  }
 }
 return out;
}
/** Compare setups using evidence available at publication, never future outcome. */
export function regimeQualityIssue({bars,values,index,side,rangeRoute,htf,profile}){
 const a=values[index-1]?.atr,b=bars[index],f=values[index];if(!(a>0)||!b||index<4)return null;
 if(!contiguous(bars.slice(index-3,index+1)))return null;
 const pressure=side*(b.close-bars[index-3].close)/a,body=side*(b.close-b.open)/a;
 const conflicting=htf.some(h=>h.status==='confirmed'&&h.structureSide===-side&&h.efficiency>=.25);
 if(rangeRoute&&pressure<-1.4&&body<.40)return 'Regime: reversal belum reclaim dari tekanan arah lawan.';
 if(!rangeRoute&&conflicting&&f.structureSide!==side)return 'Regime: struktur HTF lawan belum dikonfirmasi ulang.';
 if(!rangeRoute&&pressure<-1.1&&body<.25)return 'Regime: continuation belum pulih dari impuls lawan.';
 return null;
}
