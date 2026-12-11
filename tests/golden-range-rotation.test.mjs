import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateGoldenSignals, GOLDEN_FRAMES, GOLDEN_VERSION } from '../lib/golden-engine.mjs';
import { frames as periods } from '../lib/instruments.mjs';

const NOW=1700000100;
const macro={available:true,fresh:true,allowNewSignals:true,blocked:false,bias:'neutral',knownAt:NOW,validUntil:NOW+120};
const costs={spread:.01,commission:.01,slippage:.01};
const higher={'5m':'15m','15m':'1h','30m':'1h'};
function frameBars(tf){return Array.from({length:100},(_,i)=>{const time=NOW-(100-i)*periods[tf];return{time,end:time+periods[tf],open:3750,close:3750,high:3750.8,low:3749.2,volume:100,closed:true};});}
function fixture(tf,side){
  const frames=Object.fromEntries(GOLDEN_FRAMES.map(k=>[k,frameBars(k)]));
  const a=frames[tf];
  for(let i=0;i<a.length;i++){
    const close=3750+3.3*Math.sin((i+1)*Math.PI*2/10),open=3750+3.3*Math.sin(i*Math.PI*2/10);
    Object.assign(a[i],{open,close,high:Math.max(close,open)+.55,low:Math.min(close,open)-.55});
  }
  Object.assign(a.at(-1),{open:a.at(-2).close,close:3748.7,high:3749.05,low:Math.min(a.at(-2).close,3748.7)-.4});
  if(tf!=='5m')Object.assign(frames['5m'].at(-1),{open:3748.7,close:3748.7,high:3749.2,low:3748.2});
  return side===1?frames:Object.fromEntries(Object.entries(frames).map(([k,bs])=>[k,bs.map(b=>({...b,open:7500-b.open,close:7500-b.close,high:7500-b.low,low:7500-b.high}))]));
}
const run=(tf,side,extra={})=>evaluateGoldenSignals({market:'XAUUSD',frames:fixture(tf,side),asOf:NOW+5,fundamental:macro,costs,...extra,options:{goldStrategy:"legacy-v434",...extra.options}});
const range=(report,tf)=>report.signals.filter(s=>s.timeframe===tf&&s.method==='range-rotation');
for(const tf of ['5m','15m','30m'])test(`v4.12 ${tf} range rotation BUY and SELL with a new limit, not a retroactive fill`,()=>{
  for(const side of [1,-1]){
    const report=run(tf,side), [s]=range(report,tf);
    assert.ok(s);assert.equal(s.status,'pending');assert.equal(s.side,side===1?'buy':'sell');
    assert.equal(s.createdAt,NOW+5);assert.equal(s.sourceClosedAt,NOW);assert.equal(s.validFrom,NOW+300);assert.equal(s.filledAt,null);assert.ok(s.netRR>=1.2);
    assert.ok(side*(s.entry-s.sl)>0 && side*(s.tp-s.entry)>0);
    assert.ok(side*(fixture(tf,side)[tf].at(-1).close-s.entry)>0);
    const replay=run(tf,side,{mode:'technical-replay'});
    if(tf==='5m' && !range(replay,tf).length){
      // The stricter M5 entry rule changes chronological setup priority.
      // An already-issued compact limit may occupy the timeframe at this
      // close. Live range publication above is still required in both sides.
      const prior=replay.signals.find(x=>x.timeframe===tf&&x.method==='gold-m5-compact-retest'&&x.status==='pending'&&x.createdAt<NOW&&x.validFrom===NOW);
      assert.ok(prior);assert.equal(prior.filledAt,null);
      assert.ok(replay.rejections.some(x=>x.timeframe===tf&&x.reason.includes('Masih ada limit/posisi')));
    }else assert.ok(range(replay,tf).length);
    for(const fundamental of [null,{...macro,bias:side===1?'bearish':'bullish'},{...macro,blocked:true,allowNewSignals:false},{...macro,priceConfirmationAfter:NOW+1}])assert.equal(range(run(tf,side,{fundamental}),tf).length,0);
    const blocked=run(tf,side,{frameAvailability:{[higher[tf]]:{available:false}}});assert.equal(range(blocked,tf).length,0);
    const strongOpposite=fixture(tf,side);strongOpposite[higher[tf]]=strongOpposite[higher[tf]].map((b,i)=>{const c=3750-side*i*.4;return{...b,open:c+side*.4,close:c,high:Math.max(c,c+side*.4)+.2,low:Math.min(c,c+side*.4)-.2};});
    assert.equal(range(run(tf,side,{frames:strongOpposite}),tf).length,0);
    const seeded=run(tf,side,{asOf:NOW+20,previousSignals:[s],costs:{spread:100,commission:100,slippage:100}});
    const kept=seeded.signals.find(x=>x.id===s.id);assert.ok(kept);assert.deepEqual([kept.entry,kept.sl,kept.tp,kept.createdAt],[s.entry,s.sl,s.tp,s.createdAt]);
    const future=fixture(tf,side);future[tf].push({...future[tf].at(-1),time:NOW,end:NOW+periods[tf],close:5000,high:5001,low:100,closed:true});assert.deepEqual(range(run(tf,side,{frames:future}),tf),range(report,tf));
    assert.equal(range(run(tf,side,{market:'BTCUSDT'}),tf).length,0);
  }
});
test('v4.12 preserves v4.11 issued signals without resetting levels',()=>{
 const [s]=range(run('5m',1),'5m');assert.ok(s);const prior={...s,version:'4.11.0'};
 const report=run('5m',1,{previousSignals:[prior],asOf:NOW+20});const retained=report.signals.find(x=>x.id===prior.id);
 assert.ok(retained);assert.equal(retained.version,'4.11.0');assert.deepEqual([retained.entry,retained.sl,retained.tp],[prior.entry,prior.sl,prior.tp]);assert.equal(GOLDEN_VERSION,'4.50.0');
});

test("Gold M5 can target over 200 pips with the original entry and stop", () => {
  const previousLevels = {
    1: { entry: 3739.76, sl: 3733.88, tp: 3747.76 },
    [-1]: { entry: 3760.24, sl: 3766.12, tp: 3752.24 },
  };
  for (const side of [1, -1]) {
    const frames = fixture("5m", side);
    for (const candle of frames["5m"]) {
      for (const key of ["open", "high", "low", "close"]) {
        candle[key] = 3750 + (candle[key] - 3750) * 3;
      }
    }
    const [signal] = range(run("5m", side, { frames }), "5m");
    const old = previousLevels[side];
    assert.ok(signal);
    assert.deepEqual([signal.entry, signal.sl, signal.originalTarget], [old.entry, old.sl, old.tp]);
    assert.equal(signal.targetTimeframe, "5m");
    assert.ok(side * (signal.tp - signal.entry) / .1 > 200);
    assert.ok(signal.netRR > 3.4 && signal.netRR <= 4);
    const opposingEdges = frames["5m"].slice(0, -1).map(bar => side === 1 ? bar.high : -bar.low);
    assert.ok(side * signal.tp < Math.max(...opposingEdges));
  }
});
