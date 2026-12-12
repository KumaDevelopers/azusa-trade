import test from 'node:test';
import assert from 'node:assert/strict';
import { readLiveHistory, mergeLiveHistory, liveHistorySnapshot } from '../lib/golden-live-history.mjs';
import { evaluateGoldenSignals } from '../lib/golden-engine.mjs';
import { signalVisuals } from '../lib/golden-display.mjs';
const identity={market:'XAUUSD',source:'biquote MT5'};
const now=1797011007;
const sample=(status='tp',extra={})=>({id:'gm3:XAUUSD:5m:1797004500:buy:test-restore',version:'4.48.0',market:identity.market,mode:'live',timeframe:'5m',side:'buy',method:'test-restore',createdAt:1797004505,entry:3695.94,entryLow:3695.8,entryHigh:3696.1,sl:3689.21,tp:3706.31,expiresAt:1797008100,filledAt:1797004620,fillObservedAt:1797004680,lastEvaluatedAt:1797005700,resolvedAt:1797005700,exit:status==='tp'?3706.31:3689.21,r:status==='tp'?1.4:-1,status,score:90,netRR:1.4,...extra});
const diagnostic=signals=>({schemaVersion:3,...identity,asOf:now,signals,replay:{signals:[sample('tp',{mode:'technical-replay'})]}});
const ledger=signals=>({version:'golden-v3.0',...identity,exportedAt:now,report:{market:identity.market,mode:'live',signals}});

test('import restores original missing BUY TP and SELL SL together without SIM promotion',()=>{
 const tp=sample();const sl=sample('sl',{id:'gm3:loss',side:'sell',sl:3710,tp:3680,exit:3710});
 const completed=readLiveHistory(diagnostic([tp,sl]),identity,now);
 assert.deepEqual(completed,[tp,sl]);
 assert.deepEqual(readLiveHistory(ledger([tp,sl]),identity,now),completed);
 const restored=mergeLiveHistory([],completed,identity,now);
 assert.equal(restored.added,2);
 assert.deepEqual(new Set(restored.signals),new Set([tp,sl]));
 const report=evaluateGoldenSignals({market:'XAUUSD',mode:'live',frames:{},asOf:now,previousSignals:restored.signals});
 assert.equal(report.metrics.takeProfits,1);assert.equal(report.metrics.stopLosses,1);
 assert.equal(report.signals.find(s=>s.id===tp.id).exit,tp.exit);
 const visual=signalVisuals(report.signals,{bars:[{time:1797004500,end:1797005400},{time:1797005400,end:1797006300}],period:900,asOf:now});
 assert.ok(visual.labels.some(l=>l.id===tp.id&&l.text.includes('BUY TP')&&l.color==='#22c55e'));
});
test('backup can restore completed v4.53.0 results after engine upgrade and reload',()=>{
 const tp=sample('tp',{version:'4.53.0'});
 const raw=JSON.parse(JSON.stringify(liveHistorySnapshot([tp],identity,now)));
 assert.deepEqual(readLiveHistory(raw,identity,now),[tp]);
 const restored=mergeLiveHistory([],readLiveHistory(raw,identity,now),identity,now);
 assert.equal(evaluateGoldenSignals({market:'XAUUSD',mode:'live',frames:{},asOf:now,previousSignals:restored.signals}).signals[0].version,'4.53.0');
});
test('do not overwrite existing terminal records or change frozen plans; settle identical stale open copy',()=>{
 const tp=sample(),loss=sample('sl');
 assert.equal(mergeLiveHistory([loss],[tp],identity,now).signals[0],loss);
 const active={...tp,status:'active',resolvedAt:null,exit:null,r:null,lastEvaluatedAt:tp.filledAt+60};
 assert.equal(mergeLiveHistory([active],[tp],identity,now).signals[0],tp);
 const different={...active,sl:3688};assert.equal(mergeLiveHistory([different],[tp],identity,now).signals[0],different);
 assert.equal(mergeLiveHistory([tp],[tp,tp],identity,now).added,0);
});
test('empty LIVE export never invents a result from SIM or OHLC',()=>{
 assert.deepEqual(readLiveHistory(diagnostic([]),identity,now),[]);
 assert.deepEqual(readLiveHistory(diagnostic([sample('active')]),identity,now),[]);
 assert.throws(()=>readLiveHistory(diagnostic([sample('tp',{mode:'technical-replay'})]),identity,now));
});
test('reject wrong source, wrong market, fake TP, future timestamp and missing fill evidence',()=>{
 const tp=sample();
 assert.throws(()=>readLiveHistory({...diagnostic([tp]),source:'other'},identity,now));
 for (const extra of [{market:'EURUSD'},{exit:3700},{resolvedAt:now+1},{filledAt:null},{version:'9.0.0'}]) assert.throws(()=>readLiveHistory(diagnostic([{...tp,...extra}]),identity,now));
 assert.throws(()=>readLiveHistory(diagnostic([tp,tp]),identity,now));
});
