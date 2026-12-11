import test from 'node:test';
import assert from 'node:assert/strict';
import { GOLD_M5_COMPACT, goldM5CompactSetups, goldM5CompactHTF } from '../lib/golden-gold-m5-compact.mjs';
import { goldIntradayRiskIssue } from '../lib/golden-gold-intraday-risk.mjs';
import { evaluateGoldenSignals } from '../lib/golden-engine.mjs';
function fixture(side){
 const bars=Array.from({length:65},(_,i)=>({time:i*300,end:(i+1)*300,open:100.8,high:101.5,low:100,close:100.9,closed:true}));
 Object.assign(bars[57],{high:103,low:100});
 Object.assign(bars[63],{open:100.5,high:100.9,low:99.9,close:100.5});
 Object.assign(bars[64],{open:100.45,high:101.15,low:100.2,close:101.0});
 if(side===-1)for(const b of bars)[b.open,b.close,b.high,b.low]=[204-b.open,204-b.close,204-b.low,204-b.high];
 const values=bars.map(()=>({atr:1,efficiency:.2,trend:0}));
 return {bars,values,index:64};
}
for(const side of [1,-1])test('compact range reclaim is closed, causal and symmetric '+side,()=>{
 const {bars,values,index}=fixture(side);
 const setups=goldM5CompactSetups(bars,values,index),s=setups.find(x=>x.direction===side);
 assert.ok(s);assert.equal(s.method,GOLD_M5_COMPACT);
 assert.ok(side*(bars[index].close-s.entry)>0&&side*(s.entry-s.structure)>0&&side*(s.rangeRoof-s.entry)>0);
 assert.equal(s.priceAction.confirmationClosedAt,bars[index].end);
 assert.deepEqual(goldM5CompactSetups([...bars,{...bars[index],time:bars[index].end,end:bars[index].end+300,closed:false}],values,index),setups);
 const gap=structuredClone(bars);gap[63].time+=1;assert.deepEqual(goldM5CompactSetups(gap,values,index),[]);
 const open=structuredClone(bars);open[64].closed=false;assert.deepEqual(goldM5CompactSetups(open,values,index),[]);
});
test('range recovery still rejects missing HTF, fresh opposing structure and strong opposite trends',()=>{
 const p={status:'confirmed',trend:0,efficiency:.2,structureSide:0,heldStructureSide:0},h={...p};
 const good={checked:[p,h],side:1};assert.equal(goldM5CompactHTF(good),true);
 for(const item of [{...p,status:'unavailable'},{...p,structureSide:-1},{...p,heldStructureSide:-1},{...p,trend:-1,efficiency:.32}])assert.equal(goldM5CompactHTF({...good,checked:[item,h]}),false);
 assert.equal(goldM5CompactHTF({...good,checked:[p,{...h,trend:-1,efficiency:.35}]}),false);
 assert.equal(goldM5CompactHTF({...good,checked:[{...p,trend:-1},{...h,trend:-1}]}),false);
 assert.equal(goldIntradayRiskIssue('5m',8),null);assert.match(goldIntradayRiskIssue('5m',8.01),/80 pip/);
});
test('v4.19 ledger remains fixed through version update',()=>{
 const prior={id:'old419',setupKey:'old419',version:'4.19.0',market:'XAUUSD',timeframe:'5m',mode:'live',side:'buy',entry:3750,sl:3743,tp:3760,status:'tp',createdAt:1000,lastEvaluatedAt:2000,expiresAt:3000,exit:3760,r:1.4,reasons:[]};
 assert.deepEqual(evaluateGoldenSignals({market:'XAUUSD',frames:{},asOf:4000,previousSignals:[prior]}).signals[0],prior);
});
