import test from 'node:test';
import assert from 'node:assert/strict';
import {signalCapacityIssue} from '../lib/golden-signal-capacity.mjs';
import {forexTargetPlan,FOREX_MIN_NET_PIPS,FOREX_INTRADAY_MIN_NET_PIPS} from '../lib/golden-forex-targets.mjs';
import {evaluateGoldenSignals,GOLDEN_VERSION} from '../lib/golden-engine.mjs';
const plan={entry:100,sl:94,tp:109,side:'buy',risk:6,tick:.01,sourceClosedAt:1000,setupKey:'new',status:'pending'};
const old={...plan,status:'active',entry:90,sl:84,tp:99,sourceClosedAt:500,setupKey:'old'};
test('capacity can admit a separate same-side structure after fill, never multiple pending',()=>{
 assert.equal(signalCapacityIssue([],plan,4),null);assert.equal(signalCapacityIssue([old],plan,4),null);
 assert.match(signalCapacityIssue([{...old,status:'pending'}],plan,4),/pending/);
 assert.match(signalCapacityIssue([old,{...old,id:'second'}],plan,4),/penuh/);
});
test('capacity rejects duplicate entry, same source, setup key, or opposite direction',()=>{
 assert.match(signalCapacityIssue([old],{...plan,entry:92},4),/duplikat/);
 assert.match(signalCapacityIssue([old],{...plan,setupKey:'old'},4),/duplikat/);
 assert.match(signalCapacityIssue([old],{...plan,sourceClosedAt:500},4),/duplikat/);
 assert.match(signalCapacityIssue([old],{...plan,side:'sell'},4),/berlawanan/);
 assert.equal(signalCapacityIssue([{...old,status:'tp'}],plan,4),null);
});
for(const side of [1,-1])test(`forex shorter targets opt-in, fixed default and swing floors unchanged (${side})`,()=>{
 const entry=1.1,baseTarget=entry+side*.0015,frame='5m';
 const x={market:'EURUSD',frame,entry,baseTarget,side,roundTrip:.00005,riskWithCosts:.0006,tick:.00001,isRange:true,all:{},bars:[{close:entry+side*.0002}],values:[{atr:.0002}],index:0,decisionAt:0};
 const standard=forexTargetPlan(x);const shorter=forexTargetPlan({...x,targetProfile:'intraday'});
 assert.equal(standard.minPips,30);assert.equal(shorter.minPips,8);assert.equal(shorter.target,baseTarget);assert.ok(shorter.netPips>8&&shorter.netPips<30);
 assert.equal(forexTargetPlan({...x,targetProfile:'intraday',positionRoute:true}).minPips,30);
 assert.equal(forexTargetPlan({...x,frame:'1h',targetProfile:'intraday'}).minPips,100);
 assert.equal(FOREX_MIN_NET_PIPS['5m'],30);assert.equal(FOREX_INTRADAY_MIN_NET_PIPS['30m'],18);
});
test('v4.21 ledger levels and outcomes preserved in new version',()=>{
 const signal={id:'issued',version:'4.21.0',market:'BTCUSDT',timeframe:'5m',executionTimeframe:'5m',mode:'live',side:'buy',status:'tp',entry:100,sl:90,tp:115,createdAt:1000,lastEvaluatedAt:2000,expiresAt:3000,resolvedAt:2000,r:1.5,setupKey:'old'};
 const result=evaluateGoldenSignals({market:'BTCUSDT',asOf:4000,previousSignals:[signal]});assert.equal(result.version,GOLDEN_VERSION);assert.deepEqual(result.signals[0],{...signal,reasons:[]});
});
