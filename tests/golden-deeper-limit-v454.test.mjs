import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {deepenLimitProposal,deeperLimitOffset} from '../lib/golden-deeper-limit.mjs';
import {evaluateGoldenSignals,advanceGoldenSignal,GOLDEN_FRAMES,GOLDEN_VERSION,supportsGoldenSignalVersion} from '../lib/golden-engine.mjs';
import {initialGoldenCosts} from '../lib/golden-display.mjs';
import {byId} from '../lib/instruments.mjs';
const at=1796974500, fees={spread:.14,commission:0,slippage:.1};
const policy={limitEntryOffsetPolicy:true,goldAdaptiveDirection:true,wibSessionPolicy:true,nonGoldProtection:true};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
function plan(market,frame,side){
 const d=side==='buy'?1:-1,entry=market==='BTCUSDT'?46500:3715,offset=deeperLimitOffset(market),risk=offset*2;
 const signal={id:`${market}:${frame}:${side}`,setupKey:`${market}:${frame}:${side}`,version:GOLDEN_VERSION,market,timeframe:frame,executionTimeframe:'5m',mode:'live',side,method:'test',status:'pending',entry,entryLow:entry-.1,entryHigh:entry+.1,sl:entry-d*risk,tp:entry+d*risk*2,risk,riskWithCosts:risk+fees.spread+fees.slippage,netRR:1.9,costs:fees,tick:.01,createdAt:at,validFrom:at,lastEvaluatedAt:at,expiresAt:at+600,filledAt:null,reasons:[]};
 return {signal,reasons:[],minimumNetRR:1.25,decisionClose:entry+d*offset*.5};
}
for(const market of ['XAUUSD','BTCUSDT']) for(const frame of GOLDEN_FRAMES) for(const side of ['buy','sell'])test(`${market} ${frame} ${side}: exact fixed offset, frozen distances, one application`,()=>{
 const p=plan(market,frame,side), d=side==='buy'?1:-1,offset=deeperLimitOffset(market), args={close:p.decisionClose,costAt:()=>fees};
 const result=deepenLimitProposal(p,args),s=result.signal;
 assert.deepEqual(result.reasons,[]);near(s.entry,p.signal.entry-d*offset);near(s.sl,p.signal.sl-d*offset);near(s.tp,p.signal.tp-d*offset);
 near(s.risk,p.signal.risk);assert.equal(s.status,'pending');assert.equal(s.filledAt,null);assert.equal(s.limitOffset.baseEntry,p.signal.entry);
 assert.equal(s.limitOffset.pips,market==='BTCUSDT'?20:30);assert.equal(s.side,side);assert.equal(s.reverseAtActivation,undefined);
 assert.deepEqual(deepenLimitProposal(result,args),result);
});
function candle(time,open,high,low,close,period=300){return {time,end:time+period,open,high,low,close,closed:true};}
for(const market of ['XAUUSD','BTCUSDT'])for(const side of ['buy','sell'])test(`${market} ${side}: original price cannot fill; shifted entry activates; expired unfilled is CANCEL`,()=>{
 const p=plan(market,'5m',side),d=side==='buy'?1:-1, offset=deeperLimitOffset(market);
 const s=deepenLimitProposal(p,{close:p.decisionClose,costAt:()=>fees}).signal;
 const mk=(time,a,b,c,e)=>{const vals=[a,b,c,e].map(n=>s.entry+d*n);return candle(time,vals[0],Math.max(...vals),Math.min(...vals),vals[3]);};
 const old=advanceGoldenSignal(s,mk(at,offset*1.5,offset*2,offset,offset*1.3));assert.equal(old.status,'pending');
 const active=advanceGoldenSignal(old,mk(at+300,offset*1.3,offset*1.5,-.02,offset*.1));assert.equal(active.status,'active');assert.equal(active.fillPrice,s.entry);assert.equal(active.side,side);
 assert.deepEqual([active.entry,active.tp,active.sl],[s.entry,s.tp,s.sl]);
 const cancelled=advanceGoldenSignal(old,mk(at+300,offset*1.3,offset*1.5,offset*.5,offset*.8));assert.equal(cancelled.status,'cancelled');assert.equal(cancelled.r,null);assert.equal(cancelled.filledAt,null);
 assert.equal(advanceGoldenSignal(s,mk(at+300,offset*1.3,offset*1.5,offset*.5,offset*.8)).status,'unresolved');
 const touch=advanceGoldenSignal(s,mk(at,offset*1.3,offset*1.5,0,offset*.8));assert.equal(touch.status,'active','new policy treats exact touch as a virtual fill');
});
test('TP adjusted only within original target if shifted TP is behind observed close; recalculates BTC costs',()=>{
 const p=plan('BTCUSDT','5m','sell');p.signal.risk=120;p.signal.sl=46620;p.signal.tp=46260;p.signal.riskWithCosts=120.24;
 p.decisionClose=46300;const result=deepenLimitProposal(p,{close:p.decisionClose,costAt:price=>({spread:price*.0002,commission:price*.0008,slippage:price*.0001})});
 const s=result.signal;assert.deepEqual(result.reasons,[]);assert.equal(s.entry,46700);assert.equal(s.sl,46820);assert.ok(s.tp<46300&&s.tp>=46260);assert.ok(s.netRR>=1.25);assert.equal(s.limitOffset.targetAdjusted,true);near(s.costs.spread,9.34);
});
test('invalid target/risk does not publish unshifted fallback; non-target markets and old orders are untouched',()=>{
 const p=plan('XAUUSD','5m','buy');const args={close:p.signal.tp+1,costAt:()=>fees};const bad=deepenLimitProposal(p,args);assert.ok(bad.reasons.length);assert.equal(bad.technicalEligible,false);
 for(const market of ['ETHUSDT','SOLUSDT','EURUSD','XAGUSD']){const old={...p,signal:{...p.signal,market}};assert.deepEqual(deepenLimitProposal(old,args),old);}
 for(const status of ['active','tp','sl','cancelled','cut']){const old={...p,signal:{...p.signal,status}};assert.deepEqual(deepenLimitProposal(old,args),old);}
});
test('expiry between source candle endpoints with possible fill remains unresolved, no guessed fill',()=>{
 const p=plan('XAUUSD','1h','sell'),s=deepenLimitProposal(p,{close:p.decisionClose,costAt:()=>fees}).signal;s.expiresAt=at+120;
 const r=advanceGoldenSignal(s,candle(at,s.entry-1,s.entry+.1,s.entry-2,s.entry-1));assert.equal(r.status,'unresolved');assert.equal(r.filledAt,null);
});
const xau=JSON.parse(fs.readFileSync(new URL('./fixtures/xau-m30-reverse-dec11.json',import.meta.url)));
function snapshot(market){const dir=new URL('../public/snapshots/',import.meta.url);const rows=fs.readdirSync(dir).filter(x=>x.startsWith(market+'-')).map(x=>[x.slice(market.length+1,-5),JSON.parse(fs.readFileSync(new URL(x,dir)))]);const frames=Object.fromEntries(rows.map(([tf,x])=>[tf,x.bars]));return {market,frames,asOf:Math.max(...rows.map(([,x])=>x.updated>1e11?x.updated/1000:x.updated)),costs:initialGoldenCosts(byId[market],frames['5m'].at(-1).close)};}
function verify(s,market){const m=s.limitOffset;assert.ok(m,`${market} ${s.timeframe} ${s.id}`);const d=s.side==='buy'?1:-1;near(s.entry,m.baseEntry-d*deeperLimitOffset(market));near(s.sl,m.baseSL-d*deeperLimitOffset(market));assert.ok(d*(s.tp-m.baseTP)<=1e-6);assert.equal(s.reverseAtActivation,undefined);}
for(const input of [xau,snapshot('BTCUSDT')])test(`${input.market} bundled history: every real new SIM record obeys policy, all supported frames scanned`,()=>{
 const r=evaluateGoldenSignals({...input,mode:'technical-replay',options:{...policy,newsSchedule:input.newsSchedule,goldM15ReverseOnActivation:false,goldM30ReverseOnActivation:false,goldH1ReverseOnActivation:false}});
 assert.ok(r.signals.length>0);assert.deepEqual(Object.keys(r.diagnostics).sort(),[...GOLDEN_FRAMES].sort());for(const s of r.signals)verify(s,input.market);
 assert.equal(r.metrics.expired,0);assert.equal(r.config.limitEntryPriceOffset,deeperLimitOffset(input.market));
 if(input.market==='XAUUSD')assert.deepEqual([...new Set(r.signals.map(s=>s.timeframe))].sort(),[...GOLDEN_FRAMES].sort());
});
test('actual XAU LIVE publishes shifted pending and does not reprice or reactivate on refresh',()=>{
 const now=1796974505, fundamental={available:true,fresh:true,allowNewSignals:true,blocked:false,bias:'neutral',knownAt:now-1,validUntil:now+120};
 const args={...xau,mode:'live',asOf:now,fundamental,frameAvailability:{},options:policy};
 const r=evaluateGoldenSignals(args);assert.ok(r.signals.length>0);for(const s of r.signals){verify(s,'XAUUSD');assert.equal(s.status,'pending');}
 const s=r.signals[0];const next=evaluateGoldenSignals({...args,asOf:now+1,previousSignals:[s]});const kept=next.signals.find(x=>x.id===s.id);assert.ok(kept);assert.deepEqual([kept.entry,kept.sl,kept.tp,kept.limitOffset],[s.entry,s.sl,s.tp,s.limitOffset]);
});
test('synthetic BTC LIVE on scaled bundled XRP OHLC: exact 200 quote offset, no stale macro publication',()=>{
 const input=snapshot('XRPUSDT');const scale=46500/input.frames['5m'].at(-1).close;const frames=Object.fromEntries(Object.entries(input.frames).map(([tf,b])=>[tf,b.map(x=>({...x,open:x.open*scale,high:x.high*scale,low:x.low*scale,close:x.close*scale}))]));
 const now=1795398605, fundamental={available:true,fresh:true,allowNewSignals:true,blocked:false,bias:'neutral',knownAt:now-1,validUntil:now+120};
 const args={market:'BTCUSDT',frames,mode:'live',asOf:now,costs:initialGoldenCosts(byId.BTCUSDT,46500),options:{limitEntryOffsetPolicy:true,nonGoldProtection:true}};
 const r=evaluateGoldenSignals({...args,fundamental});assert.ok(r.signals.length>0);for(const s of r.signals){verify(s,'BTCUSDT');assert.equal(s.status,'pending');}assert.equal(evaluateGoldenSignals(args).signals.length,0);
});
test('old LIVE/SIM ledger v4.53.1 remains immutable with offset on, and ETH strategy unchanged',()=>{
 assert.equal(supportsGoldenSignalVersion('4.53.1'),true);
 for(const mode of ['live','technical-replay'])for(const market of ['XAUUSD','BTCUSDT']){const {signal}=plan(market,'1h','sell');const old={...signal,mode,version:'4.53.1',status:'tp',filledAt:at-10,exit:signal.tp,r:1.5,resolvedAt:at};const r=evaluateGoldenSignals({market,frames:{},mode,asOf:at+1,previousSignals:[old],options:policy});assert.deepEqual(r.signals.find(s=>s.id===old.id),old);}
 const input=snapshot('ETHUSDT'),args={...input,mode:'technical-replay'};const a=evaluateGoldenSignals(args),b=evaluateGoldenSignals({...args,options:{limitEntryOffsetPolicy:true}});assert.deepEqual(a.signals,b.signals);assert.equal(b.config.limitEntryOffsetPolicy,false);
});
test('known entry at open before expiry remains active even when the bar ends after expiry',()=>{
 const p=plan('BTCUSDT','1h','buy'),s=deepenLimitProposal(p,{close:p.decisionClose,costAt:()=>fees}).signal;s.expiresAt=at+120;
 const r=advanceGoldenSignal(s,candle(at,s.entry-.5,s.entry+2,s.entry-1,s.entry+1));assert.equal(r.status,'active');assert.equal(r.filledAt,at);
});
