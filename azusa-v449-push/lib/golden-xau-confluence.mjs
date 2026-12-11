/** Gold intraday multi-strategy: closed-bar location + trigger, never a
 * naked candle pattern or a Fibonacci ratio on its own. Mirrored BUY/SELL.
 * A method is an alternative setup, not a required vote from every indicator. */
import { rejectionPattern } from './gold-price-action.mjs';
export const GOLD_MULTI_METHODS=Object.freeze(['gold-snd-v433','gold-fibonacci-v433','gold-candle-snr-v433','gold-sweep-reclaim-v433','gold-first-retest-v433','gold-ema-pullback-v433']);
export const goldMultiMethod=m=>GOLD_MULTI_METHODS.includes(m);
const lo=(b,s)=>s===1?b.low:-b.high;
const hi=(b,s)=>s===1?b.high:-b.low;
const close=(b,s)=>s*b.close;
const good=bs=>bs.length>0&&bs.every((b,i)=>b?.closed===true&&(!i||b.time===bs[i-1].end));
const pivot=(bars,j,s)=>lo(bars[j],s)<=lo(bars[j-1],s)&&lo(bars[j],s)<lo(bars[j+1],s);
const ceiling=(bs,s)=>Math.max(...bs.map(b=>hi(b,s)));
const floor=(bs,s)=>Math.min(...bs.map(b=>lo(b,s)));
export function goldCandleTrigger(bars,i,s,a){
 const b=bars[i],p=bars[i-1],q=bars[i-2];
 if(!b||!p||!q||!(a>0)||!good(bars.slice(i-2,i+1)))return null;
 const c=close(b,s),body=s*(b.close-b.open),r=b.high-b.low;
 if(r<.20*a||r>2.5*a||body<.06*a||c-lo(b,s)<.60*r)return null;
 const named=rejectionPattern(bars,i,s,a);if(named)return named;
 if(body>=.20*a&&c>=s*p.open&&c>=close(p,s)+.06*a&&s*(p.open-p.close)>=.15*a)return s===1?'Bullish piercing/reclaim':'Bearish piercing/reclaim';
 if(hi(p,s)<=hi(q,s)&&lo(p,s)>=lo(q,s)&&c>hi(q,s)+.04*a&&body>=.18*a)return 'Inside-bar break';
 if(body>=.12*a&&c-lo(b,s)>=.65*r&&s*b.open-lo(b,s)>=Math.max(.18*a,1.4*body))return s===1?'Bullish pin bar':'Bearish pin bar';
 if(body>=.18*a&&c>=hi(p,s)+.03*a&&c>=close(p,s)+.10*a)return 'Micro structure reclaim';
 return null;
}
export function goldMultiSetups(frame,bars,values,i,extended=false){
 if((!['5m','15m'].includes(frame)&&!extended)||i<54)return [];
 const b=bars[i],p=bars[i-1],a=values[i-1]?.atr;
 if(!(a>0)||!good(bars.slice(i-11,i+1))||bars.slice(i-2,i+1).some(x=>x.high-x.low>2.5*a))return [];
 // Restrict the structural lookback to the current continuous session.
 // An old weekend/session gap must not suppress a fresh local setup for
 // 43 candles; no pivot, impulse, FVG or Fibonacci leg crosses that gap.
 let start=i;
 while(start>i-42&&bars[start-1]?.closed===true&&bars[start].time===bars[start-1].end)start--;
 const out=[];
 for(const s of [1,-1]){
  const c=close(b,s),prev=close(p,s);
  const priorPattern=goldCandleTrigger(bars,i-1,s,a);
  const pattern=goldCandleTrigger(bars,i,s,a) ?? (priorPattern&&c>hi(p,s)+.02*a&&s*(b.close-b.open)>.12*a&&c-lo(b,s)>.60*(b.high-b.low)?`${priorPattern} + follow-through`:null);
  // A confirmed displacement can publish a future limit on its first
  // retest, before a retest occurs. Do not label it as already retested.
  const body=s*(b.close-b.open),range=b.high-b.low;
  const broken=ceiling(bars.slice(i-8,i),s),base=bars.slice(i-3,i);
  const baseLow=floor(base,s),baseHigh=ceiling(base,s);
  if(body>=.55*a&&range<=2.3*a&&c-lo(b,s)>=.72*range&&prev<=broken+.02*a&&c>=broken+.14*a&&c-broken<=.95*a&&
    baseHigh-baseLow<=2.2*a&&lo(b,s)<=broken+.10*a){
    const entry=Math.min(c-.13*a,Math.max(broken+.12*a,c-.38*a));
    const structure=Math.min(lo(b,s),floor(base.slice(-2),s));
    if(entry-structure>=.20*a&&entry-structure<=1.45*a&&entry-broken<=.65*a){
      out.push({method:GOLD_MULTI_METHODS[4],direction:s,entry:s*entry,structure:s*structure,anchor:b.time,patternQuality:12,
        priceAction:{level:s*broken,pivot:s*structure,breakClosedAt:b.end,confirmationClosedAt:b.end,firstRetest:true},
        reasons:['Breakout close melewati struktur delapan candle','Limit retest pertama; belum dianggap fill','SL di luar base breakout']});
    }
  }
  // Independent trend route: two-bar pullback to EMA20 and fresh close
  // back through the preceding body. An exact named candle is optional.
  const f=values[i],old=values[i-5],ema=s*values[i-1]?.fast;
  const pull=bars.slice(i-3,i+1),pivotLow=floor(pull,s);
  if(f?.trend===s&&f.efficiency>=.18&&s*(f.fast-old?.fast)>=.12*a&&
    s*(bars[i-4].close-bars[i-10].close)>=.65*a&&prev<s*bars[i-3].close-.16*a&&
    pivotLow>=ema-.60*a&&pivotLow<=ema+.22*a&&c>=ema+.12*a&&c<=ema+1.25*a&&
    c>=s*p.open+.03*a&&c>=prev+.12*a&&body>=.12*a&&c-lo(b,s)>=.65*range){
      const entry=Math.min(c-.15*a,Math.max(ema+.10*a,c-.40*a));
      if(entry-pivotLow>=.15*a&&entry-pivotLow<=1.2*a&&entry-ema<=.65*a){
        out.push({method:GOLD_MULTI_METHODS[5],direction:s,entry:s*entry,structure:s*pivotLow,anchor:p.time,patternQuality:11,
          priceAction:{level:s*ema,pivot:s*pivotLow,confirmationClosedAt:b.end},
          reasons:['EMA20/50: tren lokal, pullback ke area nilai dan close reclaim','Limit pada koreksi, bukan di ujung impuls']});
      }
  }
  if(!pattern||c<prev+.025*a)continue;
  const tested=Math.min(lo(b,s),lo(p,s)),plans=[];
  const pivots=[];
  for(let j=Math.max(start+1,i-40);j<=i-3;j++)if(pivot(bars,j,s))pivots.push({j,level:lo(bars[j],s)});
  const fvgNear=(level)=>{for(let j=i-2;j>=Math.max(start+2,i-12);j--){const low=hi(bars[j-2],s),high=lo(bars[j],s);if(high-low<.10*a||Math.abs((high+low)/2-level)>.40*a)continue;if(bars.slice(j+1,i).some(x=>lo(x,s)<=low))continue;return (high+low)/2;}return null;};
  function add(method,level,structure,anchor,detail,reason,quality=11){
   // Limit within the observed retest, not on the confirmation close.
   const gap=fvgNear(level);
   const preferred=gap===null?level+.22*a:Math.max(level,Math.min(level+.42*a,gap));
   const entry=Math.min(c-.14*a,Math.max(preferred,c-.52*a));
   if(entry<structure+.12*a||c-entry>1.0*a||c-level>1.35*a||entry-level>.65*a||entry<level-.35*a)return;
   const support=pivots.some(x=>Math.abs(x.level-level)<.28*a);
   const reasons=[reason,pattern,'Limit pada retest teramati, SL di luar struktur',...(gap===null?[]:['FVG lokal selaras']),...(support?['Pivot SNR selaras']:[])];
   plans.push({method,direction:s,entry:s*entry,structure:s*structure,anchor:bars[anchor].time,patternQuality:Math.min(15,quality+Number(support)+Number(gap!==null)),priceAction:{level:s*level,pivot:s*structure,confirmationClosedAt:b.end,pattern,...detail,...(gap===null?{}:{fvg:s*gap})},reasons});
  }
  // Demand/supply: base before an actual displacement close beyond structure.
  // Only the first or a fresh held retest can qualify; broken zones are dead.
  for(let j=i-2;j>=Math.max(start+5,i-28);j--){
   const impulse=bars[j],base=bars[j-1],zlo=lo(base,s),zhi=Math.max(s*base.open,s*base.close);
   if(zhi-zlo>.95*a||base.high-base.low>1.4*a||s*(impulse.close-impulse.open)<.65*a||close(impulse,s)<ceiling(bars.slice(j-5,j),s)+.04*a)continue;
   if(ceiling(bars.slice(j,i-1),s)-zhi<1.15*a||bars.slice(j+1,i+1).some(x=>close(x,s)<zlo-.08*a))continue;
   if(tested>zhi+.25*a||tested<zlo-.22*a||c<zhi+.08*a||c-tested>1.6*a)continue;
   if(bars.slice(j+2,i-2).some(x=>lo(x,s)<=zhi+.05*a))continue;
   add(GOLD_MULTI_METHODS[0],zhi,Math.min(zlo,tested),j-1,{zone:{kind:s===1?'SND demand':'SND supply',low:Math.min(s*zlo,s*zhi),high:Math.max(s*zlo,s*zhi)},displacementClosedAt:impulse.end},'SND: base, displacement dan retest terkonfirmasi',12);break;
  }
  // Fibonacci 38.2-61.8% on a completed directional swing. Confirmed
  // pivot and peak predate the pullback. No ratio picked from future price.
  for(let j=i-3;j>=Math.max(start+4,i-13);j--){
   if(hi(bars[j],s)<hi(bars[j-1],s)||hi(bars[j],s)<=hi(bars[j+1],s))continue;
   const origin=pivots.filter(x=>x.j>=j-24&&x.j<=j-3).sort((x,y)=>x.level-y.level)[0];if(!origin)continue;
   const top=hi(bars[j],s),leg=top-origin.level;
   if(leg<2.0*a||leg>10*a||top<ceiling(bars.slice(origin.j,j),s)||bars.slice(j+1,i+1).some(x=>close(x,s)<origin.level))continue;
   const retr=(top-tested)/leg;
   if(retr<.35||retr>.66||c-tested>1.65*a||floor(bars.slice(j+1,i-1),s)<tested-.15*a)continue;
   const ratio=[.382,.5,.618].sort((x,y)=>Math.abs(x-retr)-Math.abs(y-retr))[0],level=top-ratio*leg;
   if(Math.abs(tested-level)>.32*a||c<level+.08*a)continue;
   const invalidation=tested-.06*a;
   add(GOLD_MULTI_METHODS[1],level,invalidation,j,{fib:{ratio,origin:s*origin.level,peak:s*top},swingClosedAt:bars[j+1].end},'Fibonacci: koreksi swing 38.2-61.8% + rejection',11);break;
  }
  // Candlestick at a repeated SNR level; candle shape alone cannot publish.
  for(const x of [...pivots].reverse()){
   if(i-x.j>28||Math.abs(tested-x.level)>.28*a||c<x.level+.12*a||c-tested>1.6*a)continue;
   const touches=pivots.filter(y=>Math.abs(y.level-x.level)<.27*a&&Math.abs(y.j-x.j)>=3);
   const prominent=ceiling(bars.slice(x.j+1,i-1),s)-x.level>=2*a&&pattern!=='Micro structure reclaim';
   if((!touches.length&&!prominent)||bars.slice(x.j+2,i-1).some(y=>close(y,s)<x.level-.20*a))continue;
   add(GOLD_MULTI_METHODS[2],x.level,Math.min(tested,x.level-.08*a),x.j,{touches:touches.length+1},touches.length?'SNR: dua pivot terpisah + candlestick rejection':'SNR: pivot menonjol + candlestick rejection',11);break;
  }
  // Sweep of an observed pivot with close reclaim; same candle only when
  // its close has a named rejection; otherwise a following micro break.
  for(const x of [...pivots].reverse()){
   const at=lo(b,s)<x.level-.06*a?i:lo(p,s)<x.level-.06*a?i-1:-1;
   if(at<0||x.j>=at-2||tested<x.level-.85*a||c<x.level+.14*a||c-tested>1.65*a||close(bars[at],s)<x.level-.06*a)continue;
   if(bars.slice(x.j+2,at).some(y=>lo(y,s)<x.level-.05*a))continue;
   if(at===i-1&&c<hi(p,s)+.03*a)continue;
   add(GOLD_MULTI_METHODS[3],x.level,tested,at,{sweep:s*x.level,reclaimClosedAt:b.end},'Liquidity sweep: ambil likuiditas pivot lalu close reclaim',12);break;
  }
  out.push(...plans);
 }
 return out;
}

/** Lagging EMA is context. A confirmed local structural break may overcome
 * a recent higher-frame counter break, but not an ongoing strong primary
 * impulse or missing HTF data. */
export function goldMultiHTF(checked,side,own){
 if(!checked.length||checked.some(h=>h.status!=='confirmed'))return false;
 const primary=checked[0];
 if(primary.trend===-side&&primary.efficiency>=.55)return false;
 if(checked.slice(1).some(h=>h.structureSide===-side&&h.efficiency>=.50))return false;
 if((primary.recentStructureSide??primary.structureSide)===-side&&own?.structureSide!==side)return false;
 return true;
}

/** For confirmed local zones the anti-chase distance is measured from that
 * actual tested level, not an unrelated 12-bar extreme. Still reject
 * extension and invalidated retests, including on a delayed live scan. */
export function goldMultiLocationIssue({entry,level,close,side,atr}){
 if(!(atr>0)||![entry,level,close].every(Number.isFinite))return 'Gold multi: lokasi retest belum valid.';
 if(side*(entry-level)>.65*atr+1e-8||side*(entry-level)<-.35*atr-1e-8||side*(close-level)>1.35*atr+1e-8||side*(close-entry)>1.0*atr+1e-8||side*(close-entry)<.09*atr)return 'Gold multi: limit sudah terlalu jauh dari retest lokal.';
 return null;
}
