import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {byId,markets} from '../lib/instruments.mjs';
import {initialGoldenCosts} from '../lib/golden-display.mjs';
import {evaluateGoldenSignals,advanceGoldenSignal,GOLDEN_VERSION} from '../lib/golden-engine.mjs';
import {CRYPTO_METHODS,CRYPTO_CONTINUATION,CRYPTO_RANGE,cryptoRegime,cryptoSetups,cryptoHigherContext,cryptoPlan} from '../lib/golden-crypto-regime.mjs';
const t=1796802000;
const bar=(time,open,high,low,close,volume=100)=>({time,end:time+300,open,high,low,close,volume,closed:true});
const data=market=>{
 const dir=new URL('../public/snapshots/',import.meta.url);
 const rows=fs.readdirSync(dir).filter(x=>x.startsWith(market+'-')).map(x=>[x.slice(market.length+1,-5),JSON.parse(fs.readFileSync(new URL(x,dir)))]);
 const frames=Object.fromEntries(rows.map(([tf,x])=>[tf,x.bars]));
 return {market,frames,asOf:Math.max(...rows.map(([,x])=>x.updated>1e11?x.updated/1000:x.updated)),costs:initialGoldenCosts(byId[market],frames['5m'].at(-1).close)};
};
const series=()=>Array.from({length:80},(_,i)=>{const c=100+i*.2+Math.sin(i)*.2;return bar(t+i*300,c-.15,c+.4,c-.4,c,100+i%5);});
const features=bars=>bars.map(b=>({fast:b.close-.35,slow:b.close-1,atr:.9,trend:1,efficiency:.4,structureSide:1}));
test('Crypto-only engine dispatch, including ADA and DOGE; no new methods for Gold or FX',()=>{
 for(const m of markets.filter(x=>['Crypto','Metals','Forex'].includes(x.category))){
  const r=evaluateGoldenSignals({market:m.id,asOf:t});
  if(m.category==='Crypto'){assert.deepEqual(r.methods,[...CRYPTO_METHODS]);assert.equal(r.config.cryptoStrategy,'crypto-v429');assert.equal(r.limits.perTimeframe,400);}
  else {assert.ok(!r.methods.some(x=>CRYPTO_METHODS.includes(x)));assert.equal(r.limits.perTimeframe,180);}
 }
});
test('regime is causal, scale invariant, detects extremes and rejects missing/unfinished bars',()=>{
 const bars=series(),v=features(bars),i=65;
 const r=cryptoRegime(bars,v,i);assert.ok(r);assert.equal(r.state,'trend');
 assert.deepEqual(cryptoRegime(bars.slice(0,i+1),v.slice(0,i+1),i),r);
 assert.deepEqual(cryptoSetups(bars.slice(0,i+1),v.slice(0,i+1),i),cryptoSetups(bars,v,i));
 const scaled=bars.map(b=>({...b,open:b.open*.01,high:b.high*.01,low:b.low*.01,close:b.close*.01}));
 const sv=v.map(f=>({...f,fast:f.fast*.01,slow:f.slow*.01,atr:f.atr*.01}));
 const q=cryptoRegime(scaled,sv,i);assert.equal(q.state,r.state);assert.ok(Math.abs(q.atrPct-r.atrPct)<1e-10);
 const shock=structuredClone(bars);shock[i].high+=15;assert.equal(cryptoRegime(shock,v,i).state,'extreme');assert.deepEqual(cryptoSetups(shock,v,i),[]);
 const open=structuredClone(bars);open[i].closed=false;assert.equal(cryptoRegime(open,v,i),null);
 const gap=structuredClone(bars);gap[i-1].end-=60;assert.equal(cryptoRegime(gap,v,i),null);
 const noVolume=bars.map(b=>({...b,volume:null}));assert.equal(cryptoRegime(noVolume,v,i).volRatio,null);assert.deepEqual(cryptoSetups(noVolume,v,i),[]);
});
test('independent HTF policy uses required primary context and never fades strong opposition',()=>{
 const own={trend:1,efficiency:.5,state:'trend',status:'confirmed'};
 const context=(checked,method=CRYPTO_CONTINUATION)=>cryptoHigherContext({checked,side:1,own,method});
 const primary={trend:1,efficiency:.5,state:'trend',status:'confirmed'};
 assert.equal(context([primary,{status:'optional-unavailable'}]).eligible,true);
 assert.equal(context([{status:'unavailable'},primary]).eligible,false);
 assert.equal(context([{...primary,trend:-1}]).eligible,false);
 assert.equal(context([{...primary,trend:-1}],CRYPTO_RANGE).eligible,false);
 assert.equal(context([{...primary,state:'extreme'}]).eligible,false);
});
test('planner does not move structural SL to manufacture a pass after increasing fees',()=>{
 for(const d of [1,-1]){
  const r={atr:2,volScale:1,atrPct:.02},b=bar(t,100,102,98,100);
  const setup={direction:d,method:CRYPTO_RANGE,entry:100-d*1,structure:100-d*3,rangeRoof:100+d*9,cryptoRegime:r};
  const run=fee=>cryptoPlan({setup,bars:[b],index:0,tick:.01,costAt:()=>fee,minRR:1.25,barrierAt:()=>null});
  const low=run({spread:.01,commission:.02,slippage:.01}),high=run({spread:2,commission:3,slippage:1});
  assert.equal(low.stop,high.stop);assert.ok(d*(setup.structure-low.stop)>0);assert.ok(low.netRR>=1.25);assert.ok(d*(setup.rangeRoof-low.target)>0);
  assert.ok(high.roundTrip+high.fee.slippage>high.risk*high.feeRatio||high.netRR<1.25);
 }
});
test('real bundled histories exercise the four new methods with valid causal price plans',()=>{
 const methods=new Set();let count=0;
 for(const market of ['BTCUSDT','ETHUSDT','SOLUSDT','BNBUSDT','XRPUSDT']){
  const input=data(market),r=evaluateGoldenSignals({...input,mode:'technical-replay'});
  assert.equal(r.version,GOLDEN_VERSION);assert.ok(r.signals.length>0,market);
  for(const s of r.signals){
   count++;methods.add(s.method);assert.equal(s.strategyGeneration,'crypto-v429');assert.ok(CRYPTO_METHODS.includes(s.method));
   assert.ok(s.createdAt>=s.sourceClosedAt&&s.validFrom>=s.createdAt);assert.ok(s.netRR>=1.25-1e-7);
   const d=s.side==='buy'?1:-1;assert.ok(d*(s.entry-s.sl)>0&&d*(s.tp-s.entry)>0);
   assert.ok(s.costs.spread+s.costs.commission+s.costs.slippage<=s.risk*.40+1e-6);
   if(s.status==='sl')assert.ok(s.r<0);
   if(s.status==='tp')assert.ok(s.r>0);
  }
  assert.ok(Object.values(r.coverage).every(x=>x.bars<=400));
  const legacy=evaluateGoldenSignals({...input,mode:'technical-replay',options:{cryptoStrategy:'legacy-v428'}});
  assert.ok(legacy.signals.every(s=>!CRYPTO_METHODS.includes(s.method)));
 }
 assert.ok(count>=10);assert.deepEqual([...methods].sort(),[...CRYPTO_METHODS].sort());
});
test('LIVE publishes only after a real closed decision and retains old ledger; no new signals on stale fundamentals',()=>{
 const input=data('XRPUSDT'),replay=evaluateGoldenSignals({...input,mode:'technical-replay'});
 const old=replay.signals.find(s=>s.timeframe==='5m');assert.ok(old);
 const asOf=old.sourceClosedAt+5,base={...input,asOf,mode:'live'};
 const fundamental={available:true,fresh:true,allowNewSignals:true,blocked:false,bias:'neutral',knownAt:asOf-1,validUntil:asOf+120};
 const live=evaluateGoldenSignals({...base,fundamental});
 const newSignal=live.signals.find(s=>s.timeframe==='5m'&&s.method===old.method);assert.ok(newSignal,JSON.stringify(live.candidates));
 assert.equal(newSignal.createdAt,asOf);assert.equal(newSignal.status,'pending');assert.equal(newSignal.filledAt,null);assert.ok(newSignal.validFrom>asOf);
 assert.equal(evaluateGoldenSignals(base).signals.length,0);
 assert.equal(evaluateGoldenSignals({...base,fundamental,frameAvailability:{'15m':{available:false}}}).signals.some(s=>s.timeframe==='5m'),false);
 const historical={...newSignal,id:'old-live',version:'4.28.0',status:'sl',resolvedAt:asOf-5,filledAt:asOf-10,r:-1,method:'crypto-volume-pullback'};
 const seeded=evaluateGoldenSignals({...base,fundamental,previousSignals:[historical]});assert.deepEqual(seeded.signals.find(s=>s.id==='old-live'),historical);
});
test('crypto pending shock cancels only when unfilled; possible fill is unresolved and active loss remains SL',()=>{
 const s={id:'new-crypto',market:'BTCUSDT',version:GOLDEN_VERSION,method:CRYPTO_CONTINUATION,side:'buy',status:'pending',mode:'live',timeframe:'5m',executionTimeframe:'5m',entry:100,sl:98,tp:110,tick:.01,createdAt:t-300,validFrom:t,expiresAt:t+1800,lastEvaluatedAt:t-300,filledAt:null,riskWithCosts:2.1,costs:{spread:.05,commission:.03,slippage:.02}};
 const ref={atr:1,previousClose:104};
 const noFill={...bar(t,104,108,103,106),pendingVolatilityReference:ref};
 assert.equal(advanceGoldenSignal(s,noFill).status,'cancelled');
 const ambiguous={...bar(t,104,105,97,101),pendingVolatilityReference:ref};
 assert.equal(advanceGoldenSignal(s,ambiguous).status,'unresolved');
 const filled={...s,status:'active',filledAt:t-300,lastEvaluatedAt:t};
 assert.equal(advanceGoldenSignal(filled,ambiguous).status,'sl');
});

test('v4.48 protection preserves initial crypto publication rules and price plans',()=>{
 const input=data('XRPUSDT'),old=evaluateGoldenSignals({...input,mode:'technical-replay'}).signals.find(s=>s.timeframe==='5m');assert.ok(old);
 const asOf=old.sourceClosedAt+5,fundamental={available:true,fresh:true,allowNewSignals:true,blocked:false,bias:'neutral',knownAt:asOf-1,validUntil:asOf+120};
 const base={...input,asOf,mode:'live',fundamental};const off=evaluateGoldenSignals(base),on=evaluateGoldenSignals({...base,options:{nonGoldProtection:true}});
 assert.ok(off.signals.length>0);assert.deepEqual(on.signals.map(({nonGoldProtection,...s})=>s),off.signals);assert.ok(on.signals.every(s=>s.nonGoldProtection===true));
});
