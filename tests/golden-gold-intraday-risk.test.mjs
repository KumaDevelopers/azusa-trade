import {test} from 'node:test';
import assert from 'node:assert/strict';
import {goldIntradayRiskIssue,goldLateEntryIssue,GOLD_INTRADAY_MAX_RISK_PIPS} from '../lib/golden-gold-intraday-risk.mjs';
import {evaluateGoldenSignals} from '../lib/golden-engine.mjs';

test('Gold intraday planned loss includes fees; swing is not capped by scalping policy',()=>{
  for(const [frame,pips] of Object.entries(GOLD_INTRADAY_MAX_RISK_PIPS)){
    assert.equal(goldIntradayRiskIssue(frame,pips*.1),null);
    assert.match(goldIntradayRiskIssue(frame,pips*.1+.01),/risiko SL/);
    assert.match(goldIntradayRiskIssue(frame,NaN),/tidak valid/);
  }
  for(const frame of ['1h','4h','1d','1w'])assert.equal(goldIntradayRiskIssue(frame,100),null);
});
for(const side of [1,-1])test(`late impulse entry is rejected symmetrically (${side}), a deeper retest can pass`,()=>{
  const bars=Array.from({length:12},(_,i)=>{const close=3750+side*i*.4;return {time:i*300,end:(i+1)*300,open:close-side*.3,close,high:close+.25,low:close-.25,closed:true};});
  const input={frame:'5m',bars,index:11,side,atr:1,entry:3750+side*4};
  assert.match(goldLateEntryIssue(input),/ujung impuls/);
  assert.equal(goldLateEntryIssue({...input,entry:3750+side*1.7}),null);
  assert.equal(goldLateEntryIssue({...input,frame:'1h'}),null);
  const future={...bars.at(-1),time:3600,end:3900,close:3750,high:3800,low:3700};
  assert.equal(goldLateEntryIssue({...input,bars:[...bars,future]}),goldLateEntryIssue(input));
});
test('existing v4.17 Gold SL remains in ledger even if it exceeds new limit',()=>{
 const old={id:'previous-wide-stop',setupKey:'previous-wide-stop',market:'XAUUSD',timeframe:'5m',executionTimeframe:'5m',mode:'live',version:'4.17.0',method:'impulse-base-retest',side:'sell',entry:3750.39,sl:3763.81,tp:3722.15,entryLow:3750.3,entryHigh:3750.5,status:'sl',createdAt:1700000000,issuedAt:1700000000,sourceClosedAt:1699999800,validFrom:1700000100,expiresAt:1700001800,resolvedAt:1700000700,lastEvaluatedAt:1700000700,exit:3763.86,r:-1,costs:{spread:.05,commission:0,slippage:.05},reasons:[]};
 const report=evaluateGoldenSignals({market:'XAUUSD',asOf:1700001000,frames:{},previousSignals:[old]});
 assert.deepEqual(report.signals.find(s=>s.id===old.id),old);
});
