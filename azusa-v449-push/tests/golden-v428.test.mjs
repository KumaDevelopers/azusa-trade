import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceGoldenSignal, defaultForexTargetProfile, GOLDEN_VERSION } from '../lib/golden-engine.mjs';
import { markets } from '../lib/instruments.mjs';
import { regimeSetups, REGIME_PULLBACK } from '../lib/golden-regime-v428.mjs';
const t=1796802000;
const signal=(market,side='buy',extra={})=>({id:'test',version:GOLDEN_VERSION,market,timeframe:'5m',executionTimeframe:'5m',side,mode:'live',status:'pending',entry:100,sl:side==='buy'?98:102,tp:side==='buy'?104:96,createdAt:t-20,validFrom:t,expiresAt:t+900,lastEvaluatedAt:t-20,tick:.01,filledAt:null,riskWithCosts:2.1,costs:{spread:.05,commission:.03,slippage:.02},...extra});
const bar=(time,open,high,low,close)=>({time,end:time+300,open,high,low,close,closed:true});
test('All supported pairs: preactivation invalidation and genuine fill followed by SL',()=>{
 for(const market of markets.filter(x=>['Crypto','Forex','Metals'].includes(x.category))) {
  for(const side of ['buy','sell']) {
   const s=signal(market.id,side), adverse=side==='buy'?97:103;
   const before=bar(t-300,100,104,96,adverse);
   const cancelled=advanceGoldenSignal(s,before);
   assert.equal(cancelled.status,'cancelled',market.id);assert.equal(cancelled.filledAt,null);assert.equal(cancelled.r,null);
   const filled=advanceGoldenSignal(s,side==='buy'?bar(t,101,101,99,100):bar(t,99,101,99,100));
   assert.equal(filled.status,'active');const loss=advanceGoldenSignal(filled,side==='buy'?bar(t+300,100,101,97,98):bar(t+300,100,103,99,102));
   assert.equal(loss.status,'sl');assert.ok(loss.r<0);
  }
 }
});
test('Default Balanced applies to all forex; crypto and metals unaffected',()=>{
 for(const m of markets) assert.equal(defaultForexTargetProfile(m),m.category==='Forex'?'balanced':'extended');
});
test('Regime scan is causal and refuses incomplete or discontinuous confirmation',()=>{
 const bars=Array.from({length:65},(_,i)=>bar(t+i*300,100+i*.3,100.5+i*.3,99.8+i*.3,100.3+i*.3));
 const values=bars.map(b=>({atr:1,fast:b.close-.5,slow:b.close-1,trend:1,efficiency:.4,averageVolume:100}));
 const idx=60;
 for(const profile of ['gold','forex','crypto']){
  const prefix=regimeSetups(profile,'5m',bars.slice(0,idx+1),values.slice(0,idx+1),idx);
  assert.deepEqual(regimeSetups(profile,'5m',bars,values,idx),prefix);
  const incomplete=structuredClone(bars);incomplete[idx].closed=false;assert.deepEqual(regimeSetups(profile,'5m',incomplete,values,idx),[]);
  const gap=structuredClone(bars);gap[idx].time+=60;assert.deepEqual(regimeSetups(profile,'5m',gap,values,idx),[]);
 }
});
