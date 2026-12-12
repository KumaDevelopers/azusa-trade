import { goldFlexMethod, GOLD_FLEX_RANGE } from "./golden-gold-flex.mjs";
/** Independent closed-bar entry routes. They add candidates, not a quota. */
export const FX_MICRO='forex-micro-retest';
export const CRYPTO_AUCTION='crypto-auction-retest';
export const GOLD_SWING='gold-swing-structure';
export const CRYPTO_LEG='crypto-volume-leg-retest';
export const FX_BOX='forex-range-retest';
export const GOLD_BOX='gold-swing-rotation';
export const CRYPTO_SWING_TRIGGER='crypto-swing-trigger';
export const GOLD_SWING_TRIGGER='gold-swing-trigger';
export const frequencyRoute=m=>goldFlexMethod(m)||[FX_MICRO,CRYPTO_AUCTION,GOLD_SWING,FX_BOX,GOLD_BOX,CRYPTO_LEG,GOLD_SWING_TRIGGER,CRYPTO_SWING_TRIGGER].includes(m);
const lo=(a,d)=>Math.min(...a.map(c=>d===1?c.low:-c.high));
const hi=(a,d)=>Math.max(...a.map(c=>d===1?c.high:-c.low));
const mean=a=>a.reduce((s,c)=>s+c.close,0)/a.length;
const contiguous=a=>a.every((c,i)=>i===0||c.time===a[i-1].end);
const sourceContinuity=a=>a.every((c,i)=>{
 if(!i||c.time===a[i-1].end)return true;
 const prior=a[i-1], gap=c.time-prior.end, day=new Date(prior.end*1000).getUTCDay();
 return gap>0&&(gap<=3600||([5,6,0].includes(day)&&gap<=3*86400));
});
export const frequencyRange=m=>m===GOLD_FLEX_RANGE||[CRYPTO_AUCTION,FX_BOX,GOLD_BOX].includes(m);
export function frequencySetups(profile,frame,bars,features,index){
 const eligibleFrames = profile==='gold' ? ['15m','30m','1h','4h','1d','1w'] : profile==='crypto' ? ['5m','15m','30m','1h'] : ['5m','15m'];
 if(index<54||!eligibleFrames.includes(frame))return [];
 const b=bars[index],p=bars[index-1],f=features[index],atr=features[index-1].atr;
 if(!(atr>0)||b.high-b.low>atr*2.8)return [];
 if((profile!=='gold'||['15m','30m','1h'].includes(frame))?!contiguous(bars.slice(index-2,index+1)):!sourceContinuity(bars.slice(index-4,index+1)))return [];
 const out=[];
 for(const d of [1,-1]){
  const c=d*b.close, body=d*(b.close-b.open), r=b.high-b.low, rejection=r>0?(c-lo([b],d))/r:0;
  const slope=d*(mean(bars.slice(index-5,index+1))-mean(bars.slice(index-10,index-4)));
  const prior=bars.slice(index-4,index),floor=lo([...prior,b],d),roof=hi(prior,d);
  if(profile==='forex'){
   // Shorter local trend plus a tested level, not mandatory long EMA crossover.
   const impulse=d*(bars[index-3].close-bars[index-9].close);
   const pulled=prior.some((x,j)=>j>0&&d*(x.close-prior[j-1].close)<-atr*.12);
   if(slope>=atr*.15&&impulse>=atr*.45&&pulled&&body>=atr*.13&&rejection>=.65&&c>d*p.close+atr*.05&&c>=hi(prior.slice(-2),d)+atr*.03&&c>=d*mean(prior)&&c-floor<=atr*2.4&&f.trend!==-d){
    const entry=Math.max(floor+atr*.18,c-atr*.52);
    out.push({method:FX_MICRO,direction:d,entry:d*entry,structure:d*floor,anchor:p.time,patternQuality:10,reasons:['Forex: short trend dan retracement yang sudah diuji','Close kembali searah; limit tidak mengejar harga']});
   }
  }
  if(profile==='forex'||(profile==='gold'&&['15m','30m','1h'].includes(frame))){
   // Tested range floor on the source frame; confirmation uses only bars
   // after a pivot that has already closed. The prior opposing swing is TP cap.
   for(const count of [16,24,32]){
    const h=bars.slice(index-count+1,index+1);if((profile==='forex'||['15m','30m','1h'].includes(frame))&&!contiguous(h))continue;
    const low=lo(h,d),high=hi(h,d),width=high-low;
    const travel=h.slice(1).reduce((s,x,j)=>s+Math.abs(x.close-h[j].close),0),eff=travel?Math.abs(h.at(-1).close-h[0].close)/travel:1;
    if(width<atr*2.8||width>atr*10||eff>.42||c-low<atr*.45||c-low>width*.55)continue;
    const pivots=[];for(let j=1;j<h.length-1;j++)if(lo([h[j]],d)<=low+atr*.55&&lo([h[j]],d)<=lo([h[j-1]],d)&&lo([h[j]],d)<lo([h[j+1]],d)&&d*h[j+1].close>=lo([h[j]],d)+atr*.25)pivots.push(j);
    const last=pivots.at(-1);if(last===undefined||last<h.length-6||!pivots.some(j=>last-j>=3))continue;
    const pivot=lo([h[last]],d);if(c-pivot<atr*.35||d*(b.close-p.close)<-atr*.12||c-pivot>atr*2.4)continue;
    const entry=Math.min(c-atr*.2,Math.max(low+atr*.22,pivot+atr*.22));
    if(c-entry>atr*1.8)continue;
    out.push({method:profile==='forex'?FX_BOX:GOLD_BOX,direction:d,entry:d*entry,structure:d*low,rangeRoof:d*high,anchor:h[last].time,patternQuality:11,reasons:['Dua tes range dan pivot tertutup','Limit kembali ke support/resistance; target batas lawan']});break;
   }
  }
  if(profile==='crypto'){
   const leg=bars.slice(index-11,index+1), before=bars.slice(index-23,index-11),v=f.averageVolume?b.volume/f.averageVolume:0;
   const local=leg.slice(-5),priorLeg=leg.slice(0,-5),roof=hi(priorLeg,d),floor=lo(leg,d),test=lo(local,d);
   // Require a pullback that holds a previously broken level, plus resumption.
   if(contiguous(leg)&&contiguous(before)&&v>=.85&&slope>=atr*.12&&f.trend===d&&body>=atr*.14&&rejection>=.65&&c>d*p.close+atr*.04&&c>d*mean(before)+atr*.4&&local.slice(1,-1).some((x,j)=>d*(x.close-local[j].close)<-atr*.12)&&test>=roof-atr*.8&&test<=roof+atr*.5&&c>=roof+atr*.15){
    const distance=c-floor;
    if(distance>=atr*2.0&&distance<=atr*5.4){
     const entry=Math.min(c-atr*.16,Math.max(roof-atr*.10,c-atr*.65));
     out.push({method:CRYPTO_LEG,direction:d,entry:d*entry,structure:d*floor,anchor:p.time,patternQuality:11,reasons:['Crypto: impulse leg sudah terbentuk','Retest bertahan dan volume mengonfirmasi resumption','SL di luar leg aktual']});
    }
   }
   // Wide auction channel: cost must fit an observed structure. Volume is
   // mandatory. A local M5 trigger can use a larger, already formed swing.
   for(const count of [24,36,48]){
   const h=bars.slice(index-count+1,index+1);if(!contiguous(h))continue;
   const low=lo(h,d),high=hi(h,d),width=high-low;
   const vol=f.averageVolume?b.volume/f.averageVolume:0;
   const travel=h.slice(1).reduce((s,x,j)=>s+Math.abs(x.close-h[j].close),0),eff=travel?Math.abs(h.at(-1).close-h[0].close)/travel:1;
   const pivots=[];for(let j=1;j<h.length-1;j++)if(lo([h[j]],d)<=low+atr*.6&&lo([h[j]],d)<=lo([h[j-1]],d)&&lo([h[j]],d)<lo([h[j+1]],d)&&d*h[j+1].close>lo([h[j]],d)+atr*.2)pivots.push(j);
   const last=pivots.at(-1); const distance=c-low;
   if(width>=atr*5&&width<=atr*18&&eff<=.40&&vol>=.85&&last>=h.length-10&&pivots.some(j=>last-j>=4)&&distance>=atr*1.5&&distance<=width*.55&&body>=atr*.10&&rejection>=.60&&d*(b.close-p.close)>atr*.04&&f.trend!==-d){
    const entry=c-atr*.30;
    out.push({method:CRYPTO_AUCTION,direction:d,entry:d*entry,structure:d*low,rangeRoof:d*high,anchor:h[last].time,patternQuality:11,reasons:['Crypto: range lebar dengan dua pivot terkonfirmasi','Volume exchange dan pantulan terkonfirmasi','SL di luar struktur multi-candle']});break;
   }
   }
  }
  if(profile==='gold'&&frame!=='15m'){
   // A trend resumption after multiple closed candles. Daily/weekly do not
   // need a fresh one-bar sweep. Structure is the actual pullback extreme.
   const trendLeg=d*(bars[index-4].close-bars[index-12].close);
   const retrace=prior.some((x,j)=>j>0&&d*(x.close-prior[j-1].close)<-atr*.15);
   if(slope>=atr*.12&&trendLeg>=atr*.4&&retrace&&body>=atr*.16&&rejection>=.60&&c>d*p.close+atr*.05&&c>=d*mean(prior)&&c-floor<=atr*2.7&&f.trend!==-d){
    const entry=Math.max(floor+atr*.18,c-atr*.55);
    out.push({method:GOLD_SWING,direction:d,entry:d*entry,structure:d*floor,anchor:p.time,patternQuality:11,reasons:['Gold: struktur swing dan koreksi terukur','Penutupan kembali searah leg','Limit retracement dengan SL struktural']});
   }
  }
 }
 return out;
}

/** A swing plan has its own closed source structure, but the entry confirmation
 * can come from a closed lower-timeframe candle. This is not a relabelled LTF
 * plan: risk anchor and target horizon are taken from the source timeframe. */
export const GOLD_TRIGGER_FRAMES=Object.freeze({'1h':'15m','4h':'1h','1d':'4h','1w':'1d'});
export const CRYPTO_TRIGGER_FRAMES=Object.freeze({'30m':'5m','1h':'15m','4h':'1h','1d':'4h'});
export function swingTriggerSetups(source,sourceValues,index,lower,lowerValues,j,profile="gold"){
 const crypto=profile==="crypto";
 if(index<54||j<54)return [];
 const b=source[index],f=sourceValues[index],t=lower[j],p=lower[j-1],q=lower[j-2],atr=sourceValues[index-1]?.atr,ta=lowerValues[j-1]?.atr;
 const sourceWindow=source.slice(index-2,index+1);
 if(!(crypto ? contiguous(sourceWindow) : sourceContinuity(sourceWindow))||!(atr>0&&ta>0)||p.time<b.end||t.time!==p.end||q.end!==p.time||t.high-t.low>ta*2.5||t.high-t.low<ta*.25)return [];
 const out=[];
 for(const d of [1,-1]){
  const localSlope=d*(f.fast-sourceValues[index-3].fast),localClose=d*(b.close-f.fast);
  const bias=f.trend===d||(f.trend===0&&localSlope>=atr*.14&&localClose>=atr*.15);
  if(!bias)continue;
  const averageVolume=lowerValues[j].averageVolume;
  if (crypto && (!(averageVolume > 0) || !Number.isFinite(t.volume) ||
      t.volume < averageVolume * 1.15 || lowerValues[j].structureSide !== d)) continue;
  const c=d*t.close,range=t.high-t.low,body=d*(t.close-t.open);
  const directional=d*(t.close-p.close)>=ta*.12&&d*(p.close-q.close)>=ta*.08;
  const rejection=(c-lo([t],d))/range;
  if(!directional||body<ta*.16||rejection<.64||c<d*q.close+ta*.22)continue;
  // Require a genuine correction on the source chart or a lower-timeframe
  // correction into the source value area, followed by the trigger.
  const sourcePullback=d*(b.close-source[index-2].close)<=-atr*.12;
  const lowerPullback=lower.slice(j-6,j-1).some((x,k,a)=>k>0&&d*(x.close-a[k-1].close)<-ta*.22);
  if(!sourcePullback&&!lowerPullback)continue;
  const bottom=lo([...source.slice(index-1,index+1),...lower.slice(j-3,j+1)],d);
  const entry=c-Math.max(atr*.13,ta*.35);
  if(entry-bottom<atr*.18||entry-bottom>atr*2.5||c-d*b.close>atr*1.4||d*b.close-c>atr*1.4)continue;
  out.push({method:crypto?CRYPTO_SWING_TRIGGER:GOLD_SWING_TRIGGER,direction:d,entry:d*entry,structure:d*bottom,anchor:b.time,patternQuality:12,reasons:[crypto?'Volume exchange dan close struktur timeframe pemicu':'Swing Gold: arah dan SL dari struktur timeframe sumber tertutup','Dua close timeframe pemicu mengonfirmasi resumption','Entry baru setelah close pemicu, bukan order historis']});
 }
 return out;
}
