import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceGoldenSignal,GOLDEN_VERSION} from '../lib/golden-engine.mjs';
import {goldM15ReverseDistances} from '../lib/golden-xau-m15-risk.mjs';
const start=Date.parse('2026-12-11T08:00:00+07:00')/1000;
const bar=(time,open,high,low,close)=>({time,end:time+300,open,high,low,close,closed:true});
const trigger=(side,extra={})=>{const d=side==='buy'?1:-1;return {id:'wide-'+side,version:GOLDEN_VERSION,market:'XAUUSD',timeframe:'15m',executionTimeframe:'5m',mode:'live',method:'test',side,status:'pending',reverseAtActivation:true,m15WideRisk:true,wibSessionPolicy:true,entry:100,entryLow:99.9,entryHigh:100.1,sl:100-d*7,tp:100+d*10,createdAt:start,validFrom:start,lastEvaluatedAt:start,expiresAt:start+1800,tick:.01,costs:{spread:.3,commission:.1,slippage:.1},atr:8,...extra};};
for(const side of ['buy','sell'])test('Wide M15 '+side+' mirrors correctly, sets new gross ranges and settles only later',()=>{
  const fill=side==='buy'?bar(start,101,102,99,100):bar(start,99,101,98,100);
  const a=advanceGoldenSignal(trigger(side),fill);
  const d=side==='buy'?-1:1;
  assert.equal(a.side,d===1?'buy':'sell');assert.equal(a.status,'active');assert.equal(a.entry,100);
  assert.equal(a.sl,100-d*10);assert.equal(a.tp,100+d*14.5);assert.equal(a.riskWithCosts,10.5);
  assert.equal(a.netRR,1.34285714);assert.deepEqual(advanceGoldenSignal(a,fill),a);
  const tp=d===1?bar(fill.end,100,115,99,115):bar(fill.end,100,101,85,85);
  const sl=d===1?bar(fill.end,100,101,89,89):bar(fill.end,100,111,99,111);
  assert.equal(advanceGoldenSignal(a,tp).status,'tp');assert.equal(advanceGoldenSignal(a,sl).status,'sl');
});
test('Adaptive ATR/wick increases stop up to 130 pips and caps TP at 200 pips',()=>{
  for(const tick of [.001,.01,.1]){
    const p=trigger('sell',{atr:25,tp:60});const d=goldM15ReverseDistances(p,100,1,{low:80,high:102},tick);
    assert.ok(Math.abs(d.stopDistance-13)<1e-8);assert.ok(Math.abs(d.targetDistance-20)<1e-8);
    const mid=goldM15ReverseDistances(trigger('sell',{atr:10.5}),100,1,{low:99,high:102},tick);
    assert.ok(mid.stopDistance>=11.55-1e-8&&mid.stopDistance<=11.65+1e-8);
  }
});
test('Previous unflagged M15 trigger and falsely flagged M30/M5 are not widened',()=>{
  for(const extra of [{m15WideRisk:undefined,version:'4.46.0'},{timeframe:'30m'},{timeframe:'5m'}]){
    const a=advanceGoldenSignal(trigger('sell',extra),bar(start,99,101,98,100));
    assert.equal(a.status,'active');assert.equal(a.sl,93);assert.equal(a.tp,110);
  }
});
test('Non-Gold and old active positions keep their original levels',()=>{
  const a=advanceGoldenSignal(trigger('sell',{market:'EURUSD'}),bar(start,99,101,98,100));assert.equal(a.side,'sell');assert.equal(a.sl,107);assert.equal(a.tp,90);
  const old={...trigger('sell',{version:'4.46.0',m15WideRisk:undefined,reverseAtActivation:undefined}),status:'active',side:'buy',sl:93,tp:110,filledAt:start,fillObservedAt:start};
  const next=advanceGoldenSignal(old,bar(start,100,101,99,100));assert.equal(next.sl,93);assert.equal(next.tp,110);
});
test('Wide M15 still blocks midnight and cuts existing active positions',()=>{
  const midnight=Date.parse('2026-12-12T00:00:00+07:00')/1000;
  const p=trigger('sell',{createdAt:midnight-600,validFrom:midnight-600,lastEvaluatedAt:midnight-600,expiresAt:midnight+900});
  const a=advanceGoldenSignal(p,bar(midnight-600,99,101,98,100));assert.equal(a.status,'active');
  const cut=advanceGoldenSignal(a,bar(midnight-300,100,102,99,101));assert.equal(cut.status,'cut');assert.equal(cut.sessionExit,true);
  const b=advanceGoldenSignal({...p,createdAt:midnight-300,validFrom:midnight-300,lastEvaluatedAt:midnight-300},bar(midnight-300,99,101,98,100));assert.equal(b.status,'cancelled');
});
