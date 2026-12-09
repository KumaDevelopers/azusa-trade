import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateGoldenSignals,GOLDEN_FRAMES} from '../lib/golden-engine.mjs';
import {frames as periods} from '../lib/instruments.mjs';
import {GOLD_TRIGGER_FRAMES} from '../lib/golden-frequency-routes.mjs';
const NOW=1700000100;const macro={available:true,fresh:true,allowNewSignals:true,blocked:false,bias:'neutral',knownAt:NOW,validUntil:NOW+60};
export function framesFor(tf,side=1){
 const trig=GOLD_TRIGGER_FRAMES[tf];
 const all=Object.fromEntries(GOLDEN_FRAMES.map(k=>[k,Array.from({length:120},(_,i)=>{const end=NOW-(k===tf?2*periods[trig]:0)-(119-i)*periods[k],close=100+i*.15;return {time:end-periods[k],end,open:close-.15,close,high:close+.25,low:close-.25,volume:100,closed:true};})]));
 const a=all[tf], base=a.at(-3).close;
 Object.assign(a.at(-2),{open:base+.1,high:base+.4,low:base-.12,close:base+.22});
 Object.assign(a.at(-1),{open:base+.22,high:base+.25,low:base-.6,close:base-.35});
 const l=all[trig];const v=[[base-.30,base-.20,base-.60,base-.48],[base-.48,base+.08,base-.50,base-.03],[base-.03,base+.33,base-.08,base+.28]];
 for(let i=0;i<3;i++){const [open,high,low,close]=v[i];Object.assign(l[l.length-3+i],{open,high,low,close,volume:150});}
 const c=l.at(-1).close;Object.assign(all['5m'].at(-1),{open:c-.1,close:c,high:c+.15,low:c-.2});
 if(side<0)for(const arr of Object.values(all))for(const b of arr){[b.open,b.close,b.high,b.low]=[240-b.open,240-b.close,240-b.low,240-b.high]}
 return all;
}

const costs={spread:.001,commission:0,slippage:0};
for(const tf of ['1h','4h','1d','1w']) for(const side of [1,-1]) test(`swing ${tf} ${side}: closed source and lower trigger`,()=>{
 const frames=framesFor(tf,side);
 const input={market:'XAUUSD',frames,asOf:NOW+5,fundamental:macro,costs};
 const r=evaluateGoldenSignals(input);
 const s=r.signals.find(s=>s.timeframe===tf&&s.method==='gold-swing-trigger');
 assert.ok(s); assert.equal(s.side,side===1?'buy':'sell');
 assert.equal(s.triggerTimeframe,GOLD_TRIGGER_FRAMES[tf]);
 assert.ok(s.sourceClosedAt<s.triggerClosedAt); assert.equal(s.triggerClosedAt,NOW);
 assert.equal(s.createdAt,NOW+5); assert.equal(s.executionTimeframe,'5m');
 assert.ok(side*(s.tp-s.entry)>0&&side*(s.entry-s.sl)>0);
 assert.ok(s.netRR>=1.2);
 const prior={...s,version:'4.14.0'};
 const retained=evaluateGoldenSignals({...input,asOf:NOW+20,previousSignals:[prior]}).signals.find(x=>x.id===s.id);
 assert.ok(retained);assert.deepEqual([retained.entry,retained.sl,retained.tp,retained.createdAt,retained.version],[s.entry,s.sl,s.tp,s.createdAt,'4.14.0']);
 const future=structuredClone(frames), tf2=GOLD_TRIGGER_FRAMES[tf];
 future[tf2].push({...future[tf2].at(-1),time:NOW,end:NOW+periods[tf2],high:10000,low:1,closed:true});
 const unchanged=evaluateGoldenSignals({...input,frames:future}).signals.find(x=>x.id===s.id);
 assert.deepEqual([unchanged.entry,unchanged.sl,unchanged.tp],[s.entry,s.sl,s.tp]);
 const blocked=evaluateGoldenSignals({...input,fundamental:{...macro,blocked:true,allowNewSignals:false}});
 assert.ok(!blocked.signals.some(s=>s.method==='gold-swing-trigger'));
 const missing=evaluateGoldenSignals({...input,frameAvailability:{[GOLD_TRIGGER_FRAMES[tf]]:{available:false}}});
 assert.ok(!missing.signals.some(s=>s.timeframe===tf&&s.method==='gold-swing-trigger'));
});
const fxFrames=(tf,which,side=1)=>{
 const all=Object.fromEntries(GOLDEN_FRAMES.map(k=>[k,Array.from({length:120},(_,i)=>{const time=NOW-(120-i)*periods[k],close=100+i*.15;return {time,end:time+periods[k],open:close-.15,close,high:close+.25,low:close-.25,volume:100,closed:true};})]));
 const a=all[tf], base=a.at(-6).close;
 const ohlcs=[[0,.25,-.3,.1],[.1,.22,-.38,-.15],[-.15,.02,-.43,-.28],[-.28,.12,-.45,-.1],[-.1,.55,-.17,.48]];
 for(let j=0;j<5;j++){let x=a[a.length-5+j],v=ohlcs[j];Object.assign(x,{open:base+v[0],high:base+v[1],low:base+v[2],close:base+v[3],volume:130});}
 if(which===1)Object.assign(a.at(-1),{open:base-.04,high:base+.40,low:base-.14,close:base+.34,volume:130});
 if(which===2)Object.assign(a.at(-1),{open:base-.16,high:base+.18,low:base-.19,close:base+.10,volume:130});
 if(which===3)Object.assign(a.at(-1),{open:base-.23,high:base+.13,low:base-.25,close:base+.09,volume:130});
 if(tf!=='5m'){const c=a.at(-1).close;Object.assign(all['5m'].at(-1),{open:c-.1,close:c,high:c+.15,low:c-.2});}
 if(side<0)for(const arr of Object.values(all))for(const b of arr){[b.open,b.close,b.high,b.low]=[240-b.open,240-b.close,240-b.low,240-b.high]}
 return all;
};

for(const tf of ['5m','15m']) for(const side of [1,-1]) test(`forex ${tf} ${side}: independent micro route`,()=>{
 const frames=fxFrames(tf,0,side);
 const r=evaluateGoldenSignals({market:'EURUSD',frames,asOf:NOW+5,fundamental:macro,costs});
 const s=r.signals.find(s=>s.timeframe===tf&&s.method==='forex-micro-retest');assert.ok(s);assert.equal(s.side,side===1?'buy':'sell');assert.ok(s.netRR>=1.2);
});

test("crypto swing uses a closed lower-timeframe structure and exchange volume", () => {
 const frames=framesFor('1h');
 const input={market:'BTCUSDT',frames,asOf:NOW+5,fundamental:macro,costs,options:{cryptoStrategy:'legacy-v428'}};
 const find=result=>result.signals.find(signal=>signal.method==='crypto-swing-trigger'&&signal.timeframe==='1h');
 const live=find(evaluateGoldenSignals(input));
 assert.ok(live);
 assert.equal(live.triggerTimeframe,'15m');
 assert.equal(live.executionTimeframe,'5m');
 assert.equal(live.confirmationClosedAt,NOW);
 assert.ok(live.sourceClosedAt<live.triggerClosedAt&&live.triggerClosedAt<live.createdAt);
 assert.equal(live.expiresAt,NOW+4*periods['1h']);
 assert.equal(find(evaluateGoldenSignals({...input,mode:'technical-replay'})).executionTimeframe,'15m');
 const missingVolume=structuredClone(frames);
 missingVolume['15m'].at(-1).volume=null;
 assert.equal(find(evaluateGoldenSignals({...input,frames:missingVolume})),undefined);
 assert.equal(find(evaluateGoldenSignals({...input,frameAvailability:{'15m':{available:false}}})),undefined);
 assert.equal(find(evaluateGoldenSignals({...input,fundamental:{...macro,allowNewSignals:false}})),undefined);
});

test("LIVE can publish an untouched swing after missing its trigger poll", () => {
 const timeframe='1h';
 const frames=framesFor(timeframe);
 const find=result=>result.signals.find(signal=>signal.method==='crypto-swing-trigger'&&signal.timeframe===timeframe);
 const input={market:'BTCUSDT',frames,asOf:NOW+5,fundamental:macro,costs,options:{cryptoStrategy:'legacy-v428'}};
 const first=find(evaluateGoldenSignals(input));
 assert.ok(first);
 const mid=(first.entry+first.tp)/2, width=(first.tp-first.entry)/8;
 const quiet=(time,period)=>({time,end:time+period,open:mid,close:mid,high:mid+width,low:mid-width,volume:100,closed:true});
 frames['15m'].push(quiet(NOW,900));
 frames['5m'].push(quiet(NOW,300),quiet(NOW+300,300),quiet(NOW+600,300));
 const asOf=NOW+905;
 const delayed={...input,asOf,fundamental:{...macro,knownAt:asOf-1,validUntil:asOf+60}};
 const recovered=find(evaluateGoldenSignals(delayed));
 assert.ok(recovered);
 assert.equal(recovered.id,first.id);
 assert.equal(recovered.createdAt,asOf);
 assert.equal(recovered.validFrom,NOW+1200);
 assert.equal(recovered.status,'pending');
 assert.equal(recovered.filledAt,null);
 assert.deepEqual([recovered.entry,recovered.tp,recovered.sl],[first.entry,first.tp,first.sl]);
 const touched=structuredClone(frames);
 touched['5m'].at(-2).low=first.entry;
 const rejected=evaluateGoldenSignals({...delayed,frames:touched});
 assert.equal(find(rejected),undefined);
 assert.ok(rejected.candidates.some(signal=>signal.id===first.id&&signal.rejectionReasons.some(reason=>reason.includes('menyentuh entry'))));
});

test("crypto swing requires closed higher support when the primary frame is neutral", () => {
 const frames=framesFor('1h');
 const flat=bars=>bars.map(b=>({...b,open:116,close:116,high:116.25,low:115.75}));
 frames['4h']=flat(frames['4h']);
 const input={market:'BTCUSDT',frames,asOf:NOW+5,fundamental:macro,costs,options:{cryptoStrategy:'legacy-v428'}};
 const find=result=>result.signals.find(signal=>signal.method==='crypto-swing-trigger'&&signal.timeframe==='1h');
 const signal=find(evaluateGoldenSignals(input));
 assert.ok(signal);
 assert.deepEqual(signal.htf.map(item=>item.trend),[0,1]);
 assert.equal(find(evaluateGoldenSignals({...input,frames:{...frames,'1d':flat(frames['1d'])}})),undefined);
 const opposite=frames['1d'].map(b=>({...b,open:240-b.open,close:240-b.close,high:240-b.low,low:240-b.high}));
 assert.equal(find(evaluateGoldenSignals({...input,frames:{...frames,'1d':opposite}})),undefined);
});
