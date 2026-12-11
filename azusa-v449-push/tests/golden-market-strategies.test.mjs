import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateGoldenSignals, GOLDEN_FRAMES } from '../lib/golden-engine.mjs';
import { frames as periods } from '../lib/instruments.mjs';
import { FOREX_MIN_NET_PIPS } from '../lib/golden-forex-targets.mjs';
import { marketProfile, rotationPressureIssue, GOLD_CHANNEL, FX_RANGE, CRYPTO_BREAK } from '../lib/golden-market-strategies.mjs';
const NOW=1700000100;
const macro={available:true,fresh:true,allowNewSignals:true,blocked:false,bias:'neutral',knownAt:NOW,validUntil:NOW+60};
const higher={'5m':'15m','15m':'1h','30m':'1h','1h':'4h','4h':'1d','1d':'1w'};
const mirror=(frames,center)=>Object.fromEntries(Object.entries(frames).map(([tf,a])=>[tf,a.map(b=>({...b,open:center-b.open,close:center-b.close,high:center-b.low,low:center-b.high}))]));
function alignM5(frames,tf){if(tf==='5m')return;const c=frames[tf].at(-1).close,d=c>10?.1:.0001;Object.assign(frames['5m'].at(-1),{open:c-d,close:c,high:c+d,low:c-d*1.5});}
function compression(tf,side){
 const frames=Object.fromEntries(GOLDEN_FRAMES.map(k=>[k,Array.from({length:100},(_,i)=>{const time=NOW-(100-i)*periods[k],close=100+i*.2;return {time,end:time+periods[k],open:close-.2,close,high:close+.4,low:close-.4,volume:100,closed:true};})]));
 const a=frames[tf],base=a.at(-9).close;
 for(let i=0;i<7;i++)Object.assign(a[a.length-8+i],{open:base,close:base+(i%2)*.06,high:base+.35,low:base-.4,volume:80});
 Object.assign(a.at(-1),{open:base+.03,close:base+.95,high:base+1.05,low:base-.05,volume:180});
 alignM5(frames,tf);return side===1?frames:mirror(frames,240);
}
function fxRange(tf,side,large=true,narrowScale=1){
 const frames=Object.fromEntries(GOLDEN_FRAMES.map(k=>[k,Array.from({length:100},(_,i)=>{const time=NOW-(100-i)*periods[k];return{time,end:time+periods[k],open:1.1,close:1.1,high:1.1004,low:1.0996,volume:100,closed:true};})]));
 const a=frames[tf];for(let i=0;i<a.length;i++){const c=1.1+.0016*Math.sin((i+1)*Math.PI*2/9),o=1.1+.0016*Math.sin(i*Math.PI*2/9);Object.assign(a[i],{open:o,close:c,high:Math.max(c,o)+.0003,low:Math.min(c,o)-.0003});}
 const level=Math.min(...a.slice(-20,-2).map(c=>c.low));Object.assign(a.at(-2),{open:level+.001,high:level+.0015,low:level+.00025,close:level+.0008});Object.assign(a.at(-1),{open:level+.0003,high:level+.0013,low:level+.00005,close:level+.0012,volume:150});
 // Preserve the same dimensionless setup while providing enough measured
 // room for the new policy. The original narrow fixture is tested separately.
 const scale=large ? FOREX_MIN_NET_PIPS[tf]/16*1.3 : narrowScale;
 for(const series of Object.values(frames))for(const candle of series)for(const key of ['open','high','low','close'])candle[key]=1.1+(candle[key]-1.1)*scale;
 alignM5(frames,tf);return side===1?frames:mirror(frames,2.2);
}
for(const [market,profile,method,fixture,spread] of [['XAUUSD','gold',GOLD_CHANNEL,compression,.005],['EURUSD','forex',FX_RANGE,fxRange,.00001],['BTCUSDT','crypto',CRYPTO_BREAK,compression,.005]]){
 for(const tf of GOLDEN_FRAMES.filter(t=>profile!=='gold'||t!=='5m'))test(`v4.13 ${profile} ${tf}: isolated market route, frozen fresh limit BUY and SELL`,()=>{
  for(const side of [1,-1]){
   const frames=fixture(tf,side),input={market,frames,asOf:NOW+5,fundamental:macro,costs:{spread,commission:0,slippage:0},options:{cryptoStrategy:"legacy-v428"}};
   const report=evaluateGoldenSignals(input),find=r=>r.signals.find(s=>s.method===method&&s.timeframe===tf),s=find(report);
   assert.ok(s,JSON.stringify(report.candidates.filter(c=>c.timeframe===tf)));
   assert.equal(report.profile,profile);assert.equal(s.side,side===1?'buy':'sell');assert.equal(s.status,'pending');assert.equal(s.createdAt,NOW+5);assert.equal(s.filledAt,null);assert.ok(side*(s.entry-s.sl)>0&&side*(s.tp-s.entry)>0);assert.ok(s.netRR>=1.2);if(profile==='forex')assert.ok(s.plannedNetPips>=FOREX_MIN_NET_PIPS[tf]-1e-6);
   assert.equal(find(evaluateGoldenSignals({...input,fundamental:null})),undefined);assert.equal(find(evaluateGoldenSignals({...input,fundamental:{...macro,bias:side===1?'bearish':'bullish'}})),undefined);
   if(higher[tf])assert.equal(find(evaluateGoldenSignals({...input,frameAvailability:{[higher[tf]]:{available:false}}})),undefined);
   const wrong=market==='BTCUSDT'?'EURUSD':'BTCUSDT';assert.equal(find(evaluateGoldenSignals({...input,market:wrong})),undefined);
   const seeded=evaluateGoldenSignals({...input,asOf:NOW+15,previousSignals:[s]});const old=seeded.signals.find(x=>x.id===s.id);assert.ok(old);assert.deepEqual([old.entry,old.tp,old.sl,old.createdAt],[s.entry,s.tp,s.sl,s.createdAt]);
   const future=structuredClone(frames);future[tf].push({...future[tf].at(-1),time:NOW,end:NOW+periods[tf],high:1e5,low:.001,closed:true});assert.deepEqual(find(evaluateGoldenSignals({...input,frames:future})),s);
  }
 });
}
test('crypto compression route does not assume volume or ignore exchange fees',()=>{
 const frames=compression('5m',1),input={market:'BTCUSDT',frames,asOf:NOW+5,fundamental:macro,costs:{spread:.005,commission:0,slippage:0},options:{cryptoStrategy:'legacy-v428'}};const has=r=>r.signals.some(s=>s.method===CRYPTO_BREAK);
 assert.ok(has(evaluateGoldenSignals(input)));assert.ok(!has(evaluateGoldenSignals({...input,costs:{spread:5,commission:0,slippage:0}})));
 frames['5m'].at(-1).volume=0;assert.ok(!has(evaluateGoldenSignals(input)));
});
test('Gold rotation pressure rejects a sustained move against the intended range entry',()=>{
 const bars=[4,3,2,1].map((close,time)=>({close,time})),values=bars.map(()=>({atr:1,trend:-1,efficiency:.6}));
 assert.ok(rotationPressureIssue(bars,values,3,{direction:1,anchor:0}));assert.equal(rotationPressureIssue(bars,values,3,{direction:-1,anchor:0}),null);
});

for(const tf of GOLDEN_FRAMES)test(`Forex Extended narrow range ${tf} rejects undersized TP`,()=>{
 for(const side of [1,-1]){const report=evaluateGoldenSignals({market:'EURUSD',frames:fxRange(tf,side,false,tf==='5m'?.7:1),asOf:NOW+5,fundamental:macro,options:{forexTargetProfile:'extended'},costs:{spread:.00001,commission:0,slippage:0}});
 assert.ok(!report.signals.some(s=>s.method===FX_RANGE&&s.timeframe===tf));
 assert.ok(report.candidates.some(s=>s.method===FX_RANGE&&s.timeframe===tf&&s.rejectionReasons.some(r=>r.includes('pip bersih'))));}
});

test("Forex M5 can extend the target within the measured range to meet the pip floor", () => {
  for (const side of [1, -1]) {
    const frames = fxRange("5m", side, false);
    const report = evaluateGoldenSignals({
      market: "EURUSD", frames, asOf: NOW + 5, fundamental: macro,
      options: { forexTargetProfile: "extended" }, costs: { spread: .00001, commission: 0, slippage: 0 },
    });
    const signal = report.signals.find(s => s.method === FX_RANGE && s.timeframe === "5m");
    assert.ok(signal);
    assert.equal(signal.targetTimeframe, "5m");
    assert.ok(side * (signal.tp - signal.originalTarget) > 0);
    assert.ok(signal.plannedNetPips >= FOREX_MIN_NET_PIPS["5m"]);
    const extremes = frames["5m"].slice(-21, -1).map(b => side === 1 ? b.high : -b.low);
    assert.ok(side * signal.tp < Math.max(...extremes));
  }
});

test('v4.48 protection does not change Forex entry filters or initial levels',()=>{
 const input={market:'EURUSD',frames:fxRange('5m',1),asOf:NOW+5,fundamental:macro,costs:{spread:.00001,commission:0,slippage:0}};
 const off=evaluateGoldenSignals(input),on=evaluateGoldenSignals({...input,options:{nonGoldProtection:true}});
 assert.ok(off.signals.length>0);assert.deepEqual(on.signals.map(({nonGoldProtection,...s})=>s),off.signals);assert.ok(on.signals.every(s=>s.nonGoldProtection===true));
});
