import test from 'node:test';
import assert from 'node:assert/strict';
import {CRYPTO_COST_MODEL,cryptoRateCosts,looksLikeLegacyCryptoDefault,toCryptoRateModel} from '../lib/golden-crypto-costs.mjs';
import {initialGoldenCosts,validateCosts} from '../lib/golden-display.mjs';
import {mixedReplayPath} from '../lib/golden-replay-path.mjs';
import {goldM5QualityIssue,canUseShallowGoldM5Entry} from '../lib/golden-m5-quality.mjs';
import {attainableForexTarget} from '../lib/golden-forex-targets.mjs';
import {advanceGoldenSignal,evaluateGoldenSignals} from '../lib/golden-engine.mjs';
import {byId} from '../lib/instruments.mjs';
const bar=(t,e,o=100,h=103,l=97,c=101)=>({time:t,end:e,open:o,high:h,low:l,close:c,closed:true,volume:1});
test('legacy default fingerprint is recognized but conversion remains explicit',()=>{
 const old=cryptoRateCosts(63393.37);assert.ok(looksLikeLegacyCryptoDefault(old));
 assert.equal(old.rateModel,undefined);assert.equal(looksLikeLegacyCryptoDefault({...old,commission:old.commission+1}),false);
 const model=toCryptoRateModel(old);assert.equal(model.rateModel,CRYPTO_COST_MODEL);assert.equal(old.rateModel,undefined);
 assert.ok(validateCosts(model));assert.equal(initialGoldenCosts(byId.BTCUSDT,47000).rateModel,CRYPTO_COST_MODEL);
 assert.equal(initialGoldenCosts(byId.EURUSD,1.1).rateModel,undefined);
 const r=cryptoRateCosts(47000);assert.ok(Math.abs(r.commission-94)<1e-8);assert.ok(r.spread+r.commission<old.spread+old.commission);
});
test('rate model is per price, legacy fixed and ledger costs remain unchanged',()=>{
 const prices=[47000,63393.37];const costs={...cryptoRateCosts(63393.37)};
 for(const p of prices){const frames={'5m':[bar(0,300,p,p+2,p-2,p)]};const raw={market:'BTCUSDT',frames,asOf:301,mode:'technical-replay'};
  const fixed=evaluateGoldenSignals({...raw,costs});const variable=evaluateGoldenSignals({...raw,costs:toCryptoRateModel(costs)});
  assert.equal(fixed.assumptions.commission,costs.commission);assert.equal(variable.assumptions.commission,cryptoRateCosts(p).commission);
 }
 const prior={id:'p',version:'4.20.0',market:'BTCUSDT',timeframe:'5m',mode:'live',side:'buy',status:'tp',entry:47000,sl:46500,tp:47500,createdAt:0,lastEvaluatedAt:300,expiresAt:900,costs};
 const next=evaluateGoldenSignals({market:'BTCUSDT',asOf:301,previousSignals:[prior],costs:toCryptoRateModel(costs)});
 assert.deepEqual(next.signals[0].costs,costs);assert.equal(next.signals[0].status,'tp');
});
test('replay uses complete fine intervals, not overlapping coarse and fine, and observed tail',()=>{
 const src=[bar(0,900),bar(900,1800)];const fine=[bar(900,1200),bar(1200,1500),bar(1500,1800),bar(1800,2100),bar(2400,2700)];
 const actual=mixedReplayPath(src,fine);assert.deepEqual(actual.map(b=>[b.time,b.end]),[[0,900],[900,1200],[1200,1500],[1500,1800],[1800,2100]]);
 const missing=mixedReplayPath(src,fine.filter(b=>b.time!==1200));assert.deepEqual(missing.map(b=>[b.time,b.end]),[[0,900],[900,1800],[1800,2100]]);
});
test('fine M5 tail can settle an active position before next coarse candle closes',()=>{
 const s={version:'4.20.0',status:'active',side:'buy',entry:100,sl:95,tp:104,createdAt:0,validFrom:0,lastEvaluatedAt:900,expiresAt:1800,riskWithCosts:5,costs:{spread:0,commission:0,slippage:0}};
 const path=mixedReplayPath([bar(0,900)],[bar(900,1200,101,105,100,104)]);
 const done=path.reduce((a,b)=>advanceGoldenSignal(a,b),s);assert.equal(done.status,'tp');assert.equal(done.resolvedAt,1200);
});
for(const side of [1,-1])test(`M5 Gold range and micro continuation reject opposing trend/leg, side ${side}`,()=>{
 const bars=Array.from({length:12},(_,i)=>({close:100-side*i,closed:true}));
 const values=bars.map(()=>({trend:-side,structureSide:0,atr:2}));
 const x={bars,values,index:11,side,method:'range-rotation',rangeRoute:true,htf:[]};
 assert.match(goldM5QualityIssue(x),/tren sumber/);assert.match(goldM5QualityIssue({...x,method:'gold-m5-micro-retest',rangeRoute:false}),/koreksi/);
 assert.match(goldM5QualityIssue({...x,htf:[{structureSide:-side}]}),/HTF/);
 values[11]={trend:side,structureSide:side,atr:2};assert.equal(goldM5QualityIssue({...x,method:'gold-m5-micro-retest',rangeRoute:false}),null);
 assert.equal(canUseShallowGoldM5Entry('range-rotation'),false);assert.equal(canUseShallowGoldM5Entry('gold-m5-sweep'),false);assert.equal(canUseShallowGoldM5Entry('gold-m5-compact-retest'),true);
});
for(const side of [1,-1])test(`forex target uses nearest tick satisfying floor/RR but never exceeds confirmed cap (${side})`,()=>{
 const x={entry:1.1,close:1.1+side*.0005,side,riskWithCosts:.001,roundTrip:.00005,minPips:30,pip:.0001,tick:.00001,cap:side*1.1+.006};
 const target=attainableForexTarget(x);assert.ok(target);assert.ok((side*(target-x.entry)-x.roundTrip)/x.pip>=30-1e-8);assert.ok(side*(target-x.entry)<.00307);
 assert.equal(attainableForexTarget({...x,cap:side*1.1+.002}),null);
});
