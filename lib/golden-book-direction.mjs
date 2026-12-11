import { frames, validBar } from './instruments.mjs';
import { goldDirectionPressure } from './golden-gold-direction-v443.mjs';
import { effectiveGoldenStop } from './golden-xau-trailing.mjs';

const open = s => s.market === 'XAUUSD' && !s.reverseAtActivation && ['active','pending'].includes(s.status);
const dir = s => s.side === 'buy' ? 1 : -1;
const clean = n => Number(n.toFixed(8));
const fee = (s,k) => Math.max(0,Number(s.costs?.[k])||0);
const rows = (live,replay) => [...live,...replay].filter(open);
export function goldBookConflictFrames(live=[],replay=[]) {
  const sides = new Map();
  for(const s of rows(live,replay)) {
    if(!sides.has(s.timeframe)) sides.set(s.timeframe,new Set());
    sides.get(s.timeframe).add(s.side);
  }
  return [...sides].filter(([,s])=>s.size>1).map(([tf])=>tf);
}
// Unconfirmed opposing virtual positions remain in the ledgers, not as
// actionable chart directions. Never relabel an unverified fill as a loss.
export function goldBookVisible(signals, blockedFrames=[]) {
  return signals.filter(s=>!open(s)||!blockedFrames.includes(s.timeframe));
}
function feedBars(feeds,tf,at) {
  const feed=feeds[tf], period=frames[tf];
  if(!feed||feed.error||!period||!Number.isFinite(feed.checkedAt)||feed.checkedAt>at+1||at-feed.checkedAt>period+90)return [];
  return (feed.bars??[]).map(b=>({...b,end:b.end??b.time+period}))
    .filter(b=>validBar(b)&&b.low>0&&b.end-b.time===period&&b.time<=at)
    .sort((a,b)=>a.time-b.time);
}
function closed(feeds,tf,at) {
  return feedBars(feeds,tf,at).filter(b=>b.closed===true&&b.end<=at&&b.end<=feeds[tf].checkedAt);
}
// Same-TF evidence, not the score of the original setup or the mode label.
// Eight contiguous closed candles, existing structural-pressure method,
// plus a confirmed directional leg (two higher/lower closes and swing lows/highs).
function sourceDominance(feeds,tf,at) {
  const bars=closed(feeds,tf,at).slice(-30), last=bars.at(-1);
  if(bars.length<14||at-last.end>frames[tf]||!bars.slice(-8).every((b,i,a)=>!i||b.time===a[i-1].end))return null;
  let atr=0;
  const values=bars.map((b,i)=>{
    const prev=bars[i-1]?.close??b.open;
    const tr=Math.max(b.high-b.low,Math.abs(b.high-prev),Math.abs(b.low-prev));
    atr=i?atr+(tr-atr)/14:tr;
    return {atr};
  });
  const scale=values.at(-2).atr;
  if(!(scale>0))return null;
  let side=goldDirectionPressure(bars,values,bars.length-1);
  if(!side) {
    const a=bars.at(-3),b=bars.at(-2),c=last;
    const prior=bars.slice(-8,-3);
    const edgeUp=Math.max(...prior.map(r=>r.high)),edgeDown=Math.min(...prior.map(r=>r.low));
    if(b.close>a.close&&c.close>b.close&&b.low>=a.low&&c.low>=b.low&&c.close-a.close>=.6*scale&&c.close>edgeUp+.03*scale)side=1;
    if(b.close<a.close&&c.close<b.close&&b.high<=a.high&&c.high<=b.high&&a.close-c.close>=.6*scale&&c.close<edgeDown-.03*scale)side=-1;
  }
  return side?{side:side===1?'buy':'sell',at:last.end,timeframe:tf}:null;
}
// Only M5 conflicts can use faster M1 confirmation. A new directional
// breakout must be observed twice AFTER the last closed M5. Neither a
// single wick nor the future TP/SL outcome determines which side wins.
function freshM1Switch(feeds,at) {
  const m5=closed(feeds,'5m',at).at(-1);
  const bars=closed(feeds,'1m',at).slice(-15), last=bars.at(-1);
  if(!m5||at-m5.end>300||bars.length<15||!last||at-last.end>75||
    at-feeds['1m'].checkedAt>60||!bars.every((b,i)=>!i||b.time===bars[i-1].end))return null;
  const a=bars.at(-2),b=last;
  if(a.time<m5.end||b.end<=m5.end)return null;
  const base=bars.slice(-7,-2);
  const tr=bars.slice(1,-2).map((r,i)=>Math.max(r.high-r.low,Math.abs(r.high-bars[i].close),Math.abs(r.low-bars[i].close)));
  const scale=tr.reduce((x,y)=>x+y,0)/tr.length;
  if(!(scale>0))return null;
  for(const side of [1,-1]) {
    const edge=Math.max(...base.map(r=>side===1?r.high:-r.low));
    const start=side*a.close,end=side*b.close;
    const floors=[a,b].map(r=>side===1?r.low:-r.high);
    if(start>edge+.05*scale&&end>start+.10*scale&&end-edge>=.35*scale&&
      floors[1]>=floors[0]-.10*scale&&side*(b.close-m5.close)>=.35*scale&&
      side*(a.close-a.open)>0&&side*(b.close-b.open)>0)
      return {side:side===1?'buy':'sell',at:b.end,timeframe:'1m'};
  }
  return null;
}
export function goldBookDominance(feeds,tf,at) {
  return (tf==='5m'?freshM1Switch(feeds,at):null)??sourceDominance(feeds,tf,at);
}
function boundaryTouched(s,b) {
  if(s.status==='pending')return dir(s)===1?b.low<=s.entry:b.high>=s.entry;
  const stop=effectiveGoldenStop(s);
  return dir(s)===1?b.low<=stop||b.high>=s.tp:b.high>=stop||b.low<=s.tp;
}
function resolve(s,winner,evidence,feeds,at) {
  if(at<Math.max(s.createdAt,winner.createdAt))return null;
  const reversed=s.timeframe==='5m';
  const detail=reversed
    ? `Konflik arah M5 REVERSE: analisis ${evidence.side.toUpperCase()} dominan pada candle ${evidence.timeframe.toUpperCase()} tertutup; pertahankan ${winner.side.toUpperCase()}.`
    : `Konflik arah ${s.timeframe.toUpperCase()}: ${winner.side.toUpperCase()} dominan pada candle ${evidence.timeframe.toUpperCase()} tertutup.`;
  const opponent={signalId:winner.id,timeframe:winner.timeframe,side:winner.side,confirmedAt:evidence.at,policy:reversed?"same-timeframe-cross-book-reverse-v451":"same-timeframe-cross-book-v450",rawDominance:evidence.side,confirmationTimeframe:evidence.timeframe,winnerMode:winner.mode};
  if(s.status==='pending'&&!Number.isFinite(s.filledAt)&&at<=(s.validFrom??s.createdAt))return {...s,status:'cancelled',cancelledAt:at,resolvedAt:at,lastEvaluatedAt:at,conflictExit:opponent,resolution:`${detail} Limit belum berlaku, dibatalkan.`};
  const cursor=s.lastEvaluatedAt;
  if(!Number.isFinite(cursor)||cursor<s.createdAt||cursor>at)return null;
  // A verified finer timeline may bring the SIM cursor up to the current
  // price; do not pretend a stale M5 close is an M1 observation.
  const fine=['1m','5m'].flatMap(tf=>{
    const bars=closed(feeds,tf,at), tail=bars.filter(b=>b.end>cursor);
    if(tail.length && (tail[0].time!==cursor || tail.some((b,i)=>i&&b.time!==tail[i-1].end) || tail.some(b=>boundaryTouched(s,b))))return [];
    const bar=tail.at(-1)??bars.find(b=>b.end===cursor);
    return bar&&bar.end>=Math.max(evidence.at,winner.createdAt,s.createdAt)&&at-bar.end<=frames[tf]?[{tf,bar}]:[];
  }).sort((a,b)=>b.bar.end-a.bar.end||frames[a.tf]-frames[b.tf]);
  const observed=fine[0];
  if(!observed)return null;
  // No inferred execution if a later/finer closed or forming bar could have
  // touched a boundary. Normal execution owns such TP/SL/fill evidence.
  for(const tf of ['1m','5m']) {
    const later=feedBars(feeds,tf,at).filter(b=>b.end>cursor&&b.time<=at);
    if(later.some(b=>boundaryTouched(s,b)))return null;
  }
  const {tf,bar}=observed;
  const observedAt=bar.end;
  if(s.status==='pending') {
    if(Number.isFinite(s.filledAt)||at-observedAt>frames[tf])return null;
    // A forming interval with no fresh observation is not proof of no fill.
    if(at>observedAt&&!feedBars(feeds,tf,at).some(b=>b.time===observedAt&&b.closed===false&&at-feeds[tf].checkedAt<=30))return null;
    return {...s,status:'cancelled',cancelledAt:at,resolvedAt:at,lastEvaluatedAt:observedAt,conflictExit:{...opponent,observedAt,price:bar.close},resolution:`${detail} Limit belum terisi pada data teramati, dibatalkan.`};
  }
  if(!Number.isFinite(s.filledAt)||!Number.isFinite(s.fillObservedAt)||s.fillObservedAt>observedAt)return null;
  const d=dir(s), stop=effectiveGoldenStop(s);
  if(d*(bar.close-stop)<=0||d*(s.tp-bar.close)<=0)return null;
  const cost=fee(s,'spread')+fee(s,'commission'),slip=fee(s,'slippage');
  const risk=s.riskWithCosts||Math.abs(s.entry-s.sl)+cost+slip;
  const exit=clean(bar.close-d*slip);
  if(!(risk>0&&exit>0))return null;
  return {...s,status:'cut',exit,r:clean((d*(exit-s.entry)-cost)/risk),resolvedAt:at,lastEvaluatedAt:observedAt,outcomeTimeframe:tf,
    conflictExit:{...opponent,observedAt,price:bar.close},resolution:`${detail} Posisi virtual ditutup dengan harga close teramati dan biaya.`};
}
// Reconcile current books only, after independent execution. All opponents
// of a frame must be resolvable; otherwise hide competing instructions and
// preserve both original records until the next verified observation.
export function reconcileGoldBooks({live=[],replay=[],feeds={},at,ready=false}) {
  const changes=new Map(), decisions=[];
  for(const tf of goldBookConflictFrames(live,replay)) {
    const candidates=rows(live,replay).filter(s=>s.timeframe===tf);
    const evidence=ready?goldBookDominance(feeds,tf,at):null;
    if(!evidence)continue;
    // Reverse only the final conflict preference for M5 Gold, not the
    // detector, entry engine, or already executed prices. Keep the existing
    // opposing candidate; never invent a new entry or double-reverse it.
    const selectedSide=tf==='5m'?(evidence.side==='buy'?'sell':'buy'):evidence.side;
    const winners=candidates.filter(s=>s.side===selectedSide).sort((a,b)=>Number(b.mode==='live')-Number(a.mode==='live')||Number(b.status==='active')-Number(a.status==='active')||b.createdAt-a.createdAt||a.id.localeCompare(b.id));
    const winner=winners[0];
    if(!winner)continue;
    const losing=candidates.filter(s=>s.side!==selectedSide);
    const resolved=losing.map(s=>resolve(s,winner,evidence,feeds,at));
    if(resolved.some(s=>!s))continue;
    for(const s of resolved)changes.set(s.id,s);
    decisions.push({timeframe:tf,side:selectedSide,rawDominance:evidence.side,winnerId:winner.id,losers:resolved.map(s=>s.id)});
  }
  const nextLive=live.map(s=>changes.get(s.id)??s),nextReplay=replay.map(s=>changes.get(s.id)??s);
  return {live:nextLive,replay:nextReplay,blockedFrames:goldBookConflictFrames(nextLive,nextReplay),decisions};
}
