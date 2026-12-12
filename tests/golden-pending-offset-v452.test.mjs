import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { advanceGoldenSignal, evaluateGoldenSignals, GOLDEN_FRAMES, GOLDEN_VERSION } from '../lib/golden-engine.mjs';
import { offsetPendingLimit } from '../lib/golden-pending-offset.mjs';
import { initialGoldenCosts } from '../lib/golden-display.mjs';
import { byId } from '../lib/instruments.mjs';
import { cryptoRateCosts } from '../lib/golden-crypto-costs.mjs';
const t=Date.parse('2026-12-11T08:00:00+07:00')/1000;
const bar=(time,open,high,low,close,end=time+300)=>({time,end,open,high,low,close,closed:true});
const mk=(market,side,timeframe='5m',extra={})=>{
 const entry=market==='BTCUSDT'?46500:3715,d=side==='buy'?1:-1,r=market==='BTCUSDT'?500:8,p=2*r;
 return {id:`${market}-${timeframe}-${side}`,setupKey:`${timeframe}-${side}`,market,side,timeframe,version:GOLDEN_VERSION,mode:'live',method:'trend-pullback',executionTimeframe:'5m',status:'pending',createdAt:t,validFrom:t,lastEvaluatedAt:t,expiresAt:t+900,tick:.01,entry,entryLow:entry-.1,entryHigh:entry+.1,sl:entry-d*r,tp:entry+d*p,risk:r,riskWithCosts:r,netRR:2,filledAt:null,exit:null,r:null,costs:{spread:0,commission:0,slippage:0},...extra};
};
for(const market of ['XAUUSD','BTCUSDT']) for(const side of ['buy','sell']) test(`${market} ${side} offset across all seven timeframes`,()=>{
 for(const tf of GOLDEN_FRAMES){
  const original=mk(market,side,tf),s=offsetPendingLimit(original),d=side==='buy'?1:-1,shift=(market==='BTCUSDT'?200:3)*-d;
  assert.equal(s.entry,original.entry+shift);assert.equal(s.sl,original.sl+shift);assert.equal(s.tp,original.tp+shift);assert.equal(s.risk,original.risk);assert.equal(s.netRR,2);assert.equal(s.pendingEntryOffset.originalEntry,original.entry);assert.equal(s.pendingEntryOffset.shift,shift);assert.equal(s.expiresAt,original.expiresAt);assert.equal(offsetPendingLimit(s),s);
  assert.notEqual(s,original);assert.equal(original.pendingEntryOffset,undefined);
 }
});
for(const market of ['XAUUSD','BTCUSDT'])for(const side of ['buy','sell'])test(`${market} ${side}: original level does not fill, exact shifted touch fills`,()=>{
 const original=mk(market,side),s=offsetPendingLimit(original),d=side==='buy'?1:-1,old=original.entry,e=s.entry;
 const first=side==='buy'?bar(t,old+1,old+1,old,old+.5):bar(t,old-1,old,old-1,old-.5);
 const waiting=advanceGoldenSignal(s,first);assert.equal(waiting.status,'pending');assert.equal(waiting.filledAt,null);
 const second=side==='buy'?bar(t+300,e+1,e+1,e,e+.5):bar(t+300,e-1,e,e-1,e-.5);
 const active=advanceGoldenSignal(waiting,second);assert.equal(active.status,'active');assert.equal(active.fillPrice,e);assert.equal(active.fillObservedAt,second.end);assert.equal(active.side,side);
 assert.equal(advanceGoldenSignal(active,side==='buy'?bar(t+600,e+1,s.tp,e+.5,s.tp):bar(t+600,e-1,e-.5,s.tp,s.tp)).status,'tp');
});
for(const market of ['XAUUSD','BTCUSDT']) test(`${market}: never touched cancels at expiry, no win/loss`,()=>{
 const s=offsetPendingLimit(mk(market,'sell','5m',{expiresAt:t+300}));const p=advanceGoldenSignal(s,bar(t,s.entry-1,s.entry-.01,s.entry-2,s.entry-1));
 assert.equal(p.status,'cancelled');assert.equal(p.resolvedAt,t+300);assert.equal(p.r,null);assert.equal(p.exit,null);assert.equal(p.filledAt,null);
 assert.deepEqual(advanceGoldenSignal(p,bar(t+300,s.entry-1,s.entry+1,s.entry-2,s.entry)),p);
});
test('Offset expiry straddle with touch is unresolved, not a fabricated fill or loss',()=>{
 const s=offsetPendingLimit(mk('BTCUSDT','sell','5m',{expiresAt:t+120}));
 assert.equal(advanceGoldenSignal(s,bar(t,s.entry-1,s.entry,s.entry-2,s.entry-.5)).status,'unresolved');
 assert.equal(advanceGoldenSignal(s,bar(t,s.entry-1,s.entry-.01,s.entry-2,s.entry-.5)).status,'cancelled');
});
test('Reverse trigger shifted first, then Gold M15/M30/H1 reverse at observed close (both directions)',()=>{
 for(const tf of ['15m','30m','1h'])for(const side of ['buy','sell']){
  const s=offsetPendingLimit(mk('XAUUSD',side,tf,{reverseAtActivation:true,m15WideRisk:tf==='15m',atr:7,wibSessionPolicy:true}));
  const d=side==='buy'?1:-1,e=s.entry,c=e+d*.5;
  const a=advanceGoldenSignal(s,side==='buy'?bar(t,e+1,e+2,e,c):bar(t,e-1,e,e-2,c));
  assert.equal(a.status,'active');assert.equal(a.side,side==='buy'?'sell':'buy');assert.equal(a.entry,c);assert.equal(a.activationSource.entry,e);assert.equal(a.pendingEntryOffset.originalEntry,3715);
  assert.ok(d*(a.sl-a.entry)>0&&d*(a.entry-a.tp)>0);
  if(tf==='15m'){assert.ok(Math.abs(a.entry-a.sl)>=10-1e-8&&Math.abs(a.entry-a.sl)<=13+1e-8);assert.ok(Math.abs(a.entry-a.tp)>=12-1e-8&&Math.abs(a.entry-a.tp)<=20+1e-8);}
  else {assert.equal(Math.abs(a.entry-a.sl),8);assert.equal(Math.abs(a.tp-a.entry),16);}
 }
});
test('BTC fee and net RR recomputed at shifted entry, fixed costs stay fixed',()=>{
 const a=mk('BTCUSDT','sell'),s=offsetPendingLimit(a,e=>cryptoRateCosts(e,.01));
 assert.equal(s.entry,46700);assert.deepEqual(s.costs,cryptoRateCosts(46700,.01));assert.equal(s.risk,500);assert.ok(Math.abs(s.netRR-(1000-s.costs.spread-s.costs.commission)/(500+s.costs.spread+s.costs.commission+s.costs.slippage))<1e-8);
 assert.deepEqual(offsetPendingLimit(a).costs,a.costs);
});
test('Other pairs and already published previous records do not receive an offset',()=>{
 for(const market of ['EURUSD','ETHUSDT','XAGUSD','SOLUSDT']){const s=mk(market,'buy');assert.equal(offsetPendingLimit(s),s);}
 const active=mk('XAUUSD','buy','5m',{status:'active',filledAt:t,fillObservedAt:t});assert.equal(offsetPendingLimit(active),active);
 const old={...mk('XAUUSD','sell'),reasons:[],version:'4.49.0',mode:'technical-replay',status:'tp',resolvedAt:t+300,lastEvaluatedAt:t+300,r:2};
 const report=evaluateGoldenSignals({market:'XAUUSD',mode:'technical-replay',asOf:t+300,previousSignals:[old],options:{pendingLimitOffset:true,replayFrom:t+300}});assert.deepEqual(report.signals[0],old);
 const pending={...old,id:'old-pending',status:'pending',resolvedAt:null,lastEvaluatedAt:t,r:null};const kept=evaluateGoldenSignals({market:'XAUUSD',mode:'technical-replay',asOf:t,previousSignals:[pending],options:{pendingLimitOffset:true,replayFrom:t}});assert.equal(kept.signals[0].entry,3715);assert.equal(kept.signals[0].pendingEntryOffset,undefined);
});
const gold=JSON.parse(fs.readFileSync(new URL('./fixtures/xau-m30-reverse-dec11.json',import.meta.url)));
const common={goldM5ReverseOnActivation:false,goldM15ReverseOnActivation:true,goldM30ReverseOnActivation:true,goldH1ReverseOnActivation:true,goldAdaptiveDirection:true,wibSessionPolicy:true,nonGoldProtection:true};
test('Gold engine replay new records all use the offset and preserve reverse policy',()=>{
 const r=evaluateGoldenSignals({...gold,mode:'technical-replay',options:{...common,pendingLimitOffset:true,newsSchedule:gold.newsSchedule}});
 assert.equal(r.config.pendingLimitOffsetDistance,3);assert.ok(r.signals.length>0);
 for(const s of r.signals){assert.equal(s.pendingEntryOffset?.distance,3);if(s.activationSource)assert.notEqual(s.side,s.activationSource.side);else assert.ok(Math.abs(s.entry-s.pendingEntryOffset.originalEntry-s.pendingEntryOffset.shift)<1e-8);}
});
function snapshot(market){const dir=new URL('../public/snapshots/',import.meta.url);const rows=fs.readdirSync(dir).filter(x=>x.startsWith(market+'-')).map(x=>[x.slice(market.length+1,-5),JSON.parse(fs.readFileSync(new URL(x,dir)))]);const frames=Object.fromEntries(rows.map(([tf,x])=>[tf,x.bars]));return {market,frames,asOf:Math.max(...rows.map(([,x])=>x.updated>1e11?x.updated/1000:x.updated)),costs:initialGoldenCosts(byId[market],frames['5m'].at(-1).close)};}
test('BTC snapshot replay applies offsets to every issued signal; ETH output unchanged',()=>{
 const btc=snapshot('BTCUSDT'),r=evaluateGoldenSignals({...btc,mode:'technical-replay',options:{...common,pendingLimitOffset:true}});assert.equal(r.config.pendingLimitOffsetDistance,200);assert.ok(r.signals.length>0);
 for(const s of r.signals){assert.equal(s.pendingEntryOffset?.distance,200);assert.ok(Math.abs(s.entry-s.pendingEntryOffset.originalEntry-s.pendingEntryOffset.shift)<1e-8);}
 const eth=snapshot('ETHUSDT'),a=evaluateGoldenSignals({...eth,mode:'technical-replay',options:common}),b=evaluateGoldenSignals({...eth,mode:'technical-replay',options:{...common,pendingLimitOffset:true}});assert.deepEqual(a.signals,b.signals);
});
