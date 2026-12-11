import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GOLD_MULTI_METHODS as M,goldMultiSetups as setups,goldCandleTrigger,goldMultiHTF,goldMultiLocationIssue} from '../lib/golden-xau-confluence.mjs';
import {evaluateGoldenSignals as evaluate, GOLDEN_VERSION} from '../lib/golden-engine.mjs';
const mk=(i,o,h,l,c,period=300)=>({time:i*period,end:(i+1)*period,open:o,high:h,low:l,close:c,closed:true});
const base=()=>Array.from({length:60},(_,i)=>mk(i,101,101.3,100.7,101.1));
const vals=()=>Array.from({length:60},()=>({atr:1}));
const mirror=bs=>bs.map(b=>({...b,open:200-b.open,high:200-b.low,low:200-b.high,close:200-b.close}));
const at=(bs,method,v=vals(),s=1,frame='5m')=>setups(frame,bs,v,59).find(x=>x.method===method&&x.direction===s);
function snd(){const a=base();a[51]=mk(51,100.2,100.4,99.9,100);a[52]=mk(52,100.2,102.2,100.1,102.1);for(let i=53;i<58;i++)a[i]=mk(i,102,102.3,101.4,101.9);a[58]=mk(58,100.65,100.8,100.2,100.3);a[59]=mk(59,100.3,100.97,100.15,100.9);return a;}
function fib(){let f=base();f[43]=mk(43,99.5,100,99,99.7);for(let i=44;i<50;i++){let o=100+(i-44)*.7;f[i]=mk(i,o,o+.7,o-.2,o+.6)}f[50]=mk(50,104.4,105,104.2,104.8);for(let i=51;i<58;i++){let o=104.4-(i-51)*.18;f[i]=mk(i,o,o+.25,o-.2,o-.1)}f[58]=mk(58,102.9,103,102.7,102.75);f[59]=mk(59,102.74,103.42,102.70,103.35);return f;}
function snr(){let g=base();g[46]=mk(46,100.3,100.6,99.5,100.4);g[52]=mk(52,100.2,100.6,99.55,100.3);g[58]=mk(58,100.3,100.5,99.9,100.1);g[59]=mk(59,100,100.7,99.5,100.65);return g;}
function sweep(){let h=base();h[52]=mk(52,100.3,100.6,99.7,100.3);h[58]=mk(58,100.3,100.45,100,100.1);h[59]=mk(59,100.05,100.8,99.45,100.75);return h;}
function breakout(){let j=base();j[59]=mk(59,101,102,100.95,101.95);return j;}
for(const [n,fixture] of [[0,snd],[1,fib],[2,snr],[3,sweep],[4,breakout]]){
 test(`${M[n]} detects mirrored structural limit on both M5 and M15 without future data`,()=>{
  const b=fixture(),p=at(b,M[n]),q=at(mirror(b),M[n],vals(),-1);
  assert.ok(p&&q);assert.ok(p.entry<b[59].close&&p.structure<p.entry);
  assert.ok(q.entry>200-b[59].close&&q.structure>q.entry);
  assert.ok(Math.abs(p.entry+q.entry-200)<1e-7);assert.ok(Math.abs(p.structure+q.structure-200)<1e-7);
  const future=[...b,mk(60,100,500,1,300)];assert.deepEqual(at(future,M[n]),p);
  const b15=b.map(x=>({...x,time:x.time*3,end:x.end*3}));assert.ok(at(b15,M[n],vals(),1,'15m'));
  assert.equal(at(b,M[n],vals(),1,'30m'),undefined);
  const gap=b.map(x=>({...x}));gap[56].end-=1;assert.equal(at(gap,M[n]),undefined);
  const open=b.map(x=>({...x}));open[59].closed=false;assert.equal(at(open,M[n]),undefined);
 });
}
test('SND invalidated by close through base; no naked candle signal',()=>{
 const b=snd();b[55]=mk(55,100,100.2,99.2,99.3);assert.equal(at(b,M[0]),undefined);
 const flat=base();flat[59]=mk(59,100.7,101.5,100.3,101.4);assert.ok(goldCandleTrigger(flat,59,1,1));assert.equal(at(flat,M[0]),undefined);assert.equal(at(flat,M[1]),undefined);
});
test('Fib is a retracement of a confirmed swing; stop behind observed local test',()=>{const b=fib(),p=at(b,M[1]);assert.ok(p.priceAction.fib.ratio===.382||p.priceAction.fib.ratio===.5||p.priceAction.fib.ratio===.618);assert.ok(p.priceAction.swingClosedAt<b[59].end);assert.ok(p.structure<=Math.min(b[58].low,b[59].low));assert.ok(p.entry-p.structure<1);});
test('EMA pullback requires prior leg, EMA test, and directional close; symmetric',()=>{
 const b=base(),v=vals().map((x,i)=>({...x,fast:100+(i-54)*.08,trend:1,efficiency:.4}));
 b[49]=mk(49,99,99.7,98.9,99.5);b[55]=mk(55,101,101.5,100.8,101.4);b[56]=mk(56,101.35,101.5,100.95,101.3);b[57]=mk(57,101.3,101.4,100.5,100.8);b[58]=mk(58,100.8,100.9,100.15,100.3);b[59]=mk(59,100.3,101.1,100.22,101.04);
 const p=at(b,M[5],v),q=at(mirror(b),M[5],v.map(x=>({...x,fast:200-x.fast,trend:-1})),-1);assert.ok(p&&q);assert.ok(Math.abs(p.entry+q.entry-200)<1e-7);assert.equal(at(b,M[5],v.map(x=>({...x,trend:0}))),undefined);
});
test('multi HTF allows lagging EMA, rejects missing data and strong opposing impulse',()=>{const a={status:'confirmed',trend:-1,structureSide:0,recentStructureSide:0,efficiency:.3};assert.equal(goldMultiHTF([a,a],1,{structureSide:1}),true);assert.equal(goldMultiHTF([{...a,efficiency:.7},a],1,{structureSide:1}),false);assert.equal(goldMultiHTF([{...a,recentStructureSide:-1},a],1,{structureSide:0}),false);assert.equal(goldMultiHTF([a,{...a,status:'unavailable'}],1,{structureSide:1}),false);});
test('location allows structurally validated retest but rejects a chasing or marketable limit',()=>{assert.equal(goldMultiLocationIssue({entry:100.4,level:100,close:100.8,side:1,atr:1}),null);assert.ok(goldMultiLocationIssue({entry:101,level:100,close:101.4,side:1,atr:1}));assert.ok(goldMultiLocationIssue({entry:100.8,level:100.6,close:100.8,side:1,atr:1}));});
const raw=JSON.parse(readFileSync(new URL('./fixtures/xau-snr-dec09.json',import.meta.url)));
test('multi routes enter the real engine with risk/RR and causal fill checks; strategy stats match records',()=>{
 const a=evaluate({...raw,mode:'technical-replay',options:{goldStrategy:'legacy-v434'}}),baseline=evaluate({...raw,mode:'technical-replay',options:{goldStrategy:'legacy-v434',goldMultiStrategy:false}});assert.equal(a.version,GOLDEN_VERSION);
 const n=a.signals.filter(s=>M.includes(s.method));assert.ok(n.length>0);assert.equal(baseline.signals.filter(s=>M.includes(s.method)).length,0);
 for(const s of n){assert.ok(s.netRR>=1.15-1e-8);assert.ok(s.riskWithCosts<=(s.timeframe==='5m'?8:12)+1e-8);assert.ok(s.validFrom>=s.createdAt);assert.ok(s.filledAt==null||s.filledAt>=s.validFrom);}
 for(const tf of ['5m','15m'])for(const [method,stats] of Object.entries(a.diagnostics[tf].methods)){const records=a.signals.filter(s=>s.timeframe===tf&&s.method===method);assert.equal(stats.totalRecords,records.length);assert.equal(stats.filled,records.filter(s=>Number.isFinite(s.filledAt)).length);assert.equal(Object.values(stats.outcomes).reduce((x,y)=>x+y,0),records.length);}
 const keep=s=>s.filter(x=>!['5m','15m'].includes(x.timeframe));assert.deepEqual(keep(a.signals),keep(baseline.signals));
});

test('session gap does not block a fresh local SND base, but cannot supply an old pivot',()=>{const b=snd();b[45].end-=1;assert.ok(at(b,M[0]));const h=sweep();h[52].end-=1;assert.equal(at(h,M[3]),undefined);});
test('v4.32 terminal records keep original outcome and price levels',()=>{
 const old=evaluate({...raw,mode:'technical-replay',options:{goldStrategy:'legacy-v434',goldMultiStrategy:false}}).signals.filter(s=>['tp','sl'].includes(s.status)).map(s=>({...s,version:'4.32.0'}));
 assert.ok(old.length>0);
 const r=evaluate({...raw,mode:'technical-replay',previousSignals:old});
 for(const s of old){const actual=r.signals.find(x=>x.id===s.id);assert.ok(actual);for(const k of ['version','entry','sl','tp','status','filledAt','resolvedAt','r'])assert.equal(actual[k],s[k]);}
});
