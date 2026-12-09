import test from 'node:test';
import assert from 'node:assert/strict';
import {goldM5MicroSetups,goldM5MicroHTF,microPullbackEntryAllowed,heldMicroStructure,GOLD_M5_MICRO} from '../lib/golden-gold-m5-micro.mjs';
import {goldIntradayRiskIssue} from '../lib/golden-gold-intraday-risk.mjs';
import {evaluateGoldenSignals} from '../lib/golden-engine.mjs';
function fixture(side=1){
 const bars=Array.from({length:65},(_,i)=>{const close=99+i*.01;return {time:i*300,end:(i+1)*300,open:close-.05,high:close+.15,low:close-.15,close,closed:true};});
 const cs=[100,100.3,100.6,100.8,101.1,101.5,102.2,103,102.6,102,102.9];
 cs.forEach((close,i)=>{let k=bars.length-cs.length+i;Object.assign(bars[k],{open:i?cs[i-1]:99.9,close,high:Math.max(i?cs[i-1]:99.9,close)+.1,low:Math.min(i?cs[i-1]:99.9,close)-.15});});
 Object.assign(bars.at(-2),{open:102.6,high:102.7,low:101.85,close:102});
 Object.assign(bars.at(-1),{open:102.0,high:103,low:101.8,close:102.9});
 if(side===-1)for(const b of bars){[b.open,b.close,b.high,b.low]=[204-b.open,204-b.close,204-b.low,204-b.high];}
 const values=bars.map((b,i)=>({atr:1,fast:side===1?101.7+i*.005:204-(101.7+i*.005),trend:side,efficiency:.3,structureSide:0}));
 values.at(-1).fast=side===1?102.1:101.9;
 return {bars,values,index:bars.length-1};
}
for(const side of [1,-1])test('closed two-candle retest and exception are symmetric '+side,()=>{
 const {bars,values,index}=fixture(side);
 const s=goldM5MicroSetups(bars,values,index).find(x=>x.direction===side&&x.priceAction?.microPullback);
 assert.ok(s);assert.equal(s.method,GOLD_M5_MICRO);
 assert.ok(side*(s.entry-s.structure)>0);
 const input={bars,index,side,entry:s.entry,atr:1,priceAction:s.priceAction};
 assert.equal(microPullbackEntryAllowed(input),true);
 assert.equal(microPullbackEntryAllowed({...input,entry:bars[index].close-side*.1}),false);
 assert.equal(microPullbackEntryAllowed({...input,entry:s.structure-side*.1}),false);
 assert.equal(microPullbackEntryAllowed({...input,priceAction:{...s.priceAction,confirmationClosedAt:bars[index-1].end}}),false);
 assert.deepEqual(goldM5MicroSetups([...bars,{...bars.at(-1),time:bars.at(-1).end,end:bars.at(-1).end+300,closed:false,close:1}],values,index),goldM5MicroSetups(bars,values,index));
 const missing=structuredClone(bars);missing[index-1].closed=false;
 assert.deepEqual(goldM5MicroSetups(missing,values,index),[]);
 assert.equal(goldIntradayRiskIssue('5m',8),null);assert.match(goldIntradayRiskIssue('5m',8.01),/80 pip/);
});
test('HTF requires current aligned or held primary structure and rejects missing or opposing HTF',()=>{
 const p={status:'confirmed',trend:0,structureSide:0,heldStructureSide:1,efficiency:.1};
 const h={status:'confirmed',trend:0,structureSide:0,heldStructureSide:0,efficiency:.1};
 const input={checked:[p,h],side:1,own:{trend:1}};
 assert.equal(goldM5MicroHTF(input),true);
 for(const x of [{...p,heldStructureSide:0},{...p,trend:-1},{...p,status:'unavailable'},{...p,structureSide:-1}])assert.equal(goldM5MicroHTF({...input,checked:[x,h]}),false);
 for(const x of [{...h,heldStructureSide:-1},{...h,status:'unavailable'},{...h,trend:-1,efficiency:.4}])assert.equal(goldM5MicroHTF({...input,checked:[p,x]}),false);
});
test('held HTF breakout is causal, expires and is invalidated by close inside old level',()=>{
 const bars=[100,101,103,102.5,102.6,102.7].map((close,i)=>({time:i*900,end:(i+1)*900,close,high:close+.1,low:close-.1,closed:true}));
 const values=bars.map((b,i)=>({trend:0,structureSide:i===2?1:0}));
 assert.equal(heldMicroStructure(bars,values,3),1);
 assert.equal(heldMicroStructure(bars,values,5),0);
 const invalid=structuredClone(bars);invalid[3].close=100.9;
 assert.equal(heldMicroStructure(invalid,values,3),0);
 const gap=structuredClone(bars);gap[3].time+=10;
 assert.equal(heldMicroStructure(gap,values,3),0);
});
test('v4.18 prior ledger remains immutable',()=>{
 const prior={id:'old',setupKey:'old',version:'4.18.0',market:'XAUUSD',timeframe:'5m',mode:'live',side:'sell',entry:3750,sl:3760,tp:3730,status:'sl',createdAt:1000,lastEvaluatedAt:2000,expiresAt:3000,exit:3760,r:-1,reasons:[]};
 assert.deepEqual(evaluateGoldenSignals({market:'XAUUSD',frames:{},asOf:4000,previousSignals:[prior]}).signals[0],prior);
});
