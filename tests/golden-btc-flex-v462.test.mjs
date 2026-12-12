import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {BTC_METHODS,BTC_PULLBACK,BTC_RANGE,BTC_RETEST,BTC_SWING,btcFlexSetups,btcFlexContext,btcOffsetPlan,btcBreakoutIssue} from '../lib/golden-btc-flex.mjs';
import {evaluateGoldenSignals,advanceGoldenSignal,GOLDEN_VERSION,GOLDEN_FRAMES,supportsGoldenSignalVersion} from '../lib/golden-engine.mjs';
import {deepenLimitProposal} from '../lib/golden-deeper-limit.mjs';
import {frames as periods} from '../lib/instruments.mjs';
const t=1796974500;
const fee={spread:7,commission:94,slippage:9};
const make=(d,tf)=>{
 const p=periods[tf];
 const bar=(i,o,h,l,c)=>({time:t+i*p,end:t+(i+1)*p,open:o,high:h,low:l,close:c,closed:true,volume:100});
 const b=bar(0,47000,47100,46900,47000);
 const structure=47000-d*650, entry=47000-d*50;
 return {bars:[b],setup:{direction:d,method:BTC_PULLBACK,structure,entry,cryptoRegime:{atr:170,volScale:1,atrPct:170/47000}},index:0,tick:.01,costAt:()=>fee,minRR:1.25,barrierAt:()=>47000+d*2000};
};
for(const tf of GOLDEN_FRAMES)for(const d of [1,-1])test(`${tf} ${d}: final BTC limit preserves 200 offset, structural SL and after-fee RR`,()=>{
 const a=make(d,tf),p=btcOffsetPlan(a);
 assert.equal(p.qualityIssue,null);assert.ok(Math.abs(d*(p.offsetInfo.baseEntry-p.price)-200)<1e-7);
 assert.ok(d*(a.setup.structure-p.stop)>0);assert.ok(d*(p.price-p.stop)>0);assert.ok(p.netRR>=1.25);
 assert.ok(p.roundTrip+p.fee.slippage<=p.risk*.40+1e-7);assert.ok(d*(p.target-47000)>0);
 const high=btcOffsetPlan({...a,costAt:()=>({spread:100,commission:800,slippage:50})});
 assert.ok(high.qualityIssue);assert.equal(high.stop,p.stop,'do not widen structural stop to pass fee gate');
 const shallow=btcOffsetPlan({...a,setup:{...a.setup,structure:47000-d*100}});assert.ok(shallow.qualityIssue);
 const s={market:'BTCUSDT',version:GOLDEN_VERSION,side:d===1?'buy':'sell',status:'pending',entry:p.price,entryLow:p.price-1,entryHigh:p.price+1,sl:p.stop,tp:p.target,tick:.01,limitOffset:p.offsetInfo,risk:p.risk,riskWithCosts:p.riskWithCosts,costs:fee,createdAt:t,validFrom:t,expiresAt:t+900,lastEvaluatedAt:t,mode:'live',timeframe:tf,executionTimeframe:'5m',filledAt:null};
 const proposal={signal:s,reasons:[],minimumNetRR:1.25};assert.deepEqual(deepenLimitProposal(proposal,{close:47000,costAt:()=>fee}),proposal,'no double offset');
 const bar=(time,o,h,l,c)=>({time,end:time+300,open:o,high:h,low:l,close:c,closed:true});
 const before=advanceGoldenSignal(s,bar(t,47000,Math.max(47000,p.price+d*.01),Math.min(47000,p.price+d*.01),47000));
 assert.equal(before.status,'pending');
 const touched=advanceGoldenSignal(before,bar(t+300,47000,Math.max(47000,p.price),Math.min(47000,p.price),47000));assert.equal(touched.status,'active');
});
test('retest rejects shifted entry inside old box for both directions; boundary is causal',()=>{
 for(const d of [1,-1]){
  const rows=Array.from({length:25},(_,i)=>({time:t+i*300,high:101,low:99,close:100,closed:true}));
  const setup={method:BTC_RETEST,direction:d,anchor:rows[20].time,cryptoRegime:{atr:1}};const edge=d===1?101:99;
  assert.ok(btcBreakoutIssue({setup,bars:rows,index:24,entry:edge-d*.01}));
  assert.equal(btcBreakoutIssue({setup,bars:rows,index:24,entry:edge+d*.01}),null);
 }
});
test('new route HTF vetoes missing/extreme/forceful opposition and breakout requires aligned trend',()=>{
 const own={trend:1,structureSide:1,efficiency:.40,state:'trend',status:'confirmed'};
 const row={trend:0,structureSide:0,efficiency:.15,state:'range',status:'confirmed'};
 assert.ok(btcFlexContext({checked:[row],side:1,own,method:BTC_PULLBACK}).eligible);
 assert.equal(btcFlexContext({checked:[row],side:1,own,method:BTC_RETEST}).eligible,false);
 assert.ok(btcFlexContext({checked:[{...row,trend:1}],side:1,own,method:BTC_RETEST}).eligible);
 for(const x of [{...row,status:'unavailable'},{...row,state:'extreme'},{...row,trend:-1,efficiency:.8}])assert.equal(btcFlexContext({checked:[x],side:1,own,method:BTC_RANGE}).eligible,false);
});
test('production dispatch only BTC when fixed offset policy is enabled; prior ledger version supported',()=>{
 assert.ok(supportsGoldenSignalVersion('4.6.1'));
 for(const market of ['BTCUSDT','ETHUSDT','XAUUSD','EURUSD']){
  const r=evaluateGoldenSignals({market,asOf:t,options:{limitEntryOffsetPolicy:true,btcFlexibleRoutes:true,goldFlexibleRoutes:true}});
  assert.equal(r.config.btcFlexibleRoutes,market==='BTCUSDT');assert.equal(r.methods.some(m=>BTC_METHODS.includes(m)),market==='BTCUSDT');
 }
 assert.equal(evaluateGoldenSignals({market:'BTCUSDT',asOf:t,options:{limitEntryOffsetPolicy:true,btcFlexibleRoutes:false}}).config.btcFlexibleRoutes,false);
 const source=fs.readFileSync(new URL('../components/use-golden-signals.ts',import.meta.url),'utf8');assert.equal((source.match(/btcFlexibleRoutes: true/g)||[]).length,2);
});
test('new setup detection is causal and rejects unclosed or discontinuous source',()=>{
 const b=Array.from({length:80},(_,i)=>{const c=47000+i*30+Math.sin(i)*150;return {time:t+i*300,end:t+(i+1)*300,open:c-25,high:c+70,low:c-70,close:c,volume:100,closed:true};});
 const v=b.map(x=>({fast:x.close-30,slow:x.close-150,atr:160}));
 assert.deepEqual(btcFlexSetups(b,v,65),btcFlexSetups(b.slice(0,66),v.slice(0,66),65));
 assert.equal(btcFlexSetups(b.map((x,i)=>i===65?{...x,closed:false}:x),v,65).length,0);
 assert.equal(btcFlexSetups(b.map((x,i)=>i===64?{...x,end:x.end-1}:x),v,65).length,0);
});
