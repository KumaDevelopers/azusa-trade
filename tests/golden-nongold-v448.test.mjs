import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceGoldenSignal, evaluateGoldenSignals, GOLDEN_VERSION, GOLDEN_FRAMES, summarizeGoldenSignals } from '../lib/golden-engine.mjs';
import { byId, frames as periods, markets } from '../lib/instruments.mjs';
import { nonGoldProtectedMarket, nonGoldSourceObservation, nonGoldTrailingPlan } from '../lib/golden-nongold-protection.mjs';
import { goldenResultLabel, goldenRealizedMove } from '../lib/golden-result-label.mjs';
const start=Date.parse('2026-12-11T08:00:00+07:00')/1000;
const macro=at=>({available:true,fresh:true,allowNewSignals:true,blocked:false,bias:'neutral',knownAt:at,validUntil:at+3600});
const bar=(time,open,high,low,close,period=300)=>({time,end:time+period,open,high,low,close,closed:true,volume:100});
const position=(extra={})=>({id:'non-gold-active',setupKey:'non-gold-active',version:GOLDEN_VERSION,market:'BTCUSDT',timeframe:'5m',executionTimeframe:'5m',mode:'live',side:'buy',status:'active',entry:100,entryLow:99.9,entryHigh:100.1,sl:90,tp:120,riskWithCosts:10.3,atr:2,tick:.01,costs:{spread:.1,commission:.1,slippage:.1},createdAt:start-600,validFrom:start-600,expiresAt:start+3600,filledAt:start-300,fillObservedAt:start,lastEvaluatedAt:start,nonGoldProtection:true,...extra});
const source=(tf='5m',side=1)=>{
 const p=periods[tf];
 const raw=[...Array.from({length:4},(_,i)=>bar(start+(i-4)*p,100,101,99,100,p)),bar(start,100,100.2,97.5,98,p),bar(start+p,98,98.2,96.9,97.5,p)];
 return side===1?raw:raw.map(b=>({...b,open:200-b.open,high:200-b.low,low:200-b.high,close:200-b.close}));
};
const observe=(bars,tf='5m',market='BTCUSDT')=>nonGoldSourceObservation({available:true,bars,features:bars.map(()=>({atr:2}))},bars.length-1,tf,market);
const attach=(b,obs)=>({...b,nonGoldObservation:obs});
test('all supported non-Gold markets and all seven timeframes receive adaptive protection plans',()=>{
 for (const m of markets) for (const tf of GOLDEN_FRAMES) {
   const expected=m.id!=='XAUUSD'&&['Crypto','Forex','Metals'].includes(m.category);
   assert.equal(nonGoldProtectedMarket(m),expected);
   const p=position({market:m.id,timeframe:tf});assert.equal(Boolean(nonGoldTrailingPlan(p,2)),expected);
 }
 const calm=nonGoldTrailingPlan(position(),2),volatile=nonGoldTrailingPlan(position(),15),higher=nonGoldTrailingPlan(position({timeframe:'1w'}),2),fx=nonGoldTrailingPlan(position({market:'EURUSD'}),2);
 assert.ok(volatile.arm>calm.arm&&volatile.buffer>calm.buffer);assert.ok(higher.arm>calm.arm);assert.ok(fx.arm<calm.arm);
});
for(const side of [1,-1])test(`structure cut is symmetric, requires two post-fill source closes (${side})`,()=>{
 const candles=source('5m',side),p=position({side:side===1?'buy':'sell',sl:100-side*10,tp:100+side*20});
 const first=advanceGoldenSignal(p,attach(candles[4],observe(candles.slice(0,5))));assert.equal(first.status,'active');
 const second=advanceGoldenSignal(first,attach(candles[5],observe(candles)));assert.equal(second.status,'cut');assert.ok(second.r<0);assert.equal(second.structureExit.confirmedAt,candles[5].end);assert.equal(second.exit,side===1?97.4:102.6);
 assert.match(goldenResultLabel(second,byId.BTCUSDT),/CUT LOSS[\s\S]*Break struktur/);assert.match(goldenRealizedMove(second,byId.BTCUSDT),/^-.* USDT$/);
 assert.equal(summarizeGoldenSignals([second]).cutLosses,1);
});
test('no cut with one close, unclosed evidence, gaps, pre-fill evidence, stale observation, or winning position',()=>{
 const bars=source(),obs=observe(bars),first=advanceGoldenSignal(position(),bars[4]);
 assert.equal(observe(bars.slice(0,5)).reversal,null);
 assert.equal(observe([...bars.slice(0,5),{...bars[5],closed:false}]),null);
 assert.equal(observe([...bars.slice(0,5),{...bars[5],time:bars[5].time+1}]).reversal,null);
 for(const [p,b] of [[first,{...bars[5],closed:false,nonGoldObservation:obs}],[{...first,fillObservedAt:bars[4].end},attach(bars[5],obs)],[first,attach(bars[5],{...obs,at:obs.at-300})],[{...first,entry:95,sl:85,tp:120},attach(bars[5],obs)],[{...first,nonGoldProtectionFrom:bars[4].end},attach(bars[5],obs)]])assert.equal(advanceGoldenSignal(p,b).status,'active');
 const stopped=advanceGoldenSignal(first,attach({...bars[5],low:89},obs));assert.equal(stopped.status,'sl');assert.equal(stopped.structureExit,undefined);
 const taken=advanceGoldenSignal(first,attach({...bars[5],high:121},obs));assert.equal(taken.status,'tp');
});
for(const side of [1,-1])test(`trailing only on observed close, never retroactive or loosened (${side})`,()=>{
 const p=position({side:side===1?'buy':'sell',sl:100-side*10,tp:100+side*20});
 const make=(i,o,h,l,c)=>side===1?bar(start+i*300,o,h,l,c):bar(start+i*300,200-o,200-l,200-h,200-c);
 const wick=advanceGoldenSignal(p,make(0,100,118,95,106));assert.equal(wick.trailingStop,undefined);
 const armed=advanceGoldenSignal(wick,make(1,106,114,95,114));assert.equal(armed.status,'active');assert.ok(side*(armed.trailingStop.price-100)>.29);
 const moved=advanceGoldenSignal(armed,make(2,114,118.5,112,118));assert.ok(side*(moved.trailingStop.price-armed.trailingStop.price)>0);
 const hold=advanceGoldenSignal(moved,make(3,118,118.5,115,116));assert.equal(hold.trailingStop.price,moved.trailingStop.price);
 const closed=advanceGoldenSignal(hold,make(4,116,117,102,105));assert.equal(closed.status,'cut');assert.equal(closed.trailingExit,true);assert.ok(closed.r>0);
 assert.match(goldenResultLabel(closed,byId.BTCUSDT),/\+.* USDT - Signal .* CUT PROFIT/);
 const gap=advanceGoldenSignal(hold,make(4,99,100,98,99));assert.equal(gap.status,'cut');assert.ok(gap.r<0);
});
test('trailing ignores pending, Gold, disabled, same fill candle and coarse LIVE adjustment',()=>{
 const b=bar(start,100,119,95,118);
 for(const extra of [{status:'pending',filledAt:null,fillObservedAt:null},{market:'XAUUSD'},{nonGoldProtection:false},{fillObservedAt:b.end},{nonGoldProtectionFrom:b.end}])assert.equal(advanceGoldenSignal(position(extra),b).trailingStop,undefined);
 assert.equal(advanceGoldenSignal(position(),{...b,end:start+900}).trailingStop,undefined);
 assert.ok(advanceGoldenSignal(position({mode:'technical-replay'}),{...b,end:start+900}).trailingStop);
});
test('actual live engine observes source at correct close, keeps old levels and preserves completed history',()=>{
 const bars=source(),p=position();const old={...p,id:'old-closed',version:'4.47.0',status:'sl',r:-1,exit:90,resolvedAt:start-300,lastEvaluatedAt:start-300,reasons:[]};
 const run=(rows,previous,enabled=true)=>evaluateGoldenSignals({market:'BTCUSDT',frames:{'5m':rows},asOf:rows.at(-1).end,previousSignals:previous,macroAt:macro,options:{nonGoldProtection:enabled}});
 const report=run(bars,[p,old]),closed=report.signals.find(s=>s.id===p.id);
 assert.equal(closed.status,'cut');assert.deepEqual([closed.entry,closed.sl,closed.tp],[p.entry,p.sl,p.tp]);assert.deepEqual(report.signals.find(s=>s.id===old.id),old);
 const disabled=run(bars,[{...p,nonGoldProtection:undefined}],false);assert.equal(disabled.signals.find(s=>s.id===p.id).status,'active');
 const upgrade=run(bars.slice(0,5),[{...p,version:'4.47.0',nonGoldProtection:undefined}]);const retained=upgrade.signals.find(s=>s.id===p.id);assert.equal(retained.nonGoldProtectionFrom,bars[4].end);assert.equal(retained.status,'active');
 assert.equal(run(bars,[retained]).signals.find(s=>s.id===p.id).status,'active');
});
test('SIM and LIVE source-timeframe cut without future candles or cross-TF contamination',()=>{
 const bars=source('15m'),p=position({timeframe:'15m',mode:'technical-replay',executionTimeframe:'15m'});
 const run=rows=>evaluateGoldenSignals({market:'BTCUSDT',frames:{'15m':rows},asOf:rows.at(-1).end,mode:'technical-replay',previousSignals:[p],options:{nonGoldProtection:true}}).signals.find(s=>s.id===p.id);
 assert.equal(run(bars.slice(0,5)).status,'active');assert.equal(run(bars).status,'cut');
 const obs=observe(bars,'15m');const wrong=advanceGoldenSignal(position({lastEvaluatedAt:bars[5].time,mode:'technical-replay'}),attach(bars[5],obs));assert.equal(wrong.status,'active');
});
test('Forex cut uses standard pips including JPY; crypto uses quote USDT, silver uses USD, not R',()=>{
 const s={side:'buy',status:'cut',entry:1.1,exit:1.102,costs:{spread:.0001,commission:.0001}};assert.equal(goldenRealizedMove(s,byId.EURUSD),'+18 pips');
 assert.equal(goldenRealizedMove({...s,entry:150,exit:150.2,costs:{spread:.01,commission:.01}},byId.USDJPY),'+18 pips');
 assert.equal(goldenRealizedMove({...s,entry:100,exit:102,costs:{spread:.1,commission:.1}},byId.BTCUSDT),'+1.8 USDT');
 assert.equal(goldenRealizedMove({...s,entry:30,exit:30.2,costs:{spread:.01,commission:.01}},byId.XAGUSD),'+0.18 USD');
});
