import test from 'node:test';
import assert from 'node:assert/strict';
import { reconcileGoldBooks, goldBookVisible, goldBookConflictFrames, goldBookDominance } from '../lib/golden-book-direction.mjs';
import { GOLDEN_VERSION, evaluateGoldenSignals, summarizeGoldenSignals } from '../lib/golden-engine.mjs';
import { goldenResultLabel } from '../lib/golden-result-label.mjs';
const at=1797001200; // closed candle boundary
function trend(side=1) {
  const bars=Array.from({length:30},(_,i)=>{
    const close=3700+side*(i-29)*.9,open=close-side*.7;
    return {time:at-(30-i)*300,end:at-(29-i)*300,open,close,low:Math.min(open,close)-.15,high:Math.max(open,close)+.15,closed:true,volume:100};
  });
  return {'5m':{bars,checkedAt:at,source:'biquote MT5'}};
}
function position(side,mode='live',status='active',extra={}) {
  const d=side==='buy'?1:-1,entry=3700-d*3;
  return {id:`${mode}-${side}-${status}`,market:'XAUUSD',version:'4.48.0',mode,timeframe:'5m',method:'trend-pullback',side,status,entry,entryLow:entry,entryHigh:entry,sl:entry-d*10,tp:entry+d*20,createdAt:at-900,validFrom:at-600,lastEvaluatedAt:at,expiresAt:at+900,filledAt:status==='active'?at-600:null,fillObservedAt:status==='active'?at-300:null,costs:{spread:.3,commission:.1,slippage:.1},riskWithCosts:10.5,tick:.01,...extra};
}
function run(live,replay,feeds=trend(1),ready=true,clock=at){return reconcileGoldBooks({live,replay,feeds,at:clock,ready});}
test('raw BUY dominance cuts an already active SIM SELL (follow BUY), not a fake SL',()=>{
  const buy=position('buy'),sell=position('sell','technical-replay');
  const r=run([buy],[sell]);
  assert.equal(r.live[0].status,'active');assert.equal(r.replay[0].status,'cut');assert.ok(r.replay[0].r>0);
  assert.equal(r.replay[0].exit,3700.1);assert.equal(r.replay[0].conflictExit.signalId,buy.id);
  assert.deepEqual(r.blockedFrames,[]);assert.equal(sell.status,'active');
  assert.match(goldenResultLabel(r.replay[0],{id:'XAUUSD',precision:2}),/pips.*CUT PROFIT/);
  assert.equal(summarizeGoldenSignals(r.replay,'technical-replay').cutProfits,1);
});
test('raw SELL dominance cancels losing unfilled BUY (follow SELL) and keeps the older SELL',()=>{
  const sell=position('sell','technical-replay'),buy=position('buy','live','pending',{validFrom:at+60});
  const r=run([buy],[sell],trend(-1));
  assert.equal(r.live[0].status,'cancelled');assert.equal(r.replay[0].status,'active');assert.equal(r.live[0].r,undefined);
});
test('raw SELL dominance cuts an underwater LIVE BUY (follow SELL), even if winning SELL is SIM',()=>{
  const buy=position('buy','live','active',{entry:3704,entryLow:3704,entryHigh:3704,sl:3694,tp:3724});
  const r=run([buy],[position('sell','technical-replay')],trend(-1));
  assert.equal(r.live[0].status,'cut');assert.ok(r.live[0].r<0);assert.equal(r.replay[0].status,'active');
  assert.equal(summarizeGoldenSignals(r.live,'live').cutLosses,1);
});
test('neutral/stale/missing direction hides conflicting actionable labels, never rewrites history',()=>{
  const buy=position('buy'),sell=position('sell','technical-replay'),done=position('sell','live','sl',{id:'done'});
  const r=run([buy,done],[sell],{},false);
  assert.deepEqual(r.blockedFrames,['5m']);assert.deepEqual(r.live,[buy,done]);
  assert.deepEqual(goldBookVisible(r.live,r.blockedFrames),[done]);assert.deepEqual(goldBookVisible(r.replay,r.blockedFrames),[]);
  const neutral=trend();neutral['5m'].bars=neutral['5m'].bars.map(b=>({...b,open:3700,close:3700,high:3701,low:3699}));
  assert.equal(goldBookDominance(neutral,'5m',at),null);assert.deepEqual(run([buy],[sell],neutral).blockedFrames,['5m']);
});
test('forming candle touch prevents fake pending CANCEL; wait for normal fill/SL',()=>{
  const buy=position('buy'),sell=position('sell','technical-replay','pending',{entry:3701,sl:3711,tp:3681});
  const feed=trend(1);feed['5m'].bars.push({time:at,end:at+300,open:3700,close:3700.5,high:3702,low:3699,closed:false});feed['5m'].checkedAt=at+10;
  const r=run([buy],[sell],feed,true,at+10);
  assert.equal(r.replay[0].status,'pending');assert.deepEqual(r.blockedFrames,['5m']);
});
test('other timeframes and non-gold pairs are not changed',()=>{
  const buy=position('buy'),other=position('sell','technical-replay','active',{timeframe:'15m'}),fx=position('sell','technical-replay','active',{market:'EURUSD',id:'fx'});
  const r=run([buy],[other,fx]);assert.deepEqual(r.replay,[other,fx]);assert.deepEqual(r.blockedFrames,[]);
});
test('same-book conflicts also reconcile, terminal results stay fixed',()=>{
  const buy=position('buy'),sell=position('sell'),old=position('sell','live','tp',{id:'old',resolvedAt:at-300,r:2});
  const r=run([buy,sell,old],[]);assert.equal(r.live[1].status,'cut');assert.equal(r.live[2],old);
});
test('future winner cannot trigger cancellation; no future source bars',()=>{
  const buy=position('buy','live','active',{createdAt:at+10}),sell=position('sell','technical-replay','pending',{validFrom:at+30});
  const r=run([buy],[sell]);assert.equal(r.replay[0].status,'pending');assert.deepEqual(r.blockedFrames,['5m']);
  assert.equal(goldBookDominance(trend(),'5m',at-1)?.at,at-300);
});
test('4.48 terminal ledger is still accepted by v4.52 engine',()=>{
  const old=position('buy','live','tp',{resolvedAt:at,r:2,exit:3717});
  const r=evaluateGoldenSignals({market:'XAUUSD',frames:{},asOf:at,mode:'live',previousSignals:[old]});
  assert.equal(GOLDEN_VERSION,'4.52.0');assert.equal(r.signals.find(s=>s.id===old.id)?.status,'tp');
});
test('fresh M1 fills the gap since SIM M5 cursor without changing TP or SL',()=>{
  const feed=trend(1);
  feed['1m']={checkedAt:at+120,bars:[0,1].map(i=>({time:at+60*i,end:at+60*(i+1),open:3700+i*.2,close:3700+(i+1)*.2,high:3700+(i+1)*.2+.1,low:3700+i*.2-.1,closed:true,volume:30}))};
  const buy=position('buy','live','active',{createdAt:at+60,lastEvaluatedAt:at+120}),sell=position('sell','technical-replay');
  const r=run([buy],[sell],feed,true,at+120);
  assert.equal(r.replay[0].status,'cut');assert.equal(r.replay[0].exit,3700.5);assert.equal(r.replay[0].lastEvaluatedAt,at+120);assert.equal(r.replay[0].sl,sell.sl);assert.equal(r.replay[0].tp,sell.tp);
});
test('unresolved opponents block the entire switch; no partial cancellation',()=>{
  const buy=position('buy'),sell=position('sell','technical-replay'),pending=position('sell','live','pending',{validFrom:at+60}),unknown={...sell,id:'unknown',fillObservedAt:null};
  const r=run([buy,pending],[sell,unknown]);assert.deepEqual(r.live,[buy,pending]);assert.deepEqual(r.replay,[sell,unknown]);assert.deepEqual(r.blockedFrames,['5m']);
});
test('no close or cancel on stale quotes; no terminal history alteration',()=>{
  const feed=trend();feed['5m'].checkedAt=at-600;
  const buy=position('buy'),sell=position('sell','technical-replay');const r=run([buy],[sell],feed);
  assert.equal(r.replay[0].status,'active');assert.deepEqual(r.blockedFrames,['5m']);
});

test('M5 raw BUY keeps BUY and cancels unfilled SELL, with follow audit metadata',()=>{
  const buy=position('buy'),sell=position('sell','technical-replay','pending',{validFrom:at+60});
  const r=run([buy],[sell],trend(1));
  assert.equal(r.live[0],buy);assert.equal(r.replay[0].status,'cancelled');
  assert.equal(r.replay[0].conflictExit.rawDominance,'buy');assert.equal(r.replay[0].conflictExit.side,'buy');
  assert.equal(r.decisions[0].rawDominance,'buy');assert.equal(r.decisions[0].side,'buy');
  assert.equal(r.replay[0].r,undefined);
});
test('M15 conflict still follows raw dominance',()=>{
  const buy=position('buy','live','active',{timeframe:'15m'}),sell=position('sell','technical-replay','pending',{timeframe:'15m',validFrom:at+60});
  const bars=trend(1)['5m'].bars.map((b,i,a)=>({...b,time:at-(a.length-i)*900,end:at-(a.length-i-1)*900}));
  const r=run([buy],[sell],{'15m':{bars,checkedAt:at}});
  assert.equal(r.live[0],buy);assert.equal(r.replay[0].status,'cancelled');assert.equal(r.decisions[0].side,'buy');assert.equal(r.decisions[0].rawDominance,'buy');
});
test('4.50 terminal records survive version upgrade to 4.52',()=>{
  const old=position('sell','live','sl',{version:'4.50.0',resolvedAt:at-60,r:-1,exit:3713});
  const r=evaluateGoldenSignals({market:'XAUUSD',frames:{},asOf:at,mode:'live',previousSignals:[old]});
  assert.equal(r.signals.find(s=>s.id===old.id)?.status,'sl');
});

for(const version of ['4.49.1','4.51.0']) for(const mode of ['live','technical-replay']) test(`${version} ${mode} open and terminal ledger survive v4.52`,()=>{
  const active=position('buy',mode,'active',{version});
  const old=position('sell',mode,'sl',{version,resolvedAt:at-60,r:-1,exit:3713});
  const r=evaluateGoldenSignals({market:'XAUUSD',frames:{},asOf:at,mode,previousSignals:[active,old]});
  for(const prior of [active,old]) {const retained=r.signals.find(s=>s.id===prior.id);assert.ok(retained);for(const k of ['status','version','entry','sl','tp','resolvedAt','r','exit'])assert.equal(retained[k],prior[k]);}
});
