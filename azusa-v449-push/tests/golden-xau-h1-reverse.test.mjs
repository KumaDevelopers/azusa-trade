import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {advanceGoldenSignal,evaluateGoldenSignals,GOLDEN_VERSION} from '../lib/golden-engine.mjs';
const start=Date.parse('2026-12-11T08:00:00+07:00')/1000,midnight=Date.parse('2026-12-12T00:00:00+07:00')/1000;
const bar=(time,open,high,low,close)=>({time,end:time+300,open,high,low,close,closed:true});
const trigger=(side,extra={})=>{const d=side==='buy'?1:-1;return{id:'h1-'+side,setupKey:'h1-'+side,version:GOLDEN_VERSION,market:'XAUUSD',timeframe:'1h',executionTimeframe:'5m',mode:'live',side,status:'pending',reverseAtActivation:true,wibSessionPolicy:true,entry:100,entryLow:99.9,entryHigh:100.1,sl:100-d*2,tp:100+d*3,createdAt:start,validFrom:start,lastEvaluatedAt:start,expiresAt:start+3600,tick:.01,costs:{spread:.1,commission:.05,slippage:.05},...extra};};
for(const side of ['buy','sell'])test(`H1 force reverse ${side}: mirror TP/SL distances, do not use earlier activation wick`,()=>{
 const p=trigger(side),d=side==='buy'?1:-1,fill=side==='buy'?bar(start,101,102,99,100.5):bar(start,99,101,98,100.5),s=advanceGoldenSignal(p,fill);
 assert.equal(s.status,'active');assert.equal(s.side,side==='buy'?'sell':'buy');assert.equal(s.entry,100.5);assert.equal(s.sl,100.5+d*2);assert.equal(s.tp,100.5-d*3);assert.equal(s.riskWithCosts,2.2);assert.equal(s.activationSource.side,side);assert.equal(s.createdAt,fill.end);assert.deepEqual(advanceGoldenSignal(s,fill),s);
 assert.equal(advanceGoldenSignal(s,side==='buy'?bar(fill.end,100,101,97,98):bar(fill.end,101,104,100,103)).status,'tp');
 assert.equal(advanceGoldenSignal(s,side==='buy'?bar(fill.end,101,103,100,103):bar(fill.end,100,101,98,98)).status,'sl');
});
test('H1 reverse blocked at midnight, active H1 remains held; non-Gold and normal H1 not reversed',()=>{
 const p=trigger('sell',{createdAt:midnight-300,validFrom:midnight-300,lastEvaluatedAt:midnight-300,expiresAt:midnight+3600});assert.equal(advanceGoldenSignal(p,bar(midnight-300,99,101,98,100.5)).status,'cancelled');
 const active=advanceGoldenSignal({...p,createdAt:midnight-600,validFrom:midnight-600,lastEvaluatedAt:midnight-600},bar(midnight-600,99,101,98,100.5));assert.equal(active.status,'active');assert.equal(advanceGoldenSignal(active,bar(midnight-300,100.5,101,100,100.5)).status,'active');
 for(const extra of [{market:'EURUSD'},{market:'BTCUSDT'},{timeframe:'4h'},{timeframe:'1d'},{timeframe:'1w'},{reverseAtActivation:undefined,version:'4.47.0'}])assert.equal(advanceGoldenSignal(trigger('sell',extra),bar(start,99,101,98,100.5)).side,'sell');
});
const raw=JSON.parse(readFileSync(new URL('./fixtures/xau-m30-reverse-dec11.json',import.meta.url)));
const {newsSchedule,...data}=raw;
const options={goldAdaptiveDirection:true,wibSessionPolicy:true,newsSchedule,goldM5ReverseOnActivation:false,goldM15ReverseOnActivation:true,goldM30ReverseOnActivation:true,nonGoldProtection:true};
test('H1 option only changes H1 in Gold replay fixture, preserves M15/M30 and legacy terminal ledger',()=>{
 const base=evaluateGoldenSignals({...data,mode:'technical-replay',options});const reverse=evaluateGoldenSignals({...data,mode:'technical-replay',options:{...options,goldH1ReverseOnActivation:true}});
 const h1=reverse.signals.filter(s=>s.timeframe==='1h'&&s.activationSource);assert.ok(h1.length>0);assert.ok(h1.every(s=>s.side!==s.activationSource.side));assert.equal(reverse.config.goldH1ReverseOnActivation,true);assert.equal(reverse.config.nonGoldProtection,false);
 for(const tf of ['5m','15m','30m','4h','1d','1w'])assert.deepEqual(reverse.signals.filter(s=>s.timeframe===tf),base.signals.filter(s=>s.timeframe===tf));
 const previous={...base.signals.find(s=>s.timeframe==='1h'&&s.status==='tp'),version:'4.47.0'};assert.ok(previous.id);const resumed=evaluateGoldenSignals({...data,mode:'technical-replay',previousSignals:[previous],options:{...options,goldH1ReverseOnActivation:true,replayFrom:data.asOf}});assert.deepEqual(resumed.signals.find(s=>s.id===previous.id),previous);
});
