import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {advanceGoldenSignal,evaluateGoldenSignals,GOLDEN_VERSION} from '../lib/golden-engine.mjs';
import {visibleGoldenSignals,readGoldenLedger} from '../lib/golden-display.mjs';
const start=Date.parse('2026-12-11T08:00:00+07:00')/1000;
const midnight=Date.parse('2026-12-12T00:00:00+07:00')/1000;
const bar=(time,open,high,low,close)=>({time,end:time+300,open,high,low,close,closed:true});
const trigger=(side,market='XAUUSD',at=start)=>{
  const d=side==='buy'?1:-1;
  return {id:`m15-${market}-${side}`,setupKey:`key-${market}-${side}`,version:GOLDEN_VERSION,market,timeframe:'15m',executionTimeframe:'5m',mode:'live',method:'test',side,status:'pending',reverseAtActivation:true,wibSessionPolicy:true,entry:100,entryLow:99.9,entryHigh:100.1,sl:100-d*2,tp:100+d*3,createdAt:at,validFrom:at,lastEvaluatedAt:at,expiresAt:at+1800,tick:.01,costs:{spread:.1,commission:.05,slippage:.05}};
};
for(const side of ['buy','sell']){
  test(`XAU M15 ${side} reverses on observed activation; mirrored stop/target and correct later exit`,()=>{
    const p=trigger(side),d=side==='buy'?1:-1;
    const fill=side==='buy'?bar(start,101,102,99,100.5):bar(start,99,101,98,100.5);
    assert.equal(visibleGoldenSignals([p],start).length,0);
    const a=advanceGoldenSignal(p,fill);
    assert.equal(a.status,'active');assert.equal(a.side,side==='buy'?'sell':'buy');
    assert.equal(a.entry,100.5);assert.equal(a.sl,100.5+d*2);assert.equal(a.tp,100.5-d*3);
    assert.equal(a.riskWithCosts,2.2);assert.equal(a.netRR,1.29545455);
    assert.equal(a.activationSource.side,side);assert.equal(a.filledAt,fill.end);assert.equal(a.createdAt,fill.end);
    assert.equal(a.fillEvidence.kind,'activation-close-market-virtual');
    assert.deepEqual(advanceGoldenSignal(a,fill),a);
    assert.equal(visibleGoldenSignals([a],fill.end).length,1);
    const tp=side==='buy'?bar(fill.end,100,101,97,98):bar(fill.end,101,104,100,103);
    const sl=side==='buy'?bar(fill.end,101,103,100,103):bar(fill.end,100,101,98,98);
    assert.equal(advanceGoldenSignal(a,tp).status,'tp');assert.equal(advanceGoldenSignal(a,sl).status,'sl');
    assert.ok(readGoldenLedger({version:'golden-v3.0',market:'XAUUSD',source:'test',signals:[a]},{market:'XAUUSD',source:'test'}));
  });
}
test('M15 reverse flag cannot activate a non-XAU market',()=>{
  for(const market of ['EURUSD','BTCUSDT']){
    const a=advanceGoldenSignal(trigger('sell',market),bar(start,99,101,98,100.5));
    assert.equal(a.side,'sell');assert.equal(a.activationSource,undefined);
  }
});
test('M15 reverse requires the opt-in flag: ordinary and pre-upgrade positions are not reversed',()=>{
  const p={...trigger('sell'),reverseAtActivation:undefined,version:'4.45.0'};
  const a=advanceGoldenSignal(p,bar(start,99,101,98,100.5));
  assert.equal(a.side,'sell');assert.equal(a.activationSource,undefined);
  assert.equal(a.status,'active');
});
test('M15 reverse cannot activate at midnight; an already active M15 cuts at the boundary',()=>{
  const p=trigger('sell','XAUUSD',midnight-300);
  const blocked=advanceGoldenSignal(p,bar(midnight-300,99,101,98,100.5));
  assert.equal(blocked.status,'cancelled');assert.equal(blocked.activationSource,undefined);
  const a=advanceGoldenSignal(trigger('sell','XAUUSD',midnight-600),bar(midnight-600,99,101,98,100.5));
  assert.equal(a.status,'active');assert.equal(a.side,'buy');
  const cut=advanceGoldenSignal(a,bar(midnight-300,100.5,101.5,100,101));
  assert.equal(cut.status,'cut');assert.equal(cut.sessionExit,true);assert.ok(cut.r>0);assert.equal(cut.resolvedAt,midnight);
  const loss=advanceGoldenSignal(a,bar(midnight-300,100.5,101,99,99.5));
  assert.equal(loss.status,'cut');assert.ok(loss.r<0);
});
const {newsSchedule,...data}=JSON.parse(readFileSync(new URL('./fixtures/xau-m30-reverse-dec11.json',import.meta.url)));
const options={goldAdaptiveDirection:true,wibSessionPolicy:true,newsSchedule,goldM5ReverseOnActivation:false,goldM30ReverseOnActivation:true};
const replay=extra=>evaluateGoldenSignals({...data,mode:'technical-replay',...extra,options:{...options,...extra?.options}});
test('M15 opt-in replay changes M15 only in the fixture, preserving existing M30 reverse',()=>{
  const prior=replay();const next=replay({options:{goldM15ReverseOnActivation:true}});
  assert.equal(prior.config.goldM15ReverseOnActivation,false);assert.equal(next.config.goldM15ReverseOnActivation,true);
  const baseline=prior.signals.filter(s=>s.timeframe==='15m'&&!s.reverseAtActivation);
  const reversed=next.signals.filter(s=>s.timeframe==='15m'&&s.activationSource);
  assert.equal(baseline.filter(s=>s.status==='sl').length,2);
  assert.equal(reversed.length,2);assert.ok(reversed.every(s=>s.market==='XAUUSD'&&s.side!==s.activationSource.side));
  assert.equal(reversed.filter(s=>s.status==='tp').length,1);
  assert.equal(reversed.filter(s=>s.status==='cut'&&s.r>0).length,1);
  assert.equal(reversed.filter(s=>s.status==='sl').length,0);
  assert.ok(reversed.every(s=>s.m15WideRisk===true && Math.abs(s.entry-s.sl)>=10-1e-8 && Math.abs(s.entry-s.sl)<=13+1e-8 && Math.abs(s.tp-s.entry)>=12-1e-8 && Math.abs(s.tp-s.entry)<=20+1e-8));
  const example=reversed.find(s=>s.entry===3655.55);assert.equal(example.sl,3645.55);assert.equal(example.tp,3670.05);assert.equal(example.status,'tp');
  assert.ok(next.signals.filter(s=>s.reverseAtActivation||s.activationSource).every(s=>['15m','30m'].includes(s.timeframe)));
  for(const tf of ['5m','30m','1h','4h','1d','1w'])assert.deepEqual(next.signals.filter(s=>s.timeframe===tf),prior.signals.filter(s=>s.timeframe===tf));
  const old={...baseline.find(s=>s.status==='sl'),version:'4.45.0'};
  const resumed=replay({previousSignals:[old],options:{goldM15ReverseOnActivation:true,replayFrom:data.asOf}});
  assert.deepEqual(resumed.signals.find(s=>s.id===old.id),old);
});
test('M15 reverse trigger survives a resumed replay',()=>{
  const p={...trigger('sell'),mode:'technical-replay'};
  const r=evaluateGoldenSignals({market:'XAUUSD',mode:'technical-replay',frames:{},asOf:start,previousSignals:[p],options:{...options,goldM15ReverseOnActivation:true,replayFrom:start}});
  assert.equal(r.signals.find(s=>s.id===p.id)?.status,'pending');
});
