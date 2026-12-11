import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {advanceGoldenSignal,evaluateGoldenSignals,GOLDEN_VERSION} from '../lib/golden-engine.mjs';
import {wibSessionBlocked,wibPendingAtScan} from '../lib/golden-wib-session.mjs';
import {goldDirectionPressure,goldRecoverySetups} from '../lib/golden-gold-direction-v443.mjs';
import {goldenResultLabel,goldenRealizedMove} from '../lib/golden-result-label.mjs';
const midnight=Date.parse('2026-12-10T17:00:00Z')/1000;
const bar=(time,open=100,high=102,low=99,close=101,end=time+300)=>({time,end,open,high,low,close,closed:true});
const trade=(overrides={})=>({id:'a',version:GOLDEN_VERSION,market:'XAUUSD',mode:'live',timeframe:'5m',executionTimeframe:'5m',side:'buy',status:'active',entry:100,entryLow:99.9,entryHigh:100.1,sl:95,tp:110,tick:.01,createdAt:midnight-900,validFrom:midnight-900,lastEvaluatedAt:midnight-300,expiresAt:midnight+3600,filledAt:midnight-900,fillObservedAt:midnight-600,riskWithCosts:5.4,costs:{spread:.3,commission:.05,slippage:.05},wibSessionPolicy:true,...overrides});
test('WIB half-open session: 00:00 inclusive, 07:00 exclusive across dates',()=>{
 for(const offset of [-86400,0,86400]){
  assert.equal(wibSessionBlocked(midnight+offset-1),false);
  assert.equal(wibSessionBlocked(midnight+offset),true);
  assert.equal(wibSessionBlocked(midnight+offset+25199),true);
  assert.equal(wibSessionBlocked(midnight+offset+25200),false);
 }
});
test('M5/M15 session cuts at midnight from last closed candle with actual direction and costs',()=>{
 for(const timeframe of ['5m','15m']){
  const s=advanceGoldenSignal(trade({timeframe}),bar(midnight-300));
  assert.equal(s.status,'cut');assert.equal(s.resolvedAt,midnight);assert.equal(s.exit,100.95);assert.ok(s.r>0);assert.equal(s.sessionExit,true);
  assert.match(goldenResultLabel(s,{id:'XAUUSD',category:'Metals',precision:2,quote:'USD'}),/^\+6 pips - Signal Buy CUT PROFIT/);
  const sell=advanceGoldenSignal(trade({timeframe,side:'sell',sl:105,tp:90}),bar(midnight-300));
  assert.equal(sell.status,'cut');assert.ok(sell.r<0);assert.equal(sell.exit,101.05);
 }
});
test('existing TP/SL before midnight settle normally; higher TF not forced closed',()=>{
 assert.equal(advanceGoldenSignal(trade(),bar(midnight-300,100,111,99,109)).status,'tp');
 assert.equal(advanceGoldenSignal(trade(),bar(midnight-300,100,102,94,99)).status,'sl');
 for(const timeframe of ['30m','1h','4h','1d','1w']){
  const s=advanceGoldenSignal(trade({timeframe}),bar(midnight-300));assert.equal(s.status,'active');
  assert.equal(advanceGoldenSignal(s,bar(midnight,101,112,100,110)).status,'tp');
 }
});
test('pending cancels at boundary without counting SL, all TF; no overnight fill',()=>{
 for(const timeframe of ['5m','15m','30m','1h','4h','1d','1w']){
  const pending=trade({timeframe,status:'pending',filledAt:null,fillObservedAt:null});
  const s=advanceGoldenSignal(pending,bar(midnight-300,102,103,101,102));
  assert.equal(s.status,'cancelled');assert.equal(s.r,null);assert.equal(s.resolvedAt,midnight);
  const blocked=advanceGoldenSignal({...pending,lastEvaluatedAt:midnight},bar(midnight,100,111,94,101));
  assert.equal(blocked.status,'cancelled');assert.equal(blocked.r,null);
 }
});
test('fill on last candle before midnight is cut, while missing interval never invents P/L',()=>{
 const p=trade({status:'pending',filledAt:null,fillObservedAt:null});
 const filled=advanceGoldenSignal(p,bar(midnight-300,101,103,99,102));
 assert.equal(filled.status,'cut');assert.equal(filled.filledAt,midnight-300);assert.equal(filled.resolvedAt,midnight);
 const missing=advanceGoldenSignal(trade(),bar(midnight+300));assert.equal(missing.status,'unresolved');assert.equal(missing.r,undefined);
 assert.equal(wibPendingAtScan(p,midnight+120).status,'unresolved');
 assert.equal(wibPendingAtScan({...p,validFrom:midnight},midnight+120).status,'cancelled');
});
test('no forced midnight policy without explicit setting; applies to non-gold too when enabled',()=>{
 assert.equal(advanceGoldenSignal(trade({wibSessionPolicy:false}),bar(midnight-300)).status,'active');
 assert.equal(advanceGoldenSignal(trade({market:'BTCUSDT'}),bar(midnight-300)).status,'cut');
});
test('cut uses net pips, not R; crypto uses quote units and missing exits never invent profit',()=>{
 const market={id:'XAUUSD',category:'Metals',precision:2};
 assert.equal(goldenRealizedMove({side:'buy',status:'cut',entry:100,exit:102,costs:{spread:.3,commission:.1}},market),'+16 pips');
 assert.equal(goldenRealizedMove({side:'sell',status:'cut',entry:100,exit:102,costs:{spread:.3,commission:.1}},market),'-24 pips');
 assert.equal(goldenRealizedMove({side:'buy',status:'cut',entry:100,exit:102},{id:'BTCUSDT',category:'Crypto',quote:'USDT',precision:2}),'+2 USDT');
 assert.equal(goldenRealizedMove({side:'buy',status:'cut',entry:100,exit:null},market),null);
});
test('directional pressure is symmetric, causal, and requires closed contiguous candles',()=>{
 const closes=[100,100.2,100.1,100.5,100.4,101.2,102,102.5];
 const make=xs=>xs.map((c,i)=>bar(i*300,c-.15,c+.2,c-.25,c));
 const bars=make(closes),values=bars.map(()=>({atr:1}));
 assert.equal(goldDirectionPressure(bars,values,7),1);
 const mirrored=bars.map(b=>({...b,open:200-b.open,close:200-b.close,high:200-b.low,low:200-b.high}));
 assert.equal(goldDirectionPressure(mirrored,values,7),-1);
 assert.equal(goldDirectionPressure([...bars.slice(0,7),{...bars[7],closed:false}],values,7),0);
 assert.equal(goldDirectionPressure([...bars,{...bar(2400,102,200,1,1)}],values,7),1);
});
test('opposite confirmed M5 pressure cancels only unfilled pending, not an existing filled result',()=>{
 const p=trade({status:'pending',goldAdaptiveDirection:true,filledAt:null,fillObservedAt:null,wibSessionPolicy:false});
 const b={...bar(midnight-300,102,103,101,102),goldDirectionPressure:-1};
 assert.equal(advanceGoldenSignal(p,b).status,'cancelled');
 assert.equal(advanceGoldenSignal(trade({wibSessionPolicy:false,goldAdaptiveDirection:true}),b).status,'active');
});
test('integration: new replay never publishes at blocked times, never reverses, and keeps existing result intact',()=>{
 const input=JSON.parse(readFileSync(new URL('./fixtures/xau-snr-dec09.json',import.meta.url)));
 const options={wibSessionPolicy:true,goldAdaptiveDirection:true};
 const baseline=evaluateGoldenSignals({...input,mode:'technical-replay'});
 const prior=baseline.signals.find(s=>['tp','sl','cut'].includes(s.status));assert.ok(prior);
 const report=evaluateGoldenSignals({...input,mode:'technical-replay',options});
 assert.equal(report.config.wibSessionPolicy,true);assert.equal(report.config.goldAdaptiveDirection,true);
 assert.ok(report.signals.every(s=>!s.reverseAtActivation&&!s.activationSource&&!wibSessionBlocked(s.createdAt)));
 const old={...prior,version:'4.40.1'};
 const preserved=evaluateGoldenSignals({...input,mode:'technical-replay',previousSignals:[old],options:{...options,replayFrom:input.asOf}});
 assert.deepEqual(preserved.signals.find(s=>s.id===old.id),old);
});
