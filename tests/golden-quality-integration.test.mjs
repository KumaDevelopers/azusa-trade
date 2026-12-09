import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateGoldenSignals, GOLDEN_FRAMES, summarizeGoldenSignals} from '../lib/golden-engine.mjs';
import {frames as periods} from '../lib/instruments.mjs';

const NOW=1700000100;
const macro={available:true,fresh:true,allowNewSignals:true,blocked:false,bias:'neutral',knownAt:NOW,validUntil:NOW+120};
function swingFrames(side=1){
  const frames=Object.fromEntries(GOLDEN_FRAMES.map(tf=>[tf,Array.from({length:120},(_,i)=>{
    const end=NOW-(tf==='1h'?1800:0)-(119-i)*periods[tf], close=100+i*.15;
    return {time:end-periods[tf],end,open:close-.15,close,high:close+.25,low:close-.25,volume:100,closed:true};
  })]));
  const source=frames['1h'],base=source.at(-3).close;
  Object.assign(source.at(-2),{open:base+.1,high:base+.4,low:base-.12,close:base+.22});
  Object.assign(source.at(-1),{open:base+.22,high:base+.25,low:base-.6,close:base-.35});
  const trigger=frames['15m'];
  [[-.30,-.20,-.60,-.48],[-.48,.08,-.50,-.03],[-.03,.33,-.08,.28]].forEach((v,i)=>{
    const [open,high,low,close]=v.map(x=>base+x);Object.assign(trigger[trigger.length-3+i],{open,high,low,close});
  });
  const close=trigger.at(-1).close;
  Object.assign(frames['5m'].at(-1),{open:close-.1,high:close+.15,low:close-.2,close});
  if(side<0)for(const bars of Object.values(frames))for(const b of bars){
    [b.open,b.close,b.high,b.low]=[240-b.open,240-b.close,240-b.low,240-b.high];
  }
  return frames;
}
for(const side of [1,-1])test(`closed opposite HTF structure vetoes Gold continuation despite aligned EMA (${side})`,()=>{
  const frames=swingFrames(side),input={market:'XAUUSD',frames,asOf:NOW+5,fundamental:macro,costs:{spread:.001,commission:0,slippage:0}};
  const control=evaluateGoldenSignals(input);
  assert.ok(control.signals.some(s=>s.timeframe==='1h'&&s.method==='gold-swing-trigger'));
  const higher=frames['4h'],last=higher.at(-1);
  if(side===1){const level=Math.min(...higher.slice(-3,-1).map(b=>b.low));Object.assign(last,{open:level+.65,high:level+.8,low:level-.45,close:level-.4});}
  else{const level=Math.max(...higher.slice(-3,-1).map(b=>b.high));Object.assign(last,{open:level-.65,high:level+.45,low:level-.8,close:level+.4});}
  const blocked=evaluateGoldenSignals(input);
  const candidate=blocked.candidates.find(s=>s.timeframe==='1h'&&s.method==='gold-swing-trigger');
  assert.ok(candidate,'rejected proposal stays reviewable');
  const htf=candidate.htf.find(h=>h.timeframe==='4h');
  assert.equal(htf.trend,side,'EMA still points in original direction');
  assert.equal(htf.structureSide,-side,'only closed structural evidence changed');
  assert.ok(candidate.rejectionReasons.some(reason=>/Struktur terbaru timeframe atas/.test(reason)));
  assert.ok(!blocked.signals.some(s=>s.timeframe==='1h'&&s.method==='gold-swing-trigger'));
  const future=structuredClone(frames);
  future['4h'].push({...last,time:NOW,end:NOW+periods['4h'],open:100,high:1000,low:1,close:100});
  assert.deepEqual(evaluateGoldenSignals({...input,frames:future}).signals,blocked.signals);
});

test('v4.16 ledger wins and losses keep their version, levels and outcomes after quality upgrade',()=>{
  const prior=['sl','tp'].map((status,i)=>({
    id:'legacy-'+status,setupKey:'legacy-'+status,version:'4.16.0',market:'EURUSD',timeframe:'1h',mode:'live',side:'buy',method:'forex-position-retest',
    status,entry:1.1,entryLow:1.0999,entryHigh:1.1001,sl:1.099,tp:1.102,createdAt:NOW-7200,issuedAt:NOW-7200,
    expiresAt:NOW-3600,lastEvaluatedAt:NOW-3600,resolvedAt:NOW-3600+i,r:status==='tp'?2:-1,reasons:['Original publication'],costs:{spread:.0001,commission:0,slippage:0}
  }));
  const report=evaluateGoldenSignals({market:'EURUSD',frames:{},asOf:NOW,fundamental:macro,previousSignals:prior});
  for(const old of prior)assert.deepEqual(report.signals.find(s=>s.id===old.id),old);
  assert.equal(report.metrics.wins,1);assert.equal(report.metrics.losses,1);assert.equal(report.metrics.winRate,50);
  assert.deepEqual(report.metrics.targetWinRateRange,[70,80]);assert.equal(report.metrics.targetVerified,false);
  const highObserved=summarizeGoldenSignals(Array.from({length:5},(_,i)=>({...prior[i===4?0:1],id:String(i)})));
  assert.equal(highObserved.winRate,80);assert.equal(highObserved.targetVerified,false,'sample WR is not validation');
});
