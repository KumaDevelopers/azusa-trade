import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {offsetPendingLimit} from '../lib/golden-limit-offset.mjs';
import {advanceGoldenSignal,evaluateGoldenSignals,GOLDEN_FRAMES,GOLDEN_VERSION} from '../lib/golden-engine.mjs';
import {planGoldConflict} from '../lib/golden-xau-conflict.mjs';
import {prioritizeLiveDirection} from '../lib/golden-display.mjs';
const t=Date.parse('2026-12-11T14:00:00+07:00')/1000;
const bar=(time,o,h,l,c)=>({time,end:time+300,open:o,high:h,low:l,close:c,closed:true,volume:100});
const fee={spread:.1,commission:.1,slippage:.1};
const pending=(market='XAUUSD',side='sell',timeframe='5m',extra={})=>{
 const entry=market==='BTCUSDT'?46500:3715, sign=side==='buy'?1:-1, risk=market==='BTCUSDT'?500:10;
 return {id:`${market}-${side}-${timeframe}`,setupKey:`${market}-${side}-${timeframe}`,market,side,timeframe,executionTimeframe:'5m',version:GOLDEN_VERSION,mode:'live',status:'pending',entry,entryLow:entry-.1,entryHigh:entry+.1,sl:entry-sign*risk,tp:entry+sign*risk*2,score:80,atr:2,tick:.01,createdAt:t-300,validFrom:t,lastEvaluatedAt:t,expiresAt:t+900,filledAt:null,fillObservedAt:null,resolvedAt:null,risk,riskWithCosts:risk+.3,netRR:(risk*2-.2)/(risk+.3),costs:fee,reasons:[],...extra};
};
for(const [market,distance] of [['XAUUSD',3],['BTCUSDT',200]])for(const side of ['buy','sell'])test(`${market} ${side}: all 7 TF exact offset, unchanged distances, touch not original`,()=>{
 for(const tf of GOLDEN_FRAMES){
  const old=pending(market,side,tf,{reverseAtActivation:true});const s=offsetPendingLimit(old);const delta=side==='buy'?-distance:distance;
  assert.equal(s.entry,old.entry+delta);assert.equal(s.sl,old.sl+delta);assert.equal(s.tp,old.tp+delta);
  assert.equal(s.risk,old.risk);assert.equal(s.reverseAtActivation,undefined);assert.deepEqual(offsetPendingLimit(s),s);
  const e=old.entry, n=s.entry;
  const noFill=side==='sell'?bar(t,e-1,e,e-2,e-1):bar(t,e+1,e+2,e,e+1);
  const touched=side==='sell'?bar(t+300,n-1,n,n-2,n-1):bar(t+300,n+1,n+2,n,n+1);
  const still=advanceGoldenSignal(s,noFill);assert.equal(still.status,'pending');
  const active=advanceGoldenSignal(still,touched);assert.equal(active.status,'active');assert.equal(active.fillPrice,n);assert.equal(active.side,side);assert.equal(active.sl,s.sl);assert.equal(active.tp,s.tp);
  const expiry=advanceGoldenSignal({...still,expiresAt:t+300},touched);assert.equal(expiry.status,'cancelled');assert.equal(expiry.filledAt,null);
 }
});
test('offset does not alter active signals, terminal records or other markets',()=>{
 for(const s of [pending('XAUUSD','buy','5m',{status:'active'}),pending('XAUUSD','sell','1h',{status:'tp'}),pending('ETHUSDT'),pending('EURUSD')])assert.equal(offsetPendingLimit(s),s);
});
test('partial expiry crossing is not a fabricated fill or loss',()=>{
 const s=offsetPendingLimit(pending('XAUUSD','sell','5m',{expiresAt:t+120}));
 assert.equal(advanceGoldenSignal(s,bar(t,3716,3718,3715,3717)).status,'unresolved');
 assert.equal(advanceGoldenSignal(s,bar(t,3716,3717,3715,3716)).status,'cancelled');
});
for(const market of ['XAUUSD','BTCUSDT'])for(const win of ['buy','sell'])test(`${market} dominant ${win} cuts losing active and cancels opposite pending atomically`,()=>{
 const loser=win==='buy'?'sell':'buy';const p=pending(market,loser,'5m',{status:'active',score:70,filledAt:t-600,fillObservedAt:t-300});
 const other=pending(market,loser,'1w',{id:'pending',score:70,validFrom:t+300});
 const proposal=pending(market,win,'5m',{createdAt:t,score:95});
 const close=p.entry+(loser==='sell'?2:-2),b=bar(t-300,close,close+.5,close-.5,close);
 const plan=opts=>planGoldConflict({signal:proposal,existing:[p,other],allFrames:true,rank:s=>s.score,priorStructure:()=>0,quote:()=>({bar:b,at:t,frame:'5m'}),...opts});
 assert.equal(plan().reason,null);const [cut,cancel]=plan().changes;assert.equal(cut.status,'cut');assert.ok(cut.r<0);assert.equal(cancel.status,'cancelled');assert.equal(cancel.filledAt,null);
 assert.equal(plan({quote:()=>null}).changes.length,0);assert.equal(plan({signal:{...proposal,score:60}}).changes.length,0);assert.equal(p.status,'active');
});
test('production engine resolves existing same-timeframe and cross-timeframe conflicts; prior terminal history survives',()=>{
 for(const market of ['XAUUSD','BTCUSDT'])for(const winner of ['buy','sell']){
  const a=pending(market,winner,'5m',{id:'winner',score:99,status:'active',filledAt:t-600,fillObservedAt:t-300});
  const side=winner==='buy'?'sell':'buy';const b=pending(market,side,'5m',{id:'loser',score:70,status:'active',filledAt:t-600,fillObservedAt:t-300});
  const c=pending(market,side,'1w',{id:'unfilled',score:65,validFrom:t+300});
  const old={...b,id:'historic',status:'sl',resolvedAt:t-600,r:-1};
  const candle=bar(t-300,a.entry,a.entry+.5,a.entry-.5,a.entry);
  const r=evaluateGoldenSignals({market,frames:{'5m':[candle]},asOf:t,previousSignals:[a,b,c,old],options:{shiftedLimitPolicy:true},fundamental:{available:true,fresh:true,allowNewSignals:true,bias:'neutral',knownAt:t,validUntil:t+100}});
  const lookup=id=>r.signals.find(s=>s.id===id);
  assert.equal(lookup('winner').status,'active');assert.equal(lookup('loser').status,'cut');assert.equal(lookup('unfilled').status,'cancelled');assert.deepEqual(lookup('historic'),old);
 }
});
test('old pending migrated only after verified price; active old levels untouched',()=>{
 const p=pending('XAUUSD','sell','5m',{version:'4.48.0',reverseAtActivation:true});const candle=bar(t-300,3714,3714.5,3713.5,3714);
 const r=evaluateGoldenSignals({market:p.market,asOf:t,frames:{'5m':[candle]},previousSignals:[p],fundamental:{available:true,fresh:true,allowNewSignals:true,bias:'neutral',knownAt:t,validUntil:t+100},options:{shiftedLimitPolicy:true}});
 const s=r.signals.find(x=>x.id===p.id);assert.equal(s.status,'pending');assert.equal(s.entry,3718);assert.equal(s.limitOffset.amendedAt,t);assert.equal(s.reverseAtActivation,undefined);
});
test('LIVE takes display priority without modifying opposing SIM history',()=>{
 const live={...pending('XAUUSD','buy'),status:'active'};
 const sim=[{...pending('XAUUSD','sell'),id:'sim-active',status:'active',mode:'technical-replay'}, {...pending('XAUUSD','sell','1h'),id:'sim-pending',mode:'technical-replay'}, {...pending('XAUUSD','sell','4h'),id:'sim-tp',status:'tp',mode:'technical-replay'}];
 assert.deepEqual(prioritizeLiveDirection([live],sim).map(s=>s.id),['sim-tp']);assert.equal(sim[0].status,'active');
});
test('real bundled replay publishes only shifted limits, no overlapping opposite open windows',()=>{
 const gold=JSON.parse(readFileSync(new URL('./fixtures/xau-m30-reverse-dec11.json',import.meta.url)));
 const rows=readdirSync(new URL('../public/snapshots/',import.meta.url)).filter(f=>f.startsWith('BTCUSDT-')).map(f=>[f.slice(8,-5),JSON.parse(readFileSync(new URL('../public/snapshots/'+f,import.meta.url)))]);
 const btc={market:'BTCUSDT',frames:Object.fromEntries(rows.map(([tf,x])=>[tf,x.bars])),asOf:Math.max(...rows.map(([,x])=>x.updated>1e11?x.updated/1000:x.updated))};
 for(const data of [gold,btc]){
  const report=evaluateGoldenSignals({...data,mode:'technical-replay',options:{shiftedLimitPolicy:true,goldM15ReverseOnActivation:false,goldM30ReverseOnActivation:false,goldH1ReverseOnActivation:false,nonGoldProtection:true,goldAdaptiveDirection:true,wibSessionPolicy:true}});
  assert.ok(report.signals.length>0);assert.ok(report.signals.every(s=>s.limitOffset&&!s.reverseAtActivation&&!s.activationSource));
  for(const a of report.signals)for(const b of report.signals)if(a.side!==b.side)assert.ok(Math.max(a.createdAt,b.createdAt)>=Math.min(a.resolvedAt??Infinity,b.resolvedAt??Infinity),`${a.id} vs ${b.id}`);
 }
});

// v4.6 combined-policy regression: offset the source trigger, then activate the
// legacy MARKET reverse. The published direction is the eventual market side.
for (const timeframe of ['15m','30m','1h']) for (const side of ['buy','sell']) test(`v4.6 Gold ${timeframe} ${side}: shifted trigger then reverse MARKET`,()=>{
 const raw=pending('XAUUSD',side,timeframe,{reverseAtActivation:true,m15WideRisk:timeframe==='15m'});
 const p=offsetPendingLimit(raw,raw.costs,true), n=p.entry,e=raw.entry;
 const expected=side==='sell'?'buy':'sell', d=expected==='buy'?1:-1;
 assert.equal(n,e+(side==='sell'?3:-3));assert.equal(p.reverseAtActivation,true);
 assert.equal(p.m15WideRisk,timeframe==='15m');assert.deepEqual(offsetPendingLimit(p,p.costs,true),p);
 const old=side==='sell'?bar(t,e-1,e,e-2,e-1):bar(t,e+1,e+2,e,e+1);
 const touch=side==='sell'?bar(t+300,n-1,n,n-2,n-1):bar(t+300,n+1,n+2,n,n+1);
 const still=advanceGoldenSignal(p,old);assert.equal(still.status,'pending');
 const a=advanceGoldenSignal(still,touch);assert.equal(a.status,'active');assert.equal(a.side,expected);
 assert.equal(a.activationSource.side,side);assert.equal(a.activationSource.entry,n);assert.equal(a.entry,touch.close);
 assert.equal(a.fillEvidence.kind,'activation-close-market-virtual');assert.equal(a.filledAt,touch.end);
 assert.equal(a.reverseAtActivation,undefined);assert.ok(d*(a.tp-a.entry)>0);assert.ok(d*(a.entry-a.sl)>0);
 if(timeframe==='15m'){assert.ok(Math.abs(a.entry-a.sl)>=10-1e-8&&Math.abs(a.entry-a.sl)<=13+1e-8);assert.ok(Math.abs(a.tp-a.entry)>=12-1e-8&&Math.abs(a.tp-a.entry)<=20+1e-8);}
 else {assert.equal(Math.abs(a.entry-a.sl),raw.risk);assert.equal(Math.abs(a.tp-a.entry),raw.risk*2);}
 assert.deepEqual(advanceGoldenSignal(a,touch),a);
 const expired=advanceGoldenSignal({...still,expiresAt:t+300},touch);assert.equal(expired.status,'cancelled');assert.equal(expired.filledAt,null);assert.equal(expired.activationSource,undefined);
});

test('v4.6 arbitration compares eventual MARKET direction but verifies raw trigger fill',()=>{
 const active=pending('XAUUSD','buy','5m',{status:'active',score:75,filledAt:t-600,fillObservedAt:t-300});
 const quote=()=>({bar:bar(t-300,3715,3715.5,3714.5,3715),at:t,frame:'5m'});
 const proposal=offsetPendingLimit(pending('XAUUSD','sell','15m',{reverseAtActivation:true,createdAt:t,score:95}),fee,true);
 const plan=(signal,existing)=>planGoldConflict({signal,existing,allFrames:true,rank:s=>s.score,priorStructure:()=>0,quote});
 assert.equal(plan(proposal,[active]).reason,null);assert.equal(plan(proposal,[active]).changes.length,0);
 const opposite=offsetPendingLimit(pending('XAUUSD','buy','30m',{reverseAtActivation:true,createdAt:t,score:95}),fee,true);
 const sw=plan(opposite,[active]);assert.equal(sw.reason,null);assert.equal(sw.changes[0].status,'cut');assert.equal(sw.changes[0].conflictExit.side,'sell');
 const rawSell=offsetPendingLimit(pending('XAUUSD','sell','1h',{reverseAtActivation:true,score:70,validFrom:t+300}),fee,true);
 const cancel=plan(opposite,[rawSell]);assert.equal(cancel.changes[0].status,'cancelled');assert.equal(cancel.changes[0].filledAt,null);
 const running={...rawSell,validFrom:t-300};const forming={...bar(t,3717,3718,3716,3717),closed:false};
 const unknown=planGoldConflict({signal:opposite,existing:[running],allFrames:true,rank:s=>s.score,priorStructure:()=>0,quote:()=>({bar:forming,at:t,frame:'5m'})});
 assert.ok(unknown.reason);assert.equal(unknown.changes.length,0);
});

test('v4.6 old verified pending trigger migration preserves reverse and does not amend twice',()=>{
 const p=pending('XAUUSD','sell','15m',{version:'4.48.0',reverseAtActivation:true,m15WideRisk:true});
 const candle=bar(t-300,3714,3714.5,3713.5,3714);
 const r=evaluateGoldenSignals({market:p.market,asOf:t,frames:{'5m':[candle]},previousSignals:[p],fundamental:{available:true,fresh:true,allowNewSignals:true,bias:'neutral',knownAt:t,validUntil:t+100},options:{shiftedLimitPolicy:true,goldM15ReverseOnActivation:true}});
 const s=r.signals.find(x=>x.id===p.id);assert.equal(s.status,'pending');assert.equal(s.entry,3718);assert.equal(s.limitOffset.amendedAt,t);assert.equal(s.reverseAtActivation,true);assert.equal(s.m15WideRisk,true);assert.equal(s.version,'4.6');
});

test('v4.6 production flags combine offset and reverse in bundled historical replay',()=>{
 const data=JSON.parse(readFileSync(new URL('./fixtures/xau-m30-reverse-dec11.json',import.meta.url)));
 const report=evaluateGoldenSignals({...data,mode:'technical-replay',options:{shiftedLimitPolicy:true,goldM15ReverseOnActivation:true,goldM30ReverseOnActivation:true,goldH1ReverseOnActivation:true,nonGoldProtection:true,goldAdaptiveDirection:true,wibSessionPolicy:true}});
 assert.equal(report.version,'4.6');assert.equal(report.config.goldM15ReverseOnActivation,true);assert.equal(report.config.goldM30ReverseOnActivation,true);assert.equal(report.config.goldH1ReverseOnActivation,true);assert.equal(report.config.goldM5ReverseOnActivation,false);
 assert.ok(report.signals.length>0);assert.ok(report.signals.every(s=>s.limitOffset));
 assert.ok(report.signals.some(s=>s.activationSource));
 for(const s of report.signals.filter(s=>s.activationSource)){
  assert.ok(['15m','30m','1h'].includes(s.timeframe));assert.notEqual(s.side,s.activationSource.side);assert.equal(s.activationSource.entry,s.limitOffset.originalEntry+s.limitOffset.delta);
 }
 const actual=report.signals.filter(s=>!s.reverseAtActivation&&Number.isFinite(s.filledAt));
 for(const a of actual)for(const b of actual)if(a.side!==b.side)assert.ok(Math.max(a.fillObservedAt,b.fillObservedAt)>=Math.min(a.resolvedAt??Infinity,b.resolvedAt??Infinity),`${a.id} vs ${b.id}`);
});
