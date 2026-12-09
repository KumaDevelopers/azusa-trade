/** Gold M5 local S/R. Decisions use only closed, contiguous observed bars.
 * Higher-timeframe EMA is context, not a veto on a confirmed local reversal.
 * A broken level must be observed before the retest; no hindsight fill. */
export const GOLD_SNR_FLIP='gold-snr-flip-v432';
export const GOLD_SNR_CONT='gold-snr-continuation-v432';
export const GOLD_SNR_BREAK='gold-snr-break-v432';
export const GOLD_SNR_RECLAIM='gold-snr-reclaim-v432';
export const goldSNRMethod=m=>m===GOLD_SNR_FLIP||m===GOLD_SNR_RECLAIM||m===GOLD_SNR_BREAK||m===GOLD_SNR_CONT;
const lower=(b,s)=>s===1?b.low:-b.high;
const upper=(b,s)=>s===1?b.high:-b.low;
const c=(b,s)=>s*b.close;
const contiguous=bars=>bars.every((b,j)=>b?.closed===true&&(!j||b.time===bars[j-1].end));

export function goldSNRSetups(frame,bars,values,i,extended=false){
 if((frame!=='5m'&&!extended)||i<54)return [];
 const b=bars[i],p=bars[i-1],a=values[i-1]?.atr;
 if(!(a>0)||!contiguous(bars.slice(i-8,i+1)))return [];
 if(b.high-b.low>2.5*a)return [];
 const first=Math.max(2,i-72),out=[];
 for(const s of [1,-1]){
  const close=c(b,s),previous=c(p,s),body=s*(b.close-b.open),range=b.high-b.low;
  // A rejection/reclaim must actually close away from the tested level.
  if(range<.18*a||body<.18*a||close-previous<.08*a||close-lower(b,s)<.58*range)continue;
  const pivots=[],supports=[];
  for(let j=first;j<=i-3;j++){
   const x=bars[j];
   if(!contiguous(bars.slice(j-1,j+2)))continue;
   if(upper(x,s)>=upper(bars[j-1],s)&&upper(x,s)>upper(bars[j+1],s))pivots.push({j,level:upper(x,s)});
   if(lower(x,s)<=lower(bars[j-1],s)&&lower(x,s)<lower(bars[j+1],s))supports.push({j,level:lower(x,s)});
  }
  const plans=[];
  // Fresh break-and-retest continuation: require a visible directional leg,
  // then an actual pullback that holds above a short-term broken pivot.
  // This route does not wait for an EMA50 turn or enter at an old range edge.
  for(let j=i-2;j>=i-6;j--){
   const level=Math.max(...bars.slice(j-6,j).map(x=>upper(x,s))),br=bars[j];
   if(c(br,s)<level+.10*a||s*(br.close-br.open)<.30*a)continue;
   const leg=bars.slice(j+1,i+1);
   if(leg.some(x=>c(x,s)<level-.15*a))continue;
   const min=Math.min(...leg.map(x=>lower(x,s)));
   const max=Math.max(upper(br,s),...leg.map(x=>upper(x,s)));
   if(max-level<.75*a||min>level+.65*a||min<level-.45*a||close<level+.25*a||close-min>1.65*a)continue;
   if(close<previous+.10*a||close<s*p.open+.03*a)continue;
   const entry=Math.min(close-.20*a,Math.max(level+.20*a,Math.min(close-.28*a,min+.65*a)));
   const structure=Math.min(min,level-.10*a);
   if(entry-structure<.15*a)continue;
   plans.push({method:GOLD_SNR_CONT,direction:s,entry:s*entry,structure:s*structure,anchor:br.time,patternQuality:12,
     priceAction:{level:s*level,pivot:s*structure,breakClosedAt:br.end,confirmationClosedAt:b.end},
     reasons:['Gold SNR: impuls, break struktur lokal dan retest bertahan','Limit dangkal pada base yang diuji'],rank:5.5-(close-entry)/a});break;
  }
  for(const pivot of [...pivots,...supports]){
   const level=pivot.level,near=.30*a;
   const resistance=pivots.filter(x=>Math.abs(x.level-level)<=near&&x.j<=i-3);
   const support=supports.filter(x=>Math.abs(x.level-level)<=near&&x.j<=i-3);
   // Publish a limit for the first retest as soon as the break itself is
   // confirmed on a close. Do not wait for price to bounce and then try to
   // enter the same historical touch. Require a meaningful prior level.
   const separateResistance=resistance.some((x,k)=>resistance.slice(k+1).some(y=>y.j-x.j>=3));
   const recentHigh=Math.max(...bars.slice(i-5,i).map(x=>upper(x,s)));
   if(separateResistance&&previous<=level+.06*a&&close>=level+.14*a&&close<=level+.90*a&&
     close>=recentHigh+.02*a&&body>=.25*a&&close-lower(b,s)>=.65*range){
    const entry=Math.min(close-.13*a,level+.26*a);
    const structure=Math.min(level-.12*a,lower(b,s),lower(p,s));
    if(entry-structure>=.12*a&&entry-structure<=1.35*a){
     plans.push({method:GOLD_SNR_BREAK,direction:s,entry:s*entry,structure:s*structure,anchor:b.time,patternQuality:12,
      priceAction:{level:s*level,pivot:s*structure,breakClosedAt:b.end,confirmationClosedAt:b.end},
      reasons:['Gold SNR: close menembus resistance/support yang telah diuji terpisah','Limit untuk retest pertama setelah break; bukan fill historis'],rank:5-Math.abs(close-level)/a});
    }
   }
   // Use the current or preceding candle as the latest test, not a future wick.
   const test=lower(b,s)<=level+near?i:lower(p,s)<=level+near?i-1:-1;
   if(test<0||close<level+.15*a||close>level+1.30*a)continue;
   const extremum=Math.min(...bars.slice(test,i+1).map(x=>lower(x,s)));
   if(extremum<level-.65*a||close-extremum>1.85*a||c(bars[test],s)<level-.12*a)continue;
   if(test===i-1&&lower(b,s)<lower(p,s)-.12*a)continue;
   // Require separated observations for a level, or a prominent isolated
   // pivot with a subsequent verified break and held retest.
   let broken=-1;
   if(resistance.length){
    for(let j=Math.max(first+1,resistance[0].j+2);j<test;j++){
     if(!contiguous(bars.slice(j-1,j+1)))continue;
     if(c(bars[j-1],s)<=level+.04*a&&c(bars[j],s)>=level+.12*a&&s*(bars[j].close-bars[j].open)>.12*a)broken=j;
    }
   }
   const priorResistance=broken>=0&&resistance.some(x=>x.j<broken-1);
   const separatedSupport=support.some((x,k)=>support.slice(k+1).some(y=>y.j-x.j>=3));
   const heldAfterBreak=priorResistance&&contiguous(bars.slice(broken,test+1))&&bars.slice(broken,test+1).every(x=>c(x,s)>=level-.25*a);
   const displaced=priorResistance&&Math.max(...bars.slice(broken,test).map(x=>upper(x,s)))-level>=1.4*a;
   const firstRetest=priorResistance&&!bars.slice(broken+2,Math.max(broken+2,test-1)).some(x=>lower(x,s)<=level+near);
   const flip=heldAfterBreak&&displaced&&resistance.length>=2&&(broken>=i-12||firstRetest||support.some(x=>x.j>broken));
   const recentRange=bars.slice(i-15,i+1),floor=Math.min(...recentRange.map(x=>lower(x,s))),roof=Math.max(...recentRange.map(x=>upper(x,s)));
   const reclaim=separatedSupport&&support.at(-1).j>=i-24&&level<=floor+.25*(roof-floor)&&close>=s*p.open+.03*a;
   if(flip&&!reclaim&&broken<i-12&&!firstRetest)continue;
   if(!flip&&!reclaim)continue;
   // No repeated fade of a level that is still being broken on closes.
   if(c(p,s)<level-.20*a||s*(b.close-bars[i-3].close)<-.75*a)continue;
   // Trade near the actual retest, not at the bottom of an old impulse.
   const entry=Math.min(close-.16*a,level+.55*a,Math.max(level+.08*a,close-.45*a));
   const structure=Math.min(extremum,level-.10*a);
   if(entry-structure<.15*a||close-entry>1.15*a)continue;
   const method=flip?GOLD_SNR_FLIP:GOLD_SNR_RECLAIM;
   plans.push({method,direction:s,entry:s*entry,structure:s*structure,anchor:bars[test].time,patternQuality:11,
     priceAction:{level:s*level,pivot:s*structure,breakClosedAt:flip?bars[broken].end:null,retestClosedAt:bars[test].end,confirmationClosedAt:b.end},
     reasons:[flip?'Gold SNR: resistance/support ditembus pada close dan diuji kembali':'Gold SNR: batas lokal diuji terpisah dan direclaim pada close','Limit di area retest, SL di luar invalidasi lokal'],
     rank:Number(flip)*2+Math.min(3,resistance.length)+Math.min(3,support.length)-Math.abs(close-level)/a});
  }
  plans.sort((a,b)=>b.rank-a.rank);
  if(plans.length){const {rank,...plan}=plans[0];out.push(plan);}
 }
 return out;
}
/** Require fresh context, but allow local reversal against a lagging EMA.
 * A recent primary adverse break is different from an old trend. Keep the last two closed primary structures; a neutral EMA candle alone does not erase a break. */
export function goldSNRHTF(checked,side){
 return checked.length>0&&checked.every(x=>x.status==='confirmed')&&
  !checked.some((h,j)=>(j===0?(h.recentStructureSide??h.structureSide)===-side:h.structureSide===-side&&h.efficiency>=.45));
}
export function goldSNRStillHeld(signal,bars,index){
 const level=signal.priceAction?.level;
 if(!Number.isFinite(level)||index<0)return false;
 const side=signal.side==='buy'?1:-1;
 return bars.slice(0,index+1).filter(b=>b.end>signal.sourceClosedAt).every(b=>side*(b.close-level)>=-.20*signal.atr);
}
