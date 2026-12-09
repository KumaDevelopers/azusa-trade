/** Forex-only target policy. The pip floor is a publication gate, not a
 * promise of return. All target inputs must be closed at decision time. */
export const FOREX_MIN_NET_PIPS = Object.freeze({'5m':30,'15m':40,'30m':60,'1h':100,'4h':150,'1d':250,'1w':400});
export const FOREX_INTRADAY_MIN_NET_PIPS = Object.freeze({'5m':8,'15m':12,'30m':18});
const FOREX_BALANCED_MIN_NET_PIPS = Object.freeze({...FOREX_INTRADAY_MIN_NET_PIPS, '1h':24});
export const FOREX_TARGET_FRAMES = Object.freeze({'5m':'1h','15m':'4h','30m':'4h','1h':'1d','4h':'1w','1d':'1w','1w':'1w'});
const PERIOD = {'5m':300,'15m':900,'30m':1800,'1h':3600,'4h':14400,'1d':86400,'1w':604800};
export const forexPip = market => (market?.quote === 'JPY' || /JPY$/i.test(typeof market==='string'?market:market?.id||'')) ? .01 : .0001;
const high=(b,d)=>d===1?b.high:-b.low;
const low=(b,d)=>d===1?b.low:-b.high;
const max=a=>Math.max(...a);
const min=a=>Math.min(...a);
const roundToward=(price,tick,d)=>d===1?Math.floor(price/tick+1e-8)*tick:Math.ceil(price/tick-1e-8)*tick;
// Select the nearest executable target satisfying the declared horizon floor
// and required RR, rather than always selecting the farthest permitted wall.
export function attainableForexTarget({entry,cap,close,side,riskWithCosts,roundTrip,minPips,pip,tick,requiredRR=1.45}) {
 const d=side,e=d*entry,c=d*close;
 if(![e,cap,c,riskWithCosts,roundTrip,minPips,pip,tick].every(Number.isFinite)||riskWithCosts<=0||tick<=0||pip<=0)return null;
 const needed=Math.max(e+minPips*pip+roundTrip,e+requiredRR*riskWithCosts+roundTrip,c+tick*2);
 let level=Math.ceil(needed/tick-1e-8)*tick;
 // A mathematically exact pip floor can round just below it in binary JS.
 // Round one tick farther only if necessary and still inside the wall.
 if((level-e-roundTrip)/pip<minPips||(level-e-roundTrip)/riskWithCosts<requiredRR)level+=tick;
 return level<=cap+tick*1e-7?d*level:null;
}
const netPips=(entry,target,d,fee,pip)=>(d*(target-entry)-fee)/pip;
// Confirmed, prominent opposing pivots. Smaller fluctuations on the entry
// chart are not the end of a multi-hour/multi-day position, but a material
// unbroken swing is never skipped just to meet the pip floor.
function materialWall(bars,end,d,close,depth,padding){
 let wall=Infinity;
 for(let j=Math.max(3,end-59);j<=end-3;j++){
  const p=high(bars[j],d),left=bars.slice(j-3,j),right=bars.slice(j+1,j+4);
  if(p<=close||left.some(b=>high(b,d)>p)||right.some(b=>high(b,d)>=p))continue;
  const prominence=p-Math.max(min(left.map(b=>low(b,d))),min(right.map(b=>low(b,d))));
  if(prominence<depth)continue;
  wall=Math.min(wall,p-padding);
 }
 return wall;
}
export function forexTargetPlan({market,frame,all,bars,values,index,decisionAt,side,entry,baseTarget,roundTrip,riskWithCosts,tick,isRange,positionRoute=false,horizonRange=null,targetProfile="extended",requiredRR=1.45}){
 const d=side,pip=forexPip(market),tf=FOREX_TARGET_FRAMES[frame];
 const basePips=netPips(entry,baseTarget,d,roundTrip,pip);
 const localPips=(targetProfile==="balanced" ? FOREX_BALANCED_MIN_NET_PIPS : FOREX_INTRADAY_MIN_NET_PIPS)[frame];
 // An independently confirmed H1 position in Balanced may close at its
 // source objective if that level already satisfies the net pip/RR gates.
 const localPosition=positionRoute && frame==="1h" && targetProfile==="balanced" &&
   basePips+1e-6>=localPips && riskWithCosts>0 && basePips*pip>=requiredRR*riskWithCosts;
 const shortHorizon=Boolean(localPips && (!positionRoute || localPosition) &&
   (targetProfile==="balanced" || (targetProfile==="intraday" && !horizonRange)));
 const profile=shortHorizon ? targetProfile : "extended";
 const minPips=shortHorizon ? localPips : FOREX_MIN_NET_PIPS[frame];
 const out={target:baseTarget,minPips,netPips:basePips,targetFrame:frame,profile,basis:'Target struktur timeframe entry',extended:false};
 // Local limits keep their source target. Only a confirmed horizon range
 // can use its higher-timeframe wall for a shorter first objective.
 if(shortHorizon&&!horizonRange)return out;
 if(horizonRange){
   const a=values[index-1].atr,c=d*bars[index].close,e=d*entry,ha=horizonRange.rangeAtr;
   const structurePips=FOREX_MIN_NET_PIPS[frame];
   const h=all[horizonRange.targetFrame],i=h?.bars.findLastIndex(x=>x.closed===true&&x.end<=decisionAt)??-1;
   if(h?.available===false||i<49||decisionAt-h.bars[i].end>PERIOD[horizonRange.targetFrame]*2||h.features[i]?.trend===-d||h.features[i]?.structureSide===-d)return {...out,netPips:-Infinity};
   const hWall=materialWall(h.bars,i,d,c,Math.max(ha*.85,structurePips*pip*.25),ha*.10);
   const cap=Math.min(d*horizonRange.rangeRoof-ha*.12,hWall,materialWall(bars,index,d,c,Math.max(a*1.6,structurePips*pip*.40),a*.12),e+riskWithCosts*8+roundTrip);
   const target=attainableForexTarget({entry,cap,close:bars[index].close,side:d,riskWithCosts,roundTrip,minPips,pip,tick,requiredRR})??roundToward(d*cap,tick,d),pips=netPips(entry,target,d,roundTrip,pip);
   return {target,minPips,netPips:pips,targetFrame:horizonRange.targetFrame,profile,basis:shortHorizon?'Target awal dalam range HTF, dibatasi pivot material':'Batas range HTF terkonfirmasi; entry dekat batas luar, dibatasi pivot material',extended:true};
 }
 if(basePips+1e-6>=minPips)return out;
 // A range trade cannot turn into a breakout bet merely to hit a quota.
 if(isRange)return out;
 // Try the nearest higher horizon first, then a wider structural horizon
 // only for an independently confirmed position-entry route.
 const targetFrames=positionRoute ? [...new Set([tf,({'5m':'4h','15m':'1d','30m':'1d','1h':'1w','4h':'1w','1d':'1w','1w':'1w'})[frame]])] : [tf];
 let nearerWall=Infinity;
 for(const targetFrame of targetFrames){
 const h=all[targetFrame],i=h?.bars.findLastIndex(c=>c.closed===true&&c.end<=decisionAt)??-1;
 if(h?.available===false||i<49||decisionAt-h.bars[i].end>PERIOD[targetFrame]*2)continue;
 const f=values[index],hf=h.features[i],a=values[index-1]?.atr,ha=hf?.atr;
 // A slow EMA can still point down after a bullish structural break (and
 // vice versa). That closed break is contradictory evidence for this target.
 // Do not bypass it by searching a farther, slower horizon for agreement.
 if(hf?.trend===-d||hf?.structureSide===-d)return out;
 if(!(a>0&&ha>0&&riskWithCosts>0)||!f)continue;
 const c=d*bars[index].close,e=d*entry,minimum=minPips*pip+roundTrip;
 // A neutral nearer horizon can be unsuitable for continuation yet still
 // contain a valid opposing pivot. Preserve that wall before trying a farther
 // horizon; lack of a trend is not evidence that its resistance was broken.
 const hWall=materialWall(h.bars,i,d,c,Math.max(ha*.85,minimum*.25),ha*.10);
 nearerWall=Math.min(nearerWall,hWall);
 if(f.trend===-d||!(f.trend===d||f.structureSide===d)||!(hf.trend===d||hf.efficiency>=.18&&d*(h.bars[i].close-hf.fast)>0))continue;
 // Scope the extension to a measured higher-timeframe leg. A recent actual
 // high/low bounds the projection unless a closed higher bar broke that range.
 const prior=h.bars.slice(i-24,i),last=h.bars[i];
 const roof=max(prior.map(b=>high(b,d))),floor=min(prior.map(b=>low(b,d))),width=roof-floor;
 const confirmedBreak=d*last.close>roof+ha*.08;
 const measuredCap=confirmedBreak?d*last.close+Math.min(width*.65,ha*2.5):Math.max(roof,high(last,d))-ha*.10;
 const sourceWall=materialWall(bars,index,d,c,Math.max(a*1.6,minimum*.40),a*.12);
 // A maximum 8R net prevents a tiny local SL from producing arbitrary far
 // targets; additionally limit remaining travel to 3 higher-frame ATR.
 const cap=Math.min(measuredCap,nearerWall,sourceWall,c+ha*3,e+riskWithCosts*8+roundTrip);
 const target=attainableForexTarget({entry,cap,close:bars[index].close,side:d,riskWithCosts,roundTrip,minPips,pip,tick})??roundToward(d*cap,tick,d);
 const pips=netPips(entry,target,d,roundTrip,pip);
 if(!Number.isFinite(pips)||pips+1e-6<minPips||d*(target-bars[index].close)<=0)continue;
 return {target,minPips,netPips:pips,targetFrame,profile,basis:confirmedBreak?'Proyeksi leg HTF yang sudah ditembus, dibatasi pivot material dan ATR':'Target sebelum batas swing HTF teramati, pivot material dan ATR',extended:true};
 }
 return out;
}

export const FX_POSITION='forex-position-retest';
const isAdjacent=(b,i,a)=>!i||b.time===a[i-1].end;
// The two right-hand candles must already be closed. A plateau is anchored
// at its last test, so the stop remains outside the actual pullback pivot.
function pullbackPivot(bars,index,d){
 for(let j=index-2;j>=Math.max(2,index-12);j--){
  const level=low(bars[j],d),left=bars.slice(j-2,j),right=bars.slice(j+1,j+3);
  if(left.every(x=>low(x,d)>=level)&&right.every(x=>low(x,d)>level))return {index:j,level};
 }
 return null;
}
/** A source-frame retest of a recent break, with two closed candles showing
 * resumption. Target confirmation is evaluated separately in the engine. */
export function forexPositionSetups(frame,bars,values,index){
 if(index<54)return [];
 const b=bars[index],p=bars[index-1],q=bars[index-2],f=values[index],a=values[index-1].atr;
 const local=bars.slice(index-5,index+1),prev=bars.slice(index-12,index-5);
 const history=bars.slice(index-14,index+1);
 if(!(a>0)||!history.every(x=>x.closed===true&&x.end<=b.end)||!history.every(isAdjacent)||b.high-b.low>a*2.5)return [];
 const out=[];
 for(const d of [1,-1]){
  const c=d*b.close,r=b.high-b.low,body=d*(b.close-b.open),pivot=pullbackPivot(bars,index,d);
  // A pair of tiny same-direction closes is not a completed pullback. The
  // source close must break the preceding two-bar structure with displacement.
  if(f.structureSide!==d||!pivot||c<=max([high(p,d),high(q,d)])+a*.02||body<a*.35)continue;
  const beforePivot=bars.slice(Math.max(index-14,pivot.index-4),pivot.index+1);
  let peak=-Infinity,pullback=0;
  for(const x of beforePivot){peak=Math.max(peak,d*x.close);pullback=Math.max(pullback,peak-d*x.close);}
  if(pullback<a*.35)continue;
  const floor=Math.min(min(local.map(x=>low(x,d))),pivot.level);
  const oldRoof=max(prev.map(x=>high(x,d))),oldFloor=min(prev.map(x=>low(x,d)));
  const pulled=local.slice(1,-2).some((x,j)=>d*(x.close-local[j].close)<-a*.12);
  const move=d*(b.close-q.close),drift=d*(f.fast-values[index-4].fast);
  if(r<a*.20||body<a*.15||move<a*.35||d*(b.close-p.close)<a*.05||d*(p.close-q.close)<a*.06||c-low(b,d)<r*.65||!pulled||f.trend===-d||drift<a*.05||c-d*f.fast<a*.05||c-floor>a*3.5||c-floor<a*.6)continue;
  const broken=c>oldRoof+a*.04&&floor>=oldFloor-a*.15;
  const reclaim=f.trend===d&&c>=max(local.slice(-4,-1).map(x=>high(x,d)))-a*.04&&floor<=d*f.fast+a*.35;
  if(!broken&&!reclaim)continue;
  const entry=Math.min(c-a*.18,Math.max(floor+a*.25,c-a*.55));
  // Keep the actual pivot. If it needs a wider stop than this route permits,
  // reject the setup rather than moving the stop inside the invalidation.
  if(entry-floor+a*.24>a*4)continue;
  out.push({method:FX_POSITION,direction:d,entry:d*entry,structure:d*floor,anchor:bars[pivot.index].time,patternQuality:12,reasons:['Forex position: pullback selesai dengan pivot terkonfirmasi dan close BOS','SL di luar pivot pullback; satu setup per pivot','Target struktur swing lintas timeframe, tidak mengikuti noise entry']});
 }
 return out;
}

export const FX_HORIZON_RANGE='forex-horizon-range';
/** Trade a confirmed wider range, not a small local range stretched to a
 * bigger TP. Entry is triggered on the source frame near its outer boundary.
 * The pre-existing HTF boundary and local swing must agree. */
export function forexHorizonRangeSetups(market,frame,bars,values,index,all){
 if(index<54||!['5m','15m','30m','1h'].includes(frame))return [];
 const b=bars[index],p=bars[index-1],q=bars[index-2],f=values[index],a=values[index-1].atr;
 if(!(a>0)||!bars.slice(index-4,index+1).every(isAdjacent)||b.high-b.low>a*2.5)return [];
 const tf=FOREX_TARGET_FRAMES[frame],h=all[tf],i=h?.bars.findLastIndex(c=>c.end<=b.end)??-1;
 if(h?.available===false||i<49||b.end-h.bars[i].end>PERIOD[tf]*2)return [];
 const hf=h.features[i],ha=hf?.atr,minimum=FOREX_MIN_NET_PIPS[frame]*forexPip(market);
 if(!(ha>0)||hf.efficiency>.38)return [];
 const out=[];
 for(const d of [1,-1]){
  const c=d*b.close,r=b.high-b.low,body=d*(b.close-b.open),local=bars.slice(index-4,index+1),floor=min(local.map(x=>low(x,d)));
  if(hf.trend===-d||hf.structureSide===-d||f.trend===-d||r<a*.20||body<a*.14||c-low(b,d)<r*.62||d*(b.close-p.close)<a*.08||d*(b.close-q.close)<a*.24||c-floor<a*.5||c-floor>a*2.8)continue;
  for(const n of [16,24,36]){
   const history=h.bars.slice(i-n+1,i+1),lo=min(history.map(x=>low(x,d))),hi=max(history.map(x=>high(x,d))),width=hi-lo;
   if(width<minimum+ha*.3||width>ha*10||floor<lo-ha*.20||floor>lo+ha*.65||c-lo>width*.35)continue;
   const hits=[];for(let j=1;j<history.length-1;j++){
    const x=history[j];if(low(x,d)<=lo+ha*.40&&low(x,d)<=low(history[j-1],d)&&low(x,d)<low(history[j+1],d)&&d*history[j+1].close>=low(x,d)+ha*.20&&(!hits.length||j-hits.at(-1)>=3))hits.push(j);
   }
   if(hits.length<2)continue;
   const entry=Math.min(c-a*.15,Math.max(floor+a*.22,c-a*.45));
   const structure=Math.min(floor,lo),target=hi-ha*.12;
   if(entry-structure>a*3.4||target-entry<minimum)continue;
   out.push({method:FX_HORIZON_RANGE,direction:d,entry:d*entry,structure:d*structure,rangeRoof:d*hi,targetFrame:tf,rangeAtr:ha,anchor:q.time,patternQuality:12,reasons:['Forex: range HTF lebar dengan dua pivot terkonfirmasi','Entry lokal dekat batas luar HTF; target ke batas lawan']});break;
  }
 }
 return out;
}
