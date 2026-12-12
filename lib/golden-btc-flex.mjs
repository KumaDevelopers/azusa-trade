// BTC-specific closed-bar alternative routes. No target/outcome look-ahead.
import {cryptoRegime} from './golden-crypto-regime.mjs';
export const BTC_PULLBACK='btc-flex-pullback';
export const BTC_RANGE='btc-flex-range';
export const BTC_RETEST='btc-flex-retest';
export const BTC_SWING='btc-flex-swing-pullback';
export const BTC_METHODS=Object.freeze([BTC_PULLBACK,BTC_RANGE,BTC_RETEST,BTC_SWING]);
export const btcMethod=m=>BTC_METHODS.includes(m);
export const btcRangeMethod=m=>m===BTC_RANGE;
const lo=(rows,d)=>Math.min(...rows.map(x=>d===1?x.low:-x.high));
const hi=(rows,d)=>Math.max(...rows.map(x=>d===1?x.high:-x.low));
const loc=(b,d)=>(d*b.close-lo([b],d))/Math.max(b.high-b.low,1e-9);
const median=xs=>{const a=[...xs].sort((x,y)=>x-y);return a.length?(a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2:0;};
export function btcFlexSetups(bars,values,i){
 const r=cryptoRegime(bars,values,i);if(!r||r.shock||r.volRatio===null||r.volRatio<.60)return [];
 const a=r.atr,b=bars[i],p=bars[i-1],f=values[i],out=[];
 const push=(method,d,anchor,level,structure,roof,quality,reasons)=>{
   const c=d*b.close;
   if(!(structure<level&&level<c-a*.05))return;
   out.push({method,direction:d,anchor,entry:d*level,structure:d*structure,cryptoRegime:r,patternQuality:quality,
      ...(Number.isFinite(roof)?{rangeRoof:d*roof}:{}),reasons,btcFlex:true});
 };
 for(const d of [1,-1]){
  const c=d*b.close,body=d*(b.close-b.open),closeLoc=loc(b,d);
  if(closeLoc<.60||body<a*.08||c<d*p.close+a*.015)continue;
  // Local trend pullback: impulse followed by a distinct correction, then
  // a closed reclaim. The stop anchor is the actual correction/base extreme.
  for(const span of [4,8,12]){
   const pull=bars.slice(i-span+1,i),leg=bars.slice(i-span-12,i-span+1);
   const bottom=lo(pull,d),peak=hi(leg,d),base=lo(leg,d),value=d*f.fast;
   const swing=pull.find(x=>lo([x],d)===bottom);
   const retreat=peak-bottom,legSize=peak-d*leg[0].close;
   const correction=pull.some((x,j)=>j>0&&d*(x.close-pull[j-1].close)<-a*.08);
   const vol=median(pull.map(x=>x.volume).filter(x=>x>0)),lv=median(leg.map(x=>x.volume).filter(x=>x>0));
   if(d*(f.fast-f.slow)<a*.07||r.side!==d||d*r.slope<.055||legSize<a*.8||!correction||retreat<a*.45||retreat>a*5.4||
      bottom<base-a*.12||bottom>value+a*.85||c<value-a*.10||c<hi(pull.slice(-2),d)-a*.12||c-bottom>a*3.7||c-value>a*2||!(lv>0&&vol<=lv*1.5))continue;
   const structure=Math.min(bottom,lo([b],d));
   push(BTC_PULLBACK,d,swing.time,Math.min(c-a*.10,Math.max(structure+a*.35,c-a*.45)),structure,peak>c+a*.20?peak:null,15,
      ['BTC: impuls, koreksi menuju area nilai dan reclaim tertutup','SL di luar swing koreksi; limit akhir direncanakan dengan offset']);
   break;
  }
  // Wider impulse/retracement: use a confirmed swing origin instead of
  // forcing a micro stop to cover the fixed offset and transaction costs.
  // The origin precedes a real impulse and is never selected by outcome.
  if(a<=200&&r.side===d&&d*r.slope>=.07&&d*(f.fast-f.slow)>=a*.10&&c>=d*f.fast-a*.12){
   for(let j=i-5;j>=i-15;j--){
    const left=bars.slice(j-10,j),leg=bars.slice(j-10,j+1),peak=hi([bars[j]],d);
    if(hi(left,d)>peak||hi(bars.slice(j+1,i),d)>peak+a*.12)continue;
    const origin=lo(leg,d),impulse=peak-origin,after=bars.slice(j+1,i),bottom=lo(after,d);
    const retrace=peak-bottom,range=peak-origin;
    if(impulse<a*3.2||impulse>a*9||retrace<impulse*.30||retrace>impulse*.82||bottom<origin+a*.20||
      c<hi(after.slice(-3),d)-a*.10||c>peak-a*.15||c-bottom<a*.25||c-bottom>a*3.1||c-origin>a*6.5||
      d*(bars[j].close-leg[0].close)<a*1.6||!after.some((x,k)=>k>0&&d*(x.close-after[k-1].close)<-a*.10))continue;
    // This is a retracement of the whole impulse, not a widened micro SL.
    const base=leg.find(x=>lo([x],d)===origin);
    push(BTC_SWING,d,base.time,Math.min(c-a*.10,Math.max(origin+a*.55,c-a*.35)),origin,peak,16,
     ['BTC: pullback swing bertingkat, origin impuls dan reclaim lokal terkonfirmasi','SL pada origin swing; TP tidak melampaui puncak impuls']);break;
   }
  }
  // Structural continuation after a longer correction. A recent local
  // reclaim confirms direction while the larger correction supplies a real
  // invalidation level for a fixed-price offset, including on M5.
  if(a<=200&&r.side===d&&d*r.slope>=.10&&d*(f.fast-f.slow)>=a*.12&&c>d*f.fast&&closeLoc>=.65){
   for(const span of [12,18,24]){
    const correction=bars.slice(i-span,i),extreme=lo(correction,d),peak=hi(correction,d);
    const j=correction.findIndex(x=>lo([x],d)===extreme),swing=correction[j];
    if(j<2||j>span-3||lo(correction.slice(j-2,j),d)<extreme||lo(correction.slice(j+1,j+3),d)<extreme||
       peak-extreme<a*2.5||c-extreme<a*1.5||c-extreme>a*6.5||
       c<hi(correction.slice(-3),d)-a*.08||c-d*correction.at(-3).close<a*.20||
       d*(correction[j].close-correction[0].close)>-a*.15)continue;
    push(BTC_SWING,d,swing.time,c-a*.10,extreme,peak>c+a*.20?peak:null,16,
       ['BTC: swing koreksi lebih luas dan break struktur mikro terkonfirmasi','Entry offset berada di dalam struktur; SL tidak diperlebar demi biaya']);break;
   }
  }
  // Range rejection: two separated observations of a local range edge,
  // then rejection/reclaim. No fading a forceful local trend.
  const base=bars.slice(i-20,i-2),floor=lo(base,d),roof=hi(base,d),width=roof-floor;
  const hits=base.map((x,j)=>lo([x],d)<=floor+a*.50?j:-1).filter(j=>j>=0);
  const recent=bars.slice(i-2,i+1),extreme=lo(recent,d);
  if(width>=a*2.5&&width<=a*12&&hits.some(x=>hits.some(y=>y-x>=3))&&r.efficiency<.48&&
    Math.abs(base.at(-1).close-base[0].close)<width*.55&&!(r.side===-d&&r.efficiency>.32)&&
    extreme>=floor-a*.85&&extreme<=floor+a*.45&&c>=floor+a*.22&&c<floor+width*.50&&c-extreme<a*2.6&&closeLoc>=.65){
   push(BTC_RANGE,d,recent.find(x=>lo([x],d)===extreme).time,Math.min(c-a*.10,Math.max(extreme+a*.30,floor+a*.20)),extreme,roof,16,
      ['BTC: range edge teruji terpisah, rejection/reclaim tertutup','TP dibatasi dinding range']);
  }
  // Break/retest, using a smaller local consolidation. No first-break entry,
  // exhaustion spike, or close back through the broken edge.
  for(let j=i-2;j>=i-7;j--){
   const base=bars.slice(j-12,j),edge=hi(base,d),floor=lo(base,d),breakout=bars[j],after=bars.slice(j+1,i+1);
   const width=edge-floor,vr=median(base.map(x=>x.volume).filter(x=>x>0));
   if(width<a*1.2||width>a*5.5||d*breakout.close<edge+a*.10||d*(breakout.close-breakout.open)<a*.25||
      loc(breakout,d)<.64||!(vr>0&&breakout.volume>=vr)||breakout.high-breakout.low>a*2.8)continue;
   const touch=lo(after,d);
   if(touch>edge+a*.38||touch<edge-a*.65||!after.slice(0,-1).some(x=>lo([x],d)<=edge+a*.38)||
      after.some(x=>d*x.close<edge-a*.18)||c<edge+a*.26||c>edge+a*1.65||c<hi(after.slice(-3,-1),d)-a*.12||closeLoc<.66)continue;
   // Structure is the actual broken box and retest; final entry must still
   // hold above the retest zone. The wider box alone cannot justify late fills.
   const structure=Math.min(touch,edge-a*.20);
   push(BTC_RETEST,d,breakout.time,Math.min(c-a*.10,Math.max(structure+a*.30,edge+a*.20)),structure,null,17,
      ['BTC: breakout close, retest terpisah dan reclaim','Tidak mengejar candle impuls pertama']);break;
  }
 }
 return out;
}
export function btcFlexContext({checked,side,own,method}){
 const primary=checked[0],available=checked.filter(x=>x.status==='confirmed'||x.status==='weekly trend');
 const aligned=available.filter(x=>x.trend===side).length;
 const opposing=available.some((x,j)=>x.trend===-side&&x.efficiency>=(j===0?.34:.42));
 const range=btcRangeMethod(method);
 const eligible=Boolean(primary&&primary.status!=='unavailable'&&own.status!=='unavailable'&&own.state!=='extreme'&&primary.state!=='extreme'&&!opposing&&
   !(primary.structureSide===-side&&primary.trend===-side)&&
   (method!==BTC_RETEST||aligned>0)&&
   (range?!(primary.trend===-side&&primary.efficiency>=.25):own.trend!==-side&&(own.trend===side||own.structureSide===side)&&(aligned>0||own.structureSide===side||own.efficiency>=.30)));
 return {eligible,aligned,range:range&&eligible,emergingTrend:!range&&eligible&&aligned===0,localContinuation:!range&&eligible,checked,reason:eligible?null:'BTC: struktur HTF primer belum terkonfirmasi atau tren lawan terlalu kuat.'};
}
/** Plan final limit directly, preserving exact mandatory offset metadata.
 * The SL is outside the observed correction, not widened to satisfy costs.
 * A viable final entry must still be within that observed structural zone. */
export function btcOffsetPlan({setup,bars,index,tick,costAt,minRR,barrierAt,offset=200}){
 const d=setup.direction,b=bars[index],r=setup.cryptoRegime,a=r.atr,c=d*b.close,anchor=d*setup.structure;
 const round=x=>Math.round(x/tick)*tick;
 const buffer=a*Math.min(.60,Math.max(.30,.36+.15*(r.volScale-1)+.06*Math.min(r.atrPct/.01,2)));
 const stop=d*Math.floor((anchor-buffer)/tick+1e-8)*tick;
 const feeRatio=.40,riskCap=4.0,goal=Math.max(1.35,minRR+.03);
 const near=Math.max(offset+Math.max(a*.05,2*tick),a*.18);
 const finalDepths=[c-d*setup.entry+offset,near,Math.max(near,a*.45),Math.max(near,a*.75),Math.max(near,a*1.1),Math.max(near,a*1.5)];
 const candidates=[];
 for(const depth of finalDepths){
   const price=round(d*(c-depth)),baseEntry=round(price+d*offset),fee=costAt(price),roundTrip=fee.spread+fee.commission;
   const risk=d*(price-stop),riskWithCosts=risk+roundTrip+fee.slippage;
   let barrier=barrierAt(price,a,b.close);
   if(Number.isFinite(setup.rangeRoof)){const edge=setup.rangeRoof-d*a*.14;barrier=barrier===null?edge:d*Math.min(d*barrier,d*edge);}
   const projected=price+d*(riskWithCosts*goal+roundTrip),raw=barrier===null?projected:d*Math.min(d*projected,d*barrier);
   const target=d*Math.floor(d*raw/tick+1e-8)*tick,netRR=(d*(target-price)-roundTrip)/riskWithCosts;
   const offsetInfo={policy:'fixed-deeper-limit-v461',priceOffset:offset,pips:20,baseEntry,baseSL:round(stop+d*offset),baseTP:round(target+d*offset),shiftedTarget:round(target),targetAdjusted:false,plannedAfterOffset:true};
   const plan={price,fee,roundTrip,stop,risk,riskWithCosts,barrier,target,netRR,rewardR:goal,fxTarget:null,riskCap,feeRatio,offsetInfo};
   const valid=[price,stop,target,baseEntry].every(x=>Number.isFinite(x)&&x>0)&&Math.abs(d*(baseEntry-price)-offset)<tick*1e-4&&
     c-d*baseEntry>=tick*2-1e-7&&d*price>=anchor+a*.10&&depth<=Math.max(a*1.85,offset+a*.90)&&risk>=a*.65&&risk<=a*riskCap&&
     roundTrip+fee.slippage<=risk*feeRatio&&netRR>=minRR&&d*(target-b.close)>tick*2;
   candidates.push({...plan,qualityIssue:valid?null:'BTC: limit setelah offset tidak memenuhi struktur, biaya atau ruang target.'});
 }
 return candidates.find(x=>!x.qualityIssue)||candidates[0];
}

// A deeper limit may invalidate a previously good breakout retest. Validate
// the actual published price, not the base price used before offset.
export function btcBreakoutIssue({setup,bars,index,entry}){
 if(!['crypto-v429-breakout-retest',BTC_RETEST].includes(setup.method))return null;
 const d=setup.direction,a=setup.cryptoRegime.atr,j=bars.findIndex((b,k)=>k<=index&&b.time===setup.anchor);
 const span=setup.method===BTC_RETEST?12:18;
 if(j<span||j>=index)return 'BTC: level breakout tidak teramati.';
 const edge=hi(bars.slice(j-span,j),d);
 if(d*entry<edge-1e-7)return 'BTC: offset mengembalikan entry ke dalam range sebelum breakout.';
 return null;
}
