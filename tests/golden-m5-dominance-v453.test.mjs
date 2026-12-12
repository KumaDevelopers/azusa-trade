import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evaluateGoldenSignals,advanceGoldenSignal} from '../lib/golden-engine.mjs';
const {original,frames}=JSON.parse(readFileSync(new URL('./fixtures/xauusd-2026-12-11-m5-conflict.json',import.meta.url),'utf8'));
const switchAt=1797005340, at=original.resolvedAt;
const options={goldAdaptiveDirection:true,wibSessionPolicy:true,goldM5ReverseOnActivation:false};
function active(mode,extra={}) {
  return {...original,mode,status:'active',lastEvaluatedAt:original.fillObservedAt,exit:null,r:null,resolvedAt:null,ambiguous:false, ...extra};
}
function evaluate(mode, prior, input=frames, clock=at, available=true) {
  return evaluateGoldenSignals({market:'XAUUSD',mode,asOf:clock,frames:input,previousSignals:[prior],options,
    frameAvailability:{'1m':{available,checkedAt:clock},'5m':{available:true,checkedAt:clock}},costs:original.costs}).signals.find(s=>s.id===prior.id);
}
for(const mode of ['live','technical-replay'])test(`${mode}: real 11 Dec SELL cuts at 23:09 even with no opposite signal and delayed scan`,()=>{
  const p=active(mode),result=evaluate(mode,p);
  assert.equal(result.status,'cut');assert.equal(result.resolvedAt,switchAt);assert.equal(result.exit,3699.525);
  assert.equal(result.dominanceExit.side,'buy');assert.equal(result.dominanceExit.confirmationTimeframe,'1m');assert.ok(result.r>0);
  assert.equal(result.sl,p.sl);assert.equal(result.tp,p.tp);
});
test('mirror price path: dominant SELL cuts old BUY at same causal observation',()=>{
  const mid=3700,reflect=v=>2*mid-v;
  const mirrored=Object.fromEntries(Object.entries(frames).map(([tf,bars])=>[tf,bars.map(b=>({...b,open:reflect(b.open),close:reflect(b.close),high:reflect(b.low),low:reflect(b.high)}))]));
  const p=active('technical-replay',{side:'buy',entry:reflect(original.entry),sl:reflect(original.sl),tp:reflect(original.tp)});
  const result=evaluate('technical-replay',p,mirrored);
  assert.equal(result.status,'cut');assert.equal(result.resolvedAt,switchAt);assert.equal(result.dominanceExit.side,'sell');
  assert.ok(result.r>0);
});
test('no lookahead: before confirmation, or after only the first close, old position remains active',()=>{
 const p=active('technical-replay');assert.equal(evaluate('technical-replay',p,frames,switchAt-60).status,'active');
 const full=evaluate('technical-replay',p,frames,switchAt);
 assert.equal(full.status,'cut');assert.equal(full.resolvedAt,switchAt);
});
test('normal SL in confirmation candle wins; missing/closed-old evidence never invents cut',()=>{
 const p=active('technical-replay',{entry:3697,sl:3699.5,lastEvaluatedAt:switchAt-60});
 const result=evaluate('technical-replay',p);
 assert.equal(result.status,'sl');assert.equal(result.dominanceExit,undefined);
 const closed=evaluate('technical-replay',original);
 assert.equal(closed.status,'sl');assert.equal(closed.exit,original.exit);assert.equal(closed.resolvedAt,original.resolvedAt);
 const unavailable=evaluate('live',active('live'),frames,at,false);assert.notEqual(unavailable.status,'cut');
});
test('pending without fill cancels; possible or known fill not silently cancelled',()=>{
 const time=switchAt-60;
 const p=active('technical-replay',{status:'pending',filledAt:null,fillObservedAt:null,lastEvaluatedAt:time,entry:3701,sl:3710,tp:3680,expiresAt:at+900});
 const b={time,end:switchAt,open:3696,high:3699.844,low:3695.585,close:3699.425,closed:true,goldM5Dominance:{side:'buy',at:switchAt,timeframe:'1m'}};
 assert.equal(advanceGoldenSignal(p,b).status,'cancelled');
 const filled=advanceGoldenSignal(p,{...b,high:3702});assert.equal(filled.status,'active');
 assert.equal(advanceGoldenSignal({...p,timeframe:'15m'},b).status,'pending');
});
