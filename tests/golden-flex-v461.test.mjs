import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GOLDEN_FRAMES, evaluateGoldenSignals, advanceGoldenSignal, GOLDEN_VERSION, supportsGoldenSignalVersion } from '../lib/golden-engine.mjs';
import { GOLD_FLEX_CONT, GOLD_FLEX_RANGE, goldFlexSetups, goldFlexHTF } from '../lib/golden-gold-flex.mjs';
import { deeperLimitOffset, deepenLimitProposal } from '../lib/golden-deeper-limit.mjs';
import { frames as periods } from '../lib/instruments.mjs';
const directionBars=(side,tf)=>{
 const period=periods[tf];const make=(i,o,h,l,c)=>({time:i*period,end:(i+1)*period,open:o,high:h,low:l,close:c,closed:true,volume:100});
 const bars=Array.from({length:55},(_,i)=>make(i,99,100,98.5,99.5));
 const closes=[99.5,99.8,100.1,100.3,100.5,100.8,101.1,101.3,101.0,100.65,101.25];
 closes.forEach((c,i)=>{const o=i?closes[i-1]:99.4;bars[44+i]=make(44+i,o,Math.max(c,o)+.12,Math.min(c,o)-.12,c)});
 const values=bars.map((b,i)=>({atr:1,fast:100+(i-54)*.025,trend:1,efficiency:.3,structureSide:i===54?1:0}));
 if(side<0){for(const b of bars){[b.open,b.high,b.low,b.close]=[200-b.open,200-b.low,200-b.high,200-b.close];}for(const v of values){v.fast=200-v.fast;v.trend=-1;v.structureSide=-v.structureSide;}}
 return {bars,values};
};
for(const tf of GOLDEN_FRAMES)for(const d of [1,-1])test(`${tf} ${d}: causal flex pullback candidate`,()=>{
 const {bars,values}=directionBars(d,tf);const out=goldFlexSetups(tf,bars,values,54);const found=out.find(x=>x.direction===d&&x.method===GOLD_FLEX_CONT);
 assert.ok(found);assert.ok(d*(found.entry-found.structure)>0);assert.ok(d*(bars[54].close-found.entry)>0);
 assert.deepEqual(goldFlexSetups(tf,[...bars,{...bars[54],open:1,low:.5,high:10000,close:9999}],values,54),out);
 const gap=bars.map((b,i)=>i===53?{...b,closed:false}:b);assert.equal(goldFlexSetups(tf,gap,values,54).length,0);
});
test('HTF: neutral is observed data, strong contrary or missing data is vetoed',()=>{
 const own={trend:1,structureSide:1,efficiency:.35},row={trend:0,structureSide:0,efficiency:.15,status:'confirmed'};
 assert.ok(goldFlexHTF([row],1,own,GOLD_FLEX_CONT));
 assert.equal(goldFlexHTF([{...row,status:'unavailable'}],1,own,GOLD_FLEX_CONT),false);
 assert.equal(goldFlexHTF([{...row,trend:-1,efficiency:.7}],1,own,GOLD_FLEX_CONT),false);
 assert.equal(goldFlexHTF([{...row,structureSide:-1}],1,own,GOLD_FLEX_RANGE),false);
});
const at=1796974500;
for(const tf of ['15m','30m','1h'])for(const side of ['buy','sell'])test(`${tf} ${side}: shifted trigger activates opposite MARKET on exact touch`,()=>{
 const d=side==='buy'?1:-1;const fee={spread:.14,commission:0,slippage:.1};
 const src={version:GOLDEN_VERSION,market:'XAUUSD',timeframe:tf,executionTimeframe:'5m',mode:'live',side,status:'pending',entry:3715,entryLow:3714.9,entryHigh:3715.1,sl:3715-d*10,tp:3715+d*17,risk:10,riskWithCosts:10.24,netRR:1.6,costs:fee,tick:.01,atr:4,createdAt:at,validFrom:at,lastEvaluatedAt:at,expiresAt:at+600,filledAt:null,reasons:[]};
 const s=deepenLimitProposal({signal:src,reasons:[],minimumNetRR:1.15},{close:3715+d*2,costAt:()=>fee}).signal;
 s.reverseAtActivation=true;if(tf==='15m')s.m15WideRisk=true;
 assert.equal(s.entry,3715-d*3);const prices=[s.entry+d*1,s.entry,s.entry+d*2];
 const r=advanceGoldenSignal(s,{time:at,end:at+300,open:prices[0],low:Math.min(...prices),high:Math.max(...prices),close:prices[2],closed:true});
 assert.equal(r.status,'active');assert.equal(r.side,side==='buy'?'sell':'buy');assert.equal(r.activationSource.entry,s.entry);assert.equal(r.entry,prices[2]);
});
test('app policy can enable flex while old LIVE history version remains supported',()=>{
 assert.equal(deeperLimitOffset('XAUUSD'),3);assert.equal(deeperLimitOffset('BTCUSDT'),200);
 for(const version of ['4.52.0','4.53.1','4.54.0','4.6'])assert.ok(supportsGoldenSignalVersion(version));
 const args={market:'XAUUSD',frames:{},mode:'live',asOf:at,options:{goldFlexibleRoutes:true,limitEntryOffsetPolicy:true,goldM15ReverseOnActivation:true,goldM30ReverseOnActivation:true,goldH1ReverseOnActivation:true}};
 const r=evaluateGoldenSignals(args);assert.equal(r.signals.length,0);assert.equal(r.config.goldFlexibleRoutes,true);assert.equal(r.config.goldM15ReverseOnActivation,true);assert.equal(r.config.goldM30ReverseOnActivation,true);assert.equal(r.config.goldH1ReverseOnActivation,true);
});
test('flex route enabled in both production LIVE and SIM',()=>{
 const source=fs.readFileSync(new URL('../components/use-golden-signals.ts',import.meta.url),'utf8');assert.equal((source.match(/goldFlexibleRoutes: true/g)||[]).length,2);
});
