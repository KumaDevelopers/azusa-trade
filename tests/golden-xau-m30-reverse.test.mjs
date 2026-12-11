import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {advanceGoldenSignal, evaluateGoldenSignals, GOLDEN_VERSION} from '../lib/golden-engine.mjs';
import {visibleGoldenSignals} from '../lib/golden-display.mjs';
import {readGoldenLedger} from '../lib/golden-display.mjs';
const start = Date.parse('2026-12-11T08:00:00+07:00')/1000;
const bar = (time,open,high,low,close) => ({time,end:time+300,open,high,low,close,closed:true});
const trigger = (side, timeframe='30m', market='XAUUSD', at=start) => {
  const d=side==='buy'?1:-1;
  return {id:`test-${market}-${timeframe}-${side}`,setupKey:`key-${timeframe}-${side}`,version:GOLDEN_VERSION,market,timeframe,executionTimeframe:'5m',mode:'live',method:'test',side,status:'pending',reverseAtActivation:true,wibSessionPolicy:true,entry:100,entryLow:99.9,entryHigh:100.1,sl:100-d*2,tp:100+d*3,createdAt:at,validFrom:at,lastEvaluatedAt:at,expiresAt:at+1800,tick:.01,costs:{spread:.1,commission:.05,slippage:.05}};
};
for(const side of ['buy','sell']) {
  test(`XAU M30 reverse ${side}, mirror distances and resolve only after activation close`,()=>{
    const p=trigger(side),d=side==='buy'?1:-1;
    const fill=side==='buy'?bar(start,101,102,99,100.5):bar(start,99,101,98,100.5);
    assert.deepEqual(visibleGoldenSignals([p],start),[]);
    const active=advanceGoldenSignal(p,fill);
    assert.equal(active.status,'active');assert.equal(active.side,side==='buy'?'sell':'buy');
    assert.equal(active.activationSource.side,side);assert.equal(active.entry,100.5);
    assert.equal(active.sl,100.5+d*2);assert.equal(active.tp,100.5-d*3);
    assert.equal(active.riskWithCosts,2.2);assert.equal(active.netRR,1.29545455);
    assert.equal(active.createdAt,fill.end);assert.equal(active.filledAt,fill.end);
    assert.equal(active.fillEvidence.kind,'activation-close-market-virtual');
    assert.equal(visibleGoldenSignals([active],fill.end).length,1);
    assert.deepEqual(advanceGoldenSignal(active,fill),active);
    const tp=side==='buy'?bar(fill.end,100,101,97,98):bar(fill.end,101,104,100,103);
    const sl=side==='buy'?bar(fill.end,101,103,100,103):bar(fill.end,100,101,98,98);
    assert.equal(advanceGoldenSignal(active,tp).status,'tp');
    assert.equal(advanceGoldenSignal(active,sl).status,'sl');
    assert.ok(readGoldenLedger({version:'golden-v3.0',market:'XAUUSD',source:'test',signals:[active]},{market:'XAUUSD',source:'test'}));
  });
}
test('M30 cannot activate at midnight; an existing active M30 is held',()=>{
  const midnight=Date.parse('2026-12-12T00:00:00+07:00')/1000;
  const pending=trigger('sell','30m','XAUUSD',midnight-300);
  assert.equal(advanceGoldenSignal(pending,bar(midnight-300,99,101,98,100.5)).status,'cancelled');
  const prior=trigger('sell','30m','XAUUSD',midnight-600);
  const active=advanceGoldenSignal(prior,bar(midnight-600,99,101,98,100.5));
  assert.equal(active.status,'active');
  assert.equal(advanceGoldenSignal(active,bar(midnight-300,100.5,101,100,100.5)).status,'active');
});
test('execution guard never reverses non-Gold M30 or other TF even if incorrectly flagged',()=>{
  for(const [tf,market] of [['30m','EURUSD'],['30m','BTCUSDT'],['15m','XAUUSD'],['1h','XAUUSD'],['4h','XAUUSD'],['1d','XAUUSD'],['1w','XAUUSD']]){
    const p=trigger('sell',tf,market);
    const active=advanceGoldenSignal(p,bar(start,99,101,98,100.5));
    assert.equal(active.side,'sell');assert.equal(active.activationSource,undefined);
  }
});
const input=JSON.parse(readFileSync(new URL('./fixtures/xau-m30-reverse-dec11.json',import.meta.url)));
const {newsSchedule,...data}=input;
const options={goldAdaptiveDirection:true,wibSessionPolicy:true,newsSchedule,goldM5ReverseOnActivation:false};
const replay=extra=>evaluateGoldenSignals({...data,mode:'technical-replay',...extra,options:{...options,...extra?.options}});
test('diagnostic replay reverses only XAU M30; disabled is the baseline; previous outcomes are retained',()=>{
  const baseline=replay();const next=replay({options:{goldM30ReverseOnActivation:true}});
  const reversed=next.signals.filter(s=>s.activationSource);
  assert.equal(reversed.length,2);assert.ok(reversed.every(s=>s.market==='XAUUSD'&&s.timeframe==='30m'&&s.side!==s.activationSource.side&&s.status==='tp'));
  assert.equal(baseline.signals.filter(s=>s.timeframe==='30m'&&s.status==='sl').length,2);
  assert.ok(next.signals.filter(s=>s.reverseAtActivation).every(s=>s.timeframe==='30m'));
  for(const tf of ['5m','1h','4h','1d','1w']) assert.deepEqual(next.signals.filter(s=>s.timeframe===tf),baseline.signals.filter(s=>s.timeframe===tf));
  const old={...baseline.signals.find(s=>s.timeframe==='30m'&&s.status==='sl'),version:'4.44.0'};
  const resumed=replay({previousSignals:[old],options:{goldM30ReverseOnActivation:true,replayFrom:data.asOf}});
  assert.deepEqual(resumed.signals.find(s=>s.id===old.id),old);
});
test('M30 reverse trigger survives the adaptive-direction upgrade rule',()=>{
  const old={...trigger('sell','30m','XAUUSD',start),mode:'technical-replay',version:'4.45.0'};
  const report=evaluateGoldenSignals({market:'XAUUSD',mode:'technical-replay',frames:{},asOf:start,previousSignals:[old],options:{goldAdaptiveDirection:true,goldM30ReverseOnActivation:true,wibSessionPolicy:true,replayFrom:start}});
  assert.equal(report.signals.find(s=>s.id===old.id)?.status,'pending');
});
