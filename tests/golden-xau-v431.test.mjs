import { test } from 'node:test';
import assert from 'node:assert/strict';
import { goldLimitReach,goldLimitGeometry,goldM5ReofferIssue } from '../lib/golden-xau-limit-quality.mjs';
import { visibleGoldenSignals,GOLDEN_GREY_RETENTION_SECONDS,signalVisuals } from '../lib/golden-display.mjs';
import { evaluateGoldenSignals } from '../lib/golden-engine.mjs';
const T=1796803500;
const bars=Array.from({length:30},(_,i)=>({time:T+i*300,end:T+(i+1)*300,open:100,high:101,low:99,close:100,closed:true}));
test('v4.31 measured limit reach uses only closed past pairs, mirrored, ignores future',()=>{
 const input={bars,index:24,side:1,atr:2};const a=goldLimitReach(input);
 assert.deepEqual(a,{preferredDepth:.5,maxDepth:.65,samples:24});
 assert.deepEqual(goldLimitReach({...input,side:-1}),a);
 const tail=bars.map((b,i)=>i>24?{...b,high:9999,low:1}:b);
 assert.deepEqual(goldLimitReach({...input,bars:tail}),a);
 assert.equal(goldLimitReach({...input,bars:bars.map((b,i)=>i%2===0?{...b,closed:false}:b)}),null);
 assert.match(goldLimitGeometry({close:100,entry:97,target:100.2,side:1,atr:2,reach:a}),/terlalu jauh/);
 assert.equal(goldLimitGeometry({close:100,entry:99,target:103,side:1,atr:2,reach:a}),null);
 assert.equal(goldLimitGeometry({close:100,entry:101,target:97,side:-1,atr:2,reach:a}),null);
});
test('v4.31 only stale cancelled zone is suppressed; new structure and other sides are permitted',()=>{
 const base={market:'XAUUSD',timeframe:'5m',side:'buy',createdAt:T+10,sourceClosedAt:T-60,entry:100,sl:97,atr:2,tick:.01};
 const old={...base,createdAt:T-300,resolvedAt:T,status:'cancelled',filledAt:null};
 assert.match(goldM5ReofferIssue([old],base),/konfirmasi baru/);
 assert.equal(goldM5ReofferIssue([old],{...base,sourceClosedAt:T+5}),null);
 assert.equal(goldM5ReofferIssue([old],{...base,entry:102}),null);
 assert.equal(goldM5ReofferIssue([old],{...base,side:'sell'}),null);
 assert.equal(goldM5ReofferIssue([{...old,resolvedAt:T+11}],base),null);
 assert.equal(goldM5ReofferIssue([{...old,status:'sl',filledAt:T-60}],base),null);
 assert.equal(goldM5ReofferIssue([{...old,filledAt:T-60}],base),null);
});
test('v4.31 three hours from release, including a later cancel; do not erase underlying record',()=>{
 const old={id:'a',createdAt:T-10800,resolvedAt:T-10,status:'cancelled',entry:100};
 const ledger=[old,{...old,id:'tp',status:'tp'},{...old,id:'pending',status:'pending'},{...old,id:'active',status:'active'},{...old,id:'sl',status:'sl'}];
 assert.equal(GOLDEN_GREY_RETENTION_SECONDS,10800);
 assert.equal(visibleGoldenSignals(ledger,T-1).length,5);
 assert.deepEqual(visibleGoldenSignals(ledger,T).map(s=>s.id),['tp','pending','active','sl']);
 assert.equal(ledger.length,5);assert.equal(old.status,'cancelled');
});
test('v4.30 pending and realized ledger records survive v4.31 upgrade',()=>{
 const make=(id,status)=>({id,setupKey:id,version:'4.30.0',market:'XAUUSD',timeframe:'5m',executionTimeframe:'5m',mode:'live',side:'buy',method:'trend-pullback',status,entry:100,sl:97,tp:105,tick:.01,createdAt:T-60,validFrom:T,lastEvaluatedAt:T-60,expiresAt:T+300,filledAt:null});
 const pending=make('pending','pending'),loss={...make('loss','sl'),filledAt:T-60,resolvedAt:T-30,exit:97,r:-1};
 const report=evaluateGoldenSignals({market:'XAUUSD',asOf:T-1,previousSignals:[pending,loss]});
 assert.equal(report.signals.find(s=>s.id==='pending')?.version,'4.30.0');
 assert.equal(report.signals.find(s=>s.id==='loss')?.r,-1);
});
