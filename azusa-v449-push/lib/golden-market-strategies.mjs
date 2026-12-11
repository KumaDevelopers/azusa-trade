/** Market-specific closed-bar routes. No outcome or future data used. */
export const GOLD_SWING_PULLBACK = 'gold-swing-pullback';
export const GOLD_CHANNEL = 'gold-channel-reclaim';
export const GOLD_SWING_RANGE = 'gold-swing-range';
export const FX_PULLBACK = 'forex-session-pullback';
export const FX_RANGE = 'forex-range-reclaim';
export const CRYPTO_PULLBACK = 'crypto-volume-pullback';
export const CRYPTO_BREAK = 'crypto-compression-break';
export const GOLD_TREND = 'gold-directional-retest';
export const GOLD_CORRECTION = 'gold-channel-correction';
export const FX_TREND = 'forex-trend-reclaim';
export const CRYPTO_TREND = 'crypto-vwap-retest';
export const CRYPTO_RETEST = 'crypto-confirmed-breakout-retest';
export const marketProfile = market => market.id === 'XAUUSD' ? 'gold' : market.category === 'Crypto' ? 'crypto' : market.category === 'Forex' ? 'forex' : 'other';
export const separateRoute = method => [GOLD_SWING_PULLBACK,GOLD_SWING_RANGE,GOLD_CHANNEL,FX_PULLBACK,FX_RANGE,CRYPTO_PULLBACK,CRYPTO_BREAK,GOLD_TREND,FX_TREND,CRYPTO_TREND,GOLD_CORRECTION,CRYPTO_RETEST].includes(method);
export const rangeProfileRoute = method => method === FX_RANGE || method === GOLD_SWING_RANGE;
const high = (bars,side) => Math.max(...bars.map(b=>side===1?b.high:-b.low));
const low = (bars,side) => Math.min(...bars.map(b=>side===1?b.low:-b.high));
const signed = (b,side) => side*b.close;
const periodOk = (recent,period,profile) => recent.every((b,j)=>{
  if(!j || b.time===recent[j-1].end) return true;
  const prev=recent[j-1];
  // Session-close gaps on higher FX/metals charts are allowed only across a
  // normal weekend or a daily maintenance break, never an arbitrary missing week.
  if(profile==='crypto'||period<3600||b.time<prev.end) return false;
  const gap=b.time-prev.end,day=new Date(prev.end*1000).getUTCDay();
  return gap<=3600 || ((day===5||day===6||day===0)&&gap<=3*86400);
});
export function marketSpecificSetups(profile,frame,bars,values,index,period){
  if(index<54)return [];
  const b=bars[index],p=bars[index-1],f=values[index],atr=values[index-1]?.atr;
  if(!(atr>0)||!['gold','forex','crypto'].includes(profile))return [];
  const recent=bars.slice(index-9,index+1);
  if(!periodOk(recent,period,profile)||recent.slice(-4).some((c,j)=>c.high-c.low>values[index-4+j].atr*2.8))return [];
  const out=[],range=b.high-b.low;
  if(range<atr*.2||range>atr*2.3)return out;
  for(const side of [1,-1]){
    const close=side*b.close,priorClose=side*p.close,edge=low([b],side),body=side*(b.close-b.open);
    const rejection=(close-edge)/range;
    const swing=bars.slice(index-4,index+1),bottom=low(swing,side);
    const leg=side*(bars[index-5].close-bars[index-12].close);
    const adverse=bars.slice(index-5,index).some((c,j)=>j>0&&side*(c.close-bars[index-6+j].close)<-atr*.12);
    const pullback=side*(f.fast)-bottom;
    const volumeRatio=f.averageVolume&&Number.isFinite(b.volume)?b.volume/f.averageVolume:null;
    const trend=f.trend===side && side*(f.fast-f.slow)>atr*.08 && f.efficiency>=.18;
    const resume=trend&&leg>=atr*.45&&adverse&&pullback>=-atr*.20&&pullback<=atr*2.1&&body>=atr*.16&&rejection>=.62&&close>priorClose+atr*.06&&close>side*f.fast&&close-side*f.fast<=atr*2&&close-bottom<=atr*2.2;
    // Gold higher TF: a measured pullback into the EMA band and rejection of a
    // local swing, without requiring a fresh ten-candle breakout.
    if(profile==='gold'&&frame!=='5m'&&resume&&side*(p.close-bars[index-2].close)>atr*.05&&close>high(bars.slice(index-3,index),side)-atr*.05){
      const entry=Math.max(bottom+atr*.18,close-atr*.28);
      out.push({method:GOLD_SWING_PULLBACK,direction:side,entry:side*entry,structure:side*bottom,anchor:p.time,patternQuality:10,reasons:['Pullback Gold ke band tren','Close rejection mengonfirmasi kelanjutan','Limit dangkal, SL di luar swing']});
    }
    // Break of a short compression channel; allow an emerging trend only when
    // the source EMA and the actual close confirm the direction of the break.
    if(profile==='gold'&&frame!=='5m'){
      const base=bars.slice(index-7,index),roof=high(base,side),floor=low(base,side),width=roof-floor;
      const baseDrift=Math.abs(base.at(-1).close-base[0].close);
      const prematureBreak=base.slice(3).some((c,j)=>signed(c,side)>high(base.slice(0,j+3),side)+atr*.06);
      if(!prematureBreak&&baseDrift<=atr*.40&&width>=atr*.6&&width<=atr*2.4&&body>=atr*.38&&rejection>=.72&&close-roof>=atr*.08&&close-roof<=atr*1.05&&close>side*f.fast&&side*(f.fast-values[index-3].fast)>atr*.06&&f.trend!==-side){
        out.push({method:GOLD_CHANNEL,direction:side,entry:side*(roof+atr*.05),structure:side*floor,anchor:p.time,patternQuality:11,reasons:['Gold: compression channel ditembus','Momentum dan close searah','Limit retest channel']});
      }
    }
    if(profile==='forex'||(profile==='gold'&&frame!=='5m')){
      if(profile==='forex'&&resume&&close>high(bars.slice(index-3,index),side)){
        const entry=Math.max(bottom+atr*.18,close-atr*.30);
        out.push({method:FX_PULLBACK,direction:side,entry:side*entry,structure:side*bottom,anchor:p.time,patternQuality:10,reasons:['Forex: pullback terukur ke band EMA','Momentum kembali searah tren','Limit retracement dengan biaya diperhitungkan']});
      }
      // Mean reversion only when local directional efficiency is low. Two
      // separated probes of a range edge and a close away from that edge.
      const history=bars.slice(index-19,index+1),floor=low(history,side),roof=high(history,side),width=roof-floor;
      if(f.efficiency<=.32&&f.trend!==-side&&width>=atr*2.4&&width<=atr*7&&edge<=floor+atr*.30&&close>=floor+atr*.35&&close<=floor+width*.45&&rejection>=.68&&body>=atr*.10&&periodOk(history,period,profile)){
        const hits=[];history.slice(0,-3).forEach((c,j)=>{if(low([c],side)<=floor+atr*.35&&signed(c,side)>=floor+atr*.15&&(!hits.length||j-hits.at(-1)>=3))hits.push(j);});
        if(hits.length>=2)out.push({method:profile==='gold'?GOLD_SWING_RANGE:FX_RANGE,direction:side,entry:side*Math.min(close-atr*.18,floor+atr*.30),structure:side*floor,rangeRoof:side*roof,anchor:b.time,patternQuality:11,reasons:[`${profile==='gold'?'Gold swing':'Forex'}: tes berulang batas range`,'Rejection tertutup dengan efisiensi tren rendah','Target sebelum batas range lawan']});
      }
    }
    // Distinct continuation triggers; all depend only on closed bars. Gold
    // uses a short price channel, FX uses the EMA band, crypto uses rolling
    // volume-weighted typical price (not broker tick volume).
    const last6=bars.slice(index-5,index+1);
    const min6=low(last6,side);
    const micro=side*(b.close-bars[index-3].close);
    const trendShift=side*(f.fast-values[index-4].fast)>atr*.10 && side*(b.close-f.fast)>0;
    const resumeClose=body>=atr*.12 && rejection>=.62 && close>priorClose+atr*.08 && micro>=atr*.25;
    const pullbackSeen=last6.slice(1,-1).some((c,j)=>side*(c.close-last6[j].close)<-atr*.12);
    const priorLeg=side*(bars[index-5].close-bars[index-12].close);
    const space=close-min6;
    if(profile==='gold'&&frame!=='5m'&&trendShift&&resumeClose&&pullbackSeen&&priorLeg>=atr*.35&&space>=atr*.45&&space<=atr*2.6&&f.efficiency>=.18&&close>=high(last6.slice(-3,-1),side)-atr*.10){
      out.push({method:GOLD_TREND,direction:side,entry:side*Math.max(min6+atr*.25,close-atr*.43),structure:side*min6,anchor:p.time,patternQuality:11,reasons:['Gold: kelanjutan channel harga setelah pullback','Momentum lokal terkonfirmasi','Limit di atas/bawah swing teramati']});
    }
    // Gold corrective leg: confirmed displacement out of a short channel,
    // with an independent short-horizon slope. It can trade a correction to
    // a broader trend only after a local structural break, not a blind bounce.
    if(profile==='gold'&&frame!=='5m'){
      const past=bars.slice(index-5,index),roof=high(past.slice(-3),side),floor=low(past,side);
      const mean=(xs)=>xs.reduce((acc,c)=>acc+c.close,0)/xs.length;
      const shortMean=mean(bars.slice(index-7,index+1)),oldMean=mean(bars.slice(index-10,index-2));
      const shortSlope=side*(shortMean-oldMean),drift=side*(b.close-bars[index-5].close);
      const two=side*(b.close-bars[index-2].close);
      if(shortSlope>=atr*.12&&close>side*shortMean&&drift>=atr*.6&&two>=atr*.35&&body>=atr*.22&&rejection>=.65&&close-roof>=atr*.025&&close-roof<=atr*1.2&&close-floor<=atr*3.0){
        const stopAnchor=low(bars.slice(index-2,index+1),side);
        const entry=Math.min(close-atr*.18,Math.max(roof,close-atr*.42));
        if(entry-stopAnchor>=atr*.15)out.push({method:GOLD_CORRECTION,direction:side,entry:side*entry,structure:side*stopAnchor,anchor:b.time,patternQuality:11,reasons:['Gold: channel mikro ditembus secara terkonfirmasi','Slope harga pendek dan displacement searah','Limit pada retest level, SL di luar tiga candle']});
      }
    }
    if(profile==='forex'&&trendShift&&resumeClose&&pullbackSeen&&priorLeg>=atr*.20&&space>=atr*.45&&space<=atr*2.6&&f.efficiency>=.16&&close>=high(last6.slice(-3,-1),side)-atr*.12&&side*f.fast-min6>=-atr*.20){
      out.push({method:FX_TREND,direction:side,entry:side*Math.max(min6+atr*.20,close-atr*.50),structure:side*min6,anchor:p.time,patternQuality:11,reasons:['Forex: reclaim band EMA setelah pullback','Momentum close mengonfirmasi arah','Limit dengan buffer volatilitas']});
    }
    if(profile==='crypto'){
      // Volume is observed exchange participation, not an assumed FX volume.
      if(volumeRatio===null||volumeRatio<.9)continue;
      if(resume&&f.efficiency>=.24&&volumeRatio>=1.05){
        const entry=Math.max(bottom+atr*.20,close-atr*.32);
        out.push({method:CRYPTO_PULLBACK,direction:side,entry:side*entry,structure:side*bottom,anchor:p.time,patternQuality:11,reasons:['Crypto: pullback tren dengan volume konfirmasi','Limit setelah resumption','SL struktural dan biaya exchange']});
      }
      const vw=bars.slice(index-20,index).filter(c=>Number.isFinite(c.volume)&&c.volume>0);
      const vtot=vw.reduce((a,c)=>a+c.volume,0),vwap=vtot>0?vw.reduce((a,c)=>a+c.volume*(c.high+c.low+c.close)/3,0)/vtot:null;
      if(vw.length===20&&vwap!==null&&trendShift&&resumeClose&&pullbackSeen&&priorLeg>=atr*.25&&space>=atr*.45&&space<=atr*2.6&&f.efficiency>=.20&&volumeRatio>=1.0&&close>side*vwap&&min6<=side*vwap+atr*.45&&close>=high(last6.slice(-3,-1),side)-atr*.10){
        out.push({method:CRYPTO_TREND,direction:side,entry:side*Math.max(min6+atr*.20,close-atr*.45),structure:side*min6,anchor:p.time,patternQuality:11,reasons:['Crypto: rolling VWAP dari volume exchange','Pullback dan momentum terkonfirmasi','Limit retracement, tidak mengejar impuls']});
      }
      // A compression break must survive a later test to qualify for this
      // additional route. Confirm volume on the breakout, not the retest.
      for(let k=index-1;k>=index-5;k--){
        const br=bars[k],bf=values[k],ba=values[k-1].atr,box=bars.slice(k-7,k);
        const roof=high(box,side),floor=low(box,side),width=roof-floor;
        if(!bf.averageVolume||br.volume<bf.averageVolume*1.15||side*(br.close-br.open)<ba*.40||side*br.close<roof+ba*.08||width<ba*.5||width>ba*3)continue;
        const following=bars.slice(k+1,index+1),test=low(following,side);
        if(!following.every(c=>side*c.close>=roof-ba*.05)||test<roof-ba*.55||test>roof+ba*.40||!resumeClose||close-roof>atr*1.5||!trendShift)continue;
        out.push({method:CRYPTO_RETEST,direction:side,entry:side*Math.min(close-atr*.15,roof+atr*.12),structure:side*Math.min(test,roof-atr*.45),anchor:br.time,patternQuality:12,reasons:['Crypto: breakout dengan volume exchange','Retest setelah candle breakout bertahan','Limit di level yang diuji kembali']});break;
      }
      const base=bars.slice(index-7,index-1),roof=high(base,side),floor=low(base,side);
      const width=roof-floor;
      if(trend&&f.efficiency>=.20&&volumeRatio>=1.15&&width>=atr*.4&&width<=atr*2.8&&body>=atr*.30&&rejection>=.70&&close-roof>=atr*.08&&close-roof<=atr*1.15&&priorClose<=roof+atr*.20){
        out.push({method:CRYPTO_BREAK,direction:side,entry:side*(roof+atr*.04),structure:side*floor,anchor:p.time,patternQuality:11,reasons:['Crypto: compression breakout dengan volume','Close terkonfirmasi di luar base','Limit retest base, bukan market chase']});
      }
    }
  }
  return out;
}
/** Avoid a repeated range entry while the latest closed candles drive strongly
 * toward its invalidation. Confirm the new pivot is still holding. */
export function rotationPressureIssue(bars,values,index,setup){
  const atr=values[index-1]?.atr,side=setup.direction,b=bars[index],f=values[index];
  if(!(atr>0))return 'ATR tidak siap.';
  const recent=bars.slice(index-3,index+1);
  // A range fade is not valid during an opposite multi-candle impulse, even
  // when the longer EMA trend still points in the intended direction.
  const impulse=bars[index-6];
  const adverseCloses=bars.slice(Math.max(0,index-5),index+1).filter((c,j,a)=>{const prev=j?a[j-1]:impulse;return prev&&side*(c.close-prev.close)<-atr*.03;}).length;
  if(impulse&&adverseCloses>=4&&side*(b.close-impulse.close)<-atr*1.35)return 'Impuls enam candle melawan arah rotasi; tunggu stabilisasi.';
  const adverse=side*(b.close-recent[0].close)<-atr*.55;
  const consecutive=recent.slice(1).every((c,j)=>side*(c.close-recent[j].close)<0);
  if((f.trend===-side&&f.efficiency>=.30&&adverse)||consecutive)return 'Tekanan arah lawan masih berlanjut pada batas range.';
  const pivot=bars.find(c=>c.time===setup.anchor);
  if(pivot&&side*(b.close-pivot.close)<-atr*.30)return 'Pantulan pivot kehilangan momentum sebelum limit terbit.';
  return null;
}
