/** XAU intraday limit accessibility. Only completed, contiguous source candles
 * before publication are used. These are descriptive geometry checks, not a
 * calibrated fill probability. No relaxation of RR, fees or structural stop. */
export function goldLimitReach({bars,index,side,atr}) {
  if (!(atr>0)||![1,-1].includes(side)||index<24) return null;
  const adverse=[];
  for(let j=index-23;j<=index;j++){
    const p=bars[j-1],b=bars[j];
    if(p?.closed!==true||b?.closed!==true||p.end!==b.time)continue;
    adverse.push(Math.max(0,side*(p.close-(side===1?b.low:b.high)))/atr);
  }
  if(adverse.length<16)return null;
  adverse.sort((a,b)=>a-b);
  const median=adverse[Math.floor((adverse.length-1)*.5)];
  const upper=adverse[Math.floor((adverse.length-1)*.75)];
  return {preferredDepth:Math.max(.18,Math.min(.65,median)),maxDepth:Math.max(.65,Math.min(1.25,upper)),samples:adverse.length};
}
export function goldLimitGeometry({close,entry,target,side,atr,reach}){
  if(!(atr>0)||!reach)return null;
  const depth=side*(close-entry)/atr,room=side*(target-close)/atr;
  if(depth>Math.max(1.1,reach.maxDepth)&&room<.35)return 'Gold: limit terlalu jauh terhadap retracement lokal yang teramati.';
  if(depth>.80 && room<.12)return 'Gold: target terlalu dekat dibanding jarak retracement limit; setup sudah terlambat.';
  return null;
}

/** A new pattern name is not a new opportunity if it reuses the same
 * unfilled zone and old decision. Allow a genuinely fresh closed setup.
 * Existing ledger records and terminal outcomes are never changed. */
export function goldM5ReofferIssue(signals,signal){
  if(signal.market!=="XAUUSD"||signal.timeframe!=="5m"||!(signal.atr>0))return null;
  const confirmation=signal.confirmationClosedAt??signal.triggerClosedAt??signal.sourceClosedAt;
  if(!Number.isFinite(confirmation)||!Number.isFinite(signal.createdAt))return null;
  const repeated=signals.some(old=>old.market===signal.market&&old.timeframe===signal.timeframe&&old.side===signal.side&&
    ["cancelled","expired"].includes(old.status)&&!Number.isFinite(old.filledAt)&&Number.isFinite(old.resolvedAt)&&
    old.resolvedAt<=signal.createdAt&&old.resolvedAt>=signal.createdAt-1800&&confirmation<=old.resolvedAt&&
    Math.abs(old.entry-signal.entry)<=Math.max(signal.tick*2,signal.atr*.30)&&Math.abs(old.sl-signal.sl)<=signal.atr*.50);
  return repeated?"Gold M5: zona limit yang batal belum memiliki konfirmasi baru; jangan terbitkan ulang setup lama.":null;
}
