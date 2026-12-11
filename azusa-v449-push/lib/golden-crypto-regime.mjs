/** Crypto-only, closed-bar auction engine. No pair-specific magic constants,
 * outcome-based tuning, direction inversion or dependence on Gold/FX rules.
 * All thresholds are dimensionless and adapt to each pair/frame's own history.
 * Shared ledger/execution and actual configured costs are retained. */
export const CRYPTO_CONTINUATION = 'crypto-v429-continuation';
export const CRYPTO_RANGE = 'crypto-v429-range-rejection';
export const CRYPTO_RETEST = 'crypto-v429-breakout-retest';
export const CRYPTO_SWEEP = 'crypto-v429-sweep-reclaim';
export const CRYPTO_METHODS = Object.freeze([CRYPTO_CONTINUATION, CRYPTO_RANGE, CRYPTO_RETEST, CRYPTO_SWEEP]);
export const cryptoMethod = m => CRYPTO_METHODS.includes(m);
export const cryptoRangeMethod = m => m === CRYPTO_RANGE || m === CRYPTO_SWEEP;
const clamp = (x,a,b)=>Math.min(b,Math.max(a,x));
const median = xs => {const a=xs.filter(Number.isFinite).sort((x,y)=>x-y);return a.length ? (a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2 : 0;};
const low = (xs,d) => Math.min(...xs.map(x=>d===1?x.low:-x.high));
const high = (xs,d) => Math.max(...xs.map(x=>d===1?x.high:-x.low));
const contiguous = xs => xs.every((b,j)=>b.closed===true && (!j||b.time===xs[j-1].end));
const tr = (b,p) => Math.max(b.high-b.low,Math.abs(b.high-p.close),Math.abs(b.low-p.close));
const closeLoc = (b,d) => (d*b.close-low([b],d))/Math.max(b.high-b.low,1e-12);
export function cryptoRegime(bars,values,i){
 if(i<54 || !contiguous(bars.slice(i-34,i+1)))return null;
 const b=bars[i],prev=values[i-1],f=values[i];
 const history=bars.slice(i-32,i),ranges=history.map((x,j)=>tr(x,bars[i-33+j]));
 const typical=median(ranges), recent=median(ranges.slice(-8));
 if(!(typical>0&&prev?.atr>0&&b.close>0))return null;
 const a=Math.max(typical*.8,prev.atr),volScale=clamp(recent/typical,.65,2);
 const validVolumes=history.map(x=>x.volume).filter(x=>Number.isFinite(x)&&x>0);
 const vol=validVolumes.length>=20?median(validVolumes):0;
 const volRatio=vol>0 && Number.isFinite(b.volume)? b.volume/vol : null;
 const delta=b.close-bars[i-12].close,travel=bars.slice(i-11,i+1).reduce((s,x,j)=>s+Math.abs(x.close-bars[i-12+j].close),0);
 const efficiency=travel>0?Math.abs(delta)/travel:0;
 const slope=(f.fast-values[i-5].fast)/a, slowSlope=(f.slow-values[i-5].slow)/a;
 const bias=delta>0&&slope>.06&&b.close>f.fast?1:delta<0&&slope<-.06&&b.close<f.fast?-1:0;
 const trend=bias!==0&&(efficiency>=.27 || Math.abs(slope)>=.45);
 const shock=tr(b,bars[i-1])>Math.max(3.2*typical,2.6*a)||recent>2.6*typical;
 return {state:shock?'extreme':trend?'trend':'range',side:bias,atr:a,typical,volScale,atrPct:a/b.close,efficiency,slope,slowSlope,volRatio,shock};
}

/** Setup conditions are intentionally mutually contextual, not a pile of old
 * Gold-style patterns. A breakout is only a setup after a later retest. */
export function cryptoSetups(bars,values,i){
 const regime=cryptoRegime(bars,values,i);if(!regime||regime.shock||regime.volRatio===null||regime.volRatio<.60)return [];
 const b=bars[i],p=bars[i-1],a=regime.atr, f=values[i];
 const out=[];
 const push=(method,d,anchor,entry,structure,roof,quality,reasons)=>{
   if(!(entry>structure&&d*b.close-entry>=a*.10))return;
   out.push({method,direction:d,anchor,entry:d*entry,structure:d*structure,
     ...(Number.isFinite(roof)?{rangeRoof:d*roof}:{}),patternQuality:quality,
     cryptoRegime:regime,reasons});
 };
 for(const d of [1,-1]){
  const c=d*b.close,body=d*(b.close-b.open),loc=closeLoc(b,d);
  if(loc<.58||body<-a*.08||c<d*p.close-a*.03)continue;
  // Two correction scales: fast local pullback or a multi-leg retracement
  // into value. The longer setup has its own actual correction extreme.
  for(const span of [6,12]){
   const pull=bars.slice(i-span+1,i+1),leg=bars.slice(i-span-12,i-span+1),support=low(pull,d),peak=high(leg,d),legStart=d*leg[0].close;
   const retreat=peak-support,legSize=peak-legStart;
   const pullback=low(pull.slice(0,-1),d)<peak-a*.45 && pull.slice(1,-1).some((x,j)=>d*(x.close-pull[j].close)<-a*.10);
   const valueBand=d*f.fast,regained=c>=high(pull.slice(-3,-1),d)-a*.10 && c>valueBand;
   const valueRetest=support<=valueBand+a*.60&&support>=d*f.slow-a*.75&&c-valueBand<a*1.9;
   const priorVolume=median(leg.map(x=>x.volume).filter(x=>x>0));
   const pullVolume=median(pull.slice(0,-1).map(x=>x.volume).filter(x=>x>0));
   const healthyPull=priorVolume>0&&pullVolume<=priorVolume*1.4;
   // For a wider correction the swing low must precede the recovery; do not
   // use a distant extreme that was never part of the current pullback.
   const swingIndex=pull.findIndex(x=>low([x],d)===support);
   if(regime.side!==d||d*regime.slope<=.08||d*(f.fast-f.slow)<=a*.10||!valueRetest||!healthyPull||legSize<a*(span===6?1.15:1.5)||!pullback||retreat<a*.60||retreat>a*5.4||
      support<low(leg,d)-a*.20||!regained||body<a*.12||loc<.65||c-support>a*3.6||(span===12&&(swingIndex<2||swingIndex>span-3||c-support<a*1.6)))continue;
   push(CRYPTO_CONTINUATION,d,pull[swingIndex].time,Math.min(c-a*.20,Math.max(support+a*.55,c-a*.50)),support,peak>c+a*.15?peak:null,16,
       [`Crypto tren: impuls dan koreksi ${span} candle menuju area nilai, reclaim tertutup`,'SL di luar swing koreksi aktual; limit pada retracement']);
  }
  // Breakout/retest: require actual previous close outside an established
  // box, then a subsequent touch/hold and a fresh rejection of the old edge.
  for(let j=i-2;j>=i-8;j--){
   const base=bars.slice(j-18,j),edge=high(base,d),floor=low(base,d),width=edge-floor;
   const breakout=bars[j],after=bars.slice(j+1,i+1);
   if(width<a*1.3||width>a*6.0||d*breakout.close<edge+a*.12||closeLoc(breakout,d)<.65||d*(breakout.close-breakout.open)<a*.35)continue;
   const breakoutVol=median(bars.slice(j-20,j).map(x=>x.volume).filter(x=>x>0));
   if(!(breakoutVol>0&&breakout.volume>=breakoutVol*1.12))continue;
   const touch=low(after,d),held=after.every(x=>d*x.close>=edge-a*.30);
   const postRetest=after.slice(0,-1).some(x=>low([x],d)<=edge+a*.42);
   if(!held||!postRetest||touch>edge+a*.42||touch<edge-a*.85||c<edge+a*.28||c>edge+a*1.85||loc<.67||body<a*.15||c<high(after.slice(-3,-1),d)-a*.10)continue;
   const structure=Math.min(touch,edge-a*.22);
   push(CRYPTO_RETEST,d,breakout.time,Math.min(c-a*.25,Math.max(structure+a*.55,edge+a*.18)),structure,null,17,
        ['Crypto breakout: close di luar range dan retest terkonfirmasi','Limit pada batas yang direclaim; bukan entry breakout pertama']);break;
  }
  // Repeated auction edge, separate from a trending leg. Require at least
  // two separated touches, then reject near that edge (range) or below it (sweep).
  const base=bars.slice(i-26,i-3),floor=low(base,d),roof=high(base,d),width=roof-floor;
  const edgeHits=base.map((x,j)=>low([x],d)<=floor+a*.45?j:-1).filter(j=>j>=0);
  const tested=edgeHits.some(x=>edgeHits.some(y=>y-x>=3));
  const recent=bars.slice(i-3,i+1),extreme=low(recent,d);
  const drift=Math.abs(d*(base.at(-1).close-base[0].close));
  const rangeContext=width>=a*2.8&&width<=a*13&&drift<=width*.60&&regime.efficiency<.56;
  if(tested&&rangeContext&&c>=floor+a*.28&&c<=floor+width*.52&&c-extreme<=a*2.8&&loc>=.65&&body>=a*.10&&
     !(regime.state==='trend'&&regime.side===-d&&regime.efficiency>.38)){
    if(extreme>=floor-a*.22&&extreme<=floor+a*.38&&low([b],d)<=floor+a*.65){
      push(CRYPTO_RANGE,d,base[0].time,Math.min(c-a*.16,Math.max(extreme+a*.28,floor+a*.30)),extreme,roof,16,
        ['Crypto range: dua pengujian batas terpisah dan rejection','TP dibatasi sisi lawan range']);
    } else if(extreme<floor-a*.22&&extreme>=floor-a*1.35&&c>=floor+a*.34&&c>=d*p.close+a*.05&&
              (low([b],d)<=extreme+a*.15||c>=high(recent.slice(0,-1),d)-a*.12)){
      push(CRYPTO_SWEEP,d,recent[0].time,Math.min(c-a*.18,Math.max(extreme+a*.36,floor+a*.08)),extreme,roof,18,
        ['Crypto false breakout: sweep batas range dan reclaim tertutup','SL di luar ekstrem sweep; bukan reversal tanpa konfirmasi']);
    }
  }
 }
 return out;
}

/** Higher frame provides context, not blanket directional agreement. A known
 * forceful opposite trend vetoes a range fade; primary confirmation is required
 * where one exists. The secondary frame is optional context only. */
export function cryptoHigherContext({checked,side,own,method}){
 const primary=checked[0],available=checked.filter(x=>x.status==='confirmed'||x.status==='weekly trend');
 const missing=primary&&primary.status==='unavailable';
 const aligned=available.filter(x=>x.trend===side).length;
 const strongOpposition=available.some((x,j)=>x.trend===-side&&x.efficiency>=(j===0?.40:.52));
 const range=cryptoRangeMethod(method);
 const primaryOpp=primary?.trend===-side&&primary.efficiency>=.27;
 const eligible=!missing&&own.status!=="unavailable"&&own.state!=="extreme"&&primary?.state!=="extreme"&&!strongOpposition&&(range ? !primaryOpp : primary?.trend!==-side&&own.trend===side&&(aligned>0||own.efficiency>=.38));
 return {eligible,aligned,range:range&&eligible,emergingTrend:!range&&eligible&&aligned===0,localContinuation:!range&&eligible,checked,reason:eligible?null:missing?'Crypto: timeframe konfirmasi utama tidak tersedia.':'Crypto: struktur atau kondisi volatilitas timeframe tidak mendukung.'};
}

/** Separate crypto price planner: real swing invalidation, fee-aware target,
 * adaptive buffer based on this asset's recent ATR/range ratio. Never widen
 * a stop solely to pass a fee or RR threshold. Entry alternatives are bounded
 * by the actual structure and current closed price. */
export function cryptoPlan({setup,bars,index,tick,costAt,minRR,barrierAt}){
 const d=setup.direction,b=bars[index],r=setup.cryptoRegime,a=r.atr,c=d*b.close,anchor=d*setup.structure;
 const buffer=a*clamp(.36+.15*(r.volScale-1)+.06*Math.min(r.atrPct/.01,2),.28,.60);
 const roundDown=x=>Math.floor(x/tick+1e-8)*tick;
 const roundUp=x=>Math.ceil(x/tick-1e-8)*tick;
 const stop=d===1?roundDown(setup.structure-buffer):roundUp(setup.structure+buffer);
 const rrGoal=1.35;
 const riskCap=clamp(3.5+Math.max(0,r.volScale-1)*.5,3.5,4.0);
 const feeRatio=.40;
 const depth=[d*setup.entry,c-a*.35,c-a*.60,c-a*.85].filter((x,j,xs)=>xs.indexOf(x)===j&&x>anchor+a*.14&&c-x>=a*.12&&c-x<=a*1.65);
 function plan(x){
  const price=Math.round(d*x/tick)*tick,fee=costAt(price),roundTrip=fee.spread+fee.commission;
  const risk=d*(price-stop),riskWithCosts=risk+roundTrip+fee.slippage;
  let barrier=barrierAt(price,a,b.close);
  if(Number.isFinite(setup.rangeRoof)){
   const edge=setup.rangeRoof-d*a*.14;
   barrier=barrier===null?edge:d*Math.min(d*edge,d*barrier);
  }
  const goal=Math.max(rrGoal,minRR+.03);
  const projected=price+d*(riskWithCosts*goal+roundTrip);
  const rawTarget=barrier===null?projected:d*Math.min(d*projected,d*barrier);
  const target=d===1?roundDown(rawTarget):roundUp(rawTarget);
  const netRR=(d*(target-price)-roundTrip)/riskWithCosts;
  return {price,fee,roundTrip,stop,risk,riskWithCosts,barrier,target,netRR,rewardR:goal,fxTarget:null};
 }
 const candidates=depth.map(plan);
 const valid=p=>[p.price,p.stop,p.target].every(x=>Number.isFinite(x)&&x>0)&&p.risk>=a*.65&&p.risk<=a*riskCap&&p.roundTrip+p.fee.slippage<=p.risk*feeRatio&&p.netRR>=minRR&&d*(p.target-b.close)>tick*2;
 // Prefer the structural retest limit; alternative depths are bounded and causal.
 const chosen=candidates.find(valid)||candidates[0]||plan(d*setup.entry);
 return {...chosen,riskCap,feeRatio,qualityIssue:![chosen.price,chosen.stop,chosen.target].every(x=>Number.isFinite(x)&&x>0)?'Crypto: level harga tidak valid.':chosen.risk<a*.65?'Crypto: SL struktur terlalu dekat untuk volatilitas teramati.':c-d*chosen.price>a*1.65?'Crypto: limit terlalu jauh dari retest terkonfirmasi.':null};
}
