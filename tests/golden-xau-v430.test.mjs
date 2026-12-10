import {test} from 'node:test';
import assert from 'node:assert/strict';
import {advanceGoldenSignal,evaluateGoldenSignals,GOLDEN_VERSION,GOLDEN_FRAMES} from '../lib/golden-engine.mjs';
import {frames as periods} from '../lib/instruments.mjs';
import {goldFineReplayPath} from '../lib/golden-xau-replay.mjs';
import {goldReentryIssue,goldM5StructureSetups} from '../lib/golden-gold-m5-structure.mjs';
import {goldenResultLabel} from '../lib/golden-result-label.mjs';
const T=1796803500;
const bar=(t,o,h,l,c,period=60,closed=true)=>({time:t,end:t+period,open:o,high:h,low:l,close:c,volume:100,closed});
const pending=(extra={})=>({id:'gold-pending',setupKey:'pending',version:GOLDEN_VERSION,market:'XAUUSD',timeframe:'1h',executionTimeframe:'1m',mode:'live',method:'trend-pullback',side:'buy',status:'pending',entry:3760.03,entryLow:3759.9,entryHigh:3760.1,sl:3745.45,tp:3780.79,tick:.01,createdAt:T-12,validFrom:T,lastEvaluatedAt:T-12,expiresAt:T+3600,filledAt:null,riskWithCosts:15.08,costs:{spread:.3,commission:.1,slippage:.1},reasons:[],...extra});
const macro=t=>({available:true,fresh:true,allowNewSignals:true,blocked:false,bias:'neutral',knownAt:t,validUntil:t+60,reason:'test neutral macro'});

test('Gold M1: coarse H1/M5 wick, forming M1 and pre-validity wick cannot activate',()=>{
 const s=pending();
 for(const b of [bar(T,3767,3775,3759,3770,300),bar(T,3767,3775,3759,3770,3600),bar(T,3767,3775,3759,3770,60,false),bar(T-60,3767,3775,3759,3770)]) assert.equal(advanceGoldenSignal(s,b).status,'pending');
});
test('Gold M1: limit stays pending without price penetration; fill evidence is exact observed interval',()=>{
 const s=pending();const a=advanceGoldenSignal(s,bar(T,3767,3775,3760.04,3770));assert.equal(a.status,'pending');assert.equal(a.filledAt,null);
 const b=advanceGoldenSignal(a,bar(T+60,3767,3775,3759.99,3770));assert.equal(b.status,'active');assert.equal(b.fillPrice,s.entry);assert.deepEqual(b.fillEvidence,{from:T+60,to:T+120,low:3759.99,high:3775,open:3767,price:s.entry,periodSeconds:60,observedAt:T+120,kind:'closed-ohlc-virtual'});
 const loss=advanceGoldenSignal(b,bar(T+120,3760,3762,3744,3746));assert.equal(loss.status,'sl');assert.ok(loss.r<0);
});
test('Gold M1: sell symmetric, before valid open beyond SL cancels, no data gap fill',()=>{
 const s=pending({side:'sell',entry:3760.03,sl:3770,tp:3740});
 assert.equal(advanceGoldenSignal(s,bar(T,3759,3760.02,3755,3758)).status,'pending');
 assert.equal(advanceGoldenSignal(s,bar(T,3759,3760.05,3755,3758)).status,'active');
 assert.equal(advanceGoldenSignal(s,bar(T,3771,3772,3770,3771)).status,'cancelled');
 assert.equal(advanceGoldenSignal(s,bar(T+60,3759,3761,3755,3758)).status,'unresolved');
});
test('Gold LIVE M1 ledger uses only M1 and never upgrades an unfilled order using M5 fallback',()=>{
 const s=pending(), coarse=bar(T,3767,3775,3759,3770,300);
 const run=(fine,available=true)=>evaluateGoldenSignals({market:'XAUUSD',frames:{'5m':[coarse],'1m':fine},frameAvailability:{'1m':{available,checkedAt:T+300}},asOf:T+300,mode:'live',macroAt:macro,previousSignals:[s]}).signals.find(x=>x.id===s.id);
 assert.equal(run([],false).status,'pending');
 const fine=[bar(T,3767,3770,3760.04,3765),bar(T+60,3765,3769,3761,3768),bar(T+120,3768,3775,3762,3771),bar(T+180,3771,3773,3764,3770),bar(T+240,3770,3773,3763,3771)];
 assert.equal(run(fine).status,'pending');
 const real=run(fine.map((b,i)=>i===2?{...b,low:3759.99}:b));assert.equal(real.status,'active');assert.equal(real.fillObservedAt,T+180);
});
test('Gold replay path does not reuse higher-timeframe overlapping low or high',()=>{
 const old=bar(T-3600,3765,3770,3761,3765,3600),overlap=bar(T,3765,3785,3740,3765,3600), fine=[bar(T,3765,3770,3762,3765,300),bar(T+300,3765,3770,3761,3765,300)];
 assert.deepEqual(goldFineReplayPath([old,overlap],fine),[old,...fine]);
 const s=pending({mode:'technical-replay',executionTimeframe:'1h'});assert.equal(fine.reduce((q,b)=>advanceGoldenSignal(q,b),s).status,'pending');
});
test('Gold reentry uses only past resolved losses and new structure; no rewriting history',()=>{
 const s=pending({timeframe:'5m',sourceClosedAt:T-30,confirmationClosedAt:T-30});
 const old={...s,status:'sl',resolvedAt:T-20,r:-1};
 assert.match(goldReentryIssue([old],s,{structureSide:0},300),/struktur baru/);
 assert.equal(goldReentryIssue([{...old,resolvedAt:T+30}],s,{structureSide:0},300),null);
 const next={...s,confirmationClosedAt:T+20,createdAt:T+30};
 assert.match(goldReentryIssue([old,{...old,resolvedAt:T-5}],next,{structureSide:0},300),/dua posisi rugi/);
 assert.equal(goldReentryIssue([old,{...old,resolvedAt:T-5}],next,{structureSide:1},300),null);
});
test('Gold labels distinguish LIVE from SIM and show fill observation instead of invented exact fill',()=>{
 const s=advanceGoldenSignal(pending(),bar(T,3765,3770,3759.99,3765));
 const market={id:'XAUUSD',category:'Metals',precision:2,quote:'USD'};
 assert.match(goldenResultLabel(s,market),/^LIVE · Signal Buy ACTIVE/);
 assert.match(goldenResultLabel({...s,mode:'technical-replay'},market),/^SIM · Signal Buy ACTIVE/);
 assert.match(goldenResultLabel(s,market),/Fill teramati.*\(M1\)/);
});
const flat=(tf,end=T)=>Array.from({length:100},(_,i)=>bar(end-(100-i)*periods[tf],3750,3750.8,3749.2,3750,periods[tf]));
function rangeFixture(){const fs=Object.fromEntries(GOLDEN_FRAMES.map(f=>[f,flat(f)]));const a=fs['5m'];for(let i=0;i<a.length;i++){const close=3750+3.3*Math.sin((i+1)*Math.PI*2/10),open=3750+3.3*Math.sin(i*Math.PI*2/10);Object.assign(a[i],{open,close,high:Math.max(close,open)+.55,low:Math.min(close,open)-.55});}Object.assign(a.at(-1),{open:a.at(-2).close,close:3748.9,high:3749.08,low:Math.min(a.at(-2).close,3748.9)-.4});return fs;}
test('Gold publication uses fresh contiguous M1, fallback M5, and no extra M1 signals',()=>{
 const fs=rangeFixture(),m1=Array.from({length:20},(_,i)=>bar(T-(20-i)*60,3748.9,3749,3748.8,3748.9));
 const input={market:'XAUUSD',frames:{...fs,'1m':m1},asOf:T+5,macroAt:macro,costs:{spread:.01,commission:.01,slippage:.01},mode:'live'};
 const fresh=evaluateGoldenSignals({...input,frameAvailability:{'1m':{available:true,checkedAt:T+3}}});
 const sig=fresh.signals.find(x=>x.timeframe==='5m');assert.ok(sig);assert.equal(sig.executionTimeframe,'1m');assert.equal(sig.validFrom,T+60);assert.equal(sig.status,'pending');assert.equal(sig.filledAt,null);assert.ok(sig.netRR>=1.3);assert.equal(fresh.coverage['1m'].cap,180);assert.ok(fresh.signals.every(x=>x.timeframe!=='1m'));
 const stale=evaluateGoldenSignals({...input,frameAvailability:{'1m':{available:true,checkedAt:T-100}}}).signals.find(x=>x.timeframe==='5m');assert.ok(stale);assert.equal(stale.executionTimeframe,'5m');assert.equal(stale.validFrom,T+300);
});
test('Gold SIM M5 uses only M1 history available at decision, not a later arrival',()=>{
 const fs=rangeFixture();fs['5m']=fs['5m'].slice(-55);
 const m1=Array.from({length:20},(_,i)=>bar(T-(20-i)*60,3748.9,3749,3748.8,3748.9));
 const input={market:'XAUUSD',frames:fs,asOf:T+5,costs:{spread:.01,commission:.01,slippage:.01},mode:'technical-replay'};
 const run=fine=>evaluateGoldenSignals({...input,frames:{...fs,'1m':fine}}).signals.filter(x=>x.timeframe==='5m');
 const ready=run(m1);assert.ok(ready.length);assert.ok(ready.some(x=>x.executionTimeframe==='1m'));
 const short=run(m1.slice(-10));assert.ok(short.length);assert.ok(short.every(x=>x.executionTimeframe==='5m'));
});
test('a pending Gold SIM M1 checkpoint waits for minute evidence after refresh',()=>{
 const order=pending({mode:'technical-replay',timeframe:'5m'});
 const input={market:'XAUUSD',mode:'technical-replay',asOf:T+300,
   options:{replayFrom:T},previousSignals:[order]};
 const coarse=bar(T,3761,3762,3759,3760.5,300);
 const missing=evaluateGoldenSignals({...input,frames:{'5m':[coarse]}}).signals.find(s=>s.id===order.id);
 assert.equal(missing.status,'pending');
 const minute=Array.from({length:5},(_,i)=>bar(T+i*60,3761,3762,i===0?3759:3760.7,3761));
 const observed=evaluateGoldenSignals({...input,frames:{'5m':[coarse],'1m':minute}}).signals.find(s=>s.id===order.id);
 assert.equal(observed.status,'active');
 assert.equal(observed.fillEvidence.periodSeconds,60);
});
