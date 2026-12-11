import test from 'node:test';
import assert from 'node:assert/strict';
import { goldM5ReverseSide, planGoldM5ReverseConflict } from '../lib/golden-xau-conflict.mjs';
import { evaluateGoldenSignals, GOLDEN_VERSION } from '../lib/golden-engine.mjs';
import { liveGoldenCounterparts, replayGoldenForDisplay, signalVisuals } from '../lib/golden-display.mjs';
import { goldenResultLabel } from '../lib/golden-result-label.mjs';

const at = Date.parse('2026-12-11T15:55:00+07:00')/1000;
const bar = { time: at-300, end: at, open: 100, high: 102, low: 98, close: 100, closed: true, volume: 100 };
function position(side, extra={}) {
  const dir = side === 'buy' ? 1 : -1;
  return { id: side, market: 'XAUUSD', mode: 'live', version: '4.48.0', timeframe: '5m', executionTimeframe: '5m',
    side, status: 'active', method: 'gold-snr-flip-v432', setupKey: side, score: 84, tick: .01,
    entry: 101, entryLow: 100.9, entryHigh: 101.1, sl: 101-dir*10, tp: 101+dir*15, risk: 10, riskWithCosts: 10.5, atr: 2,
    createdAt: at-1200, validFrom: at-900, expiresAt: at+600, lastEvaluatedAt: at,
    filledAt: at-900, fillObservedAt: at-600, costs: {spread:.3,commission:.1,slippage:.1}, ...extra };
}
const quote = () => ({ bar, at, frame: '5m' });
for (const pressure of [1,-1]) {
  const preferred = pressure === 1 ? 'sell' : 'buy';
  const loser = preferred === 'buy' ? 'sell' : 'buy';
  test(`reverse pressure ${pressure}: ${preferred} survives; ${loser} cut at observed price`, () => {
    const winner = position(preferred,{createdAt:at});
    const old = position(loser);
    assert.equal(goldM5ReverseSide(pressure),preferred);
    const plan = planGoldM5ReverseConflict({signal:winner,existing:[old],pressure,quote});
    assert.equal(plan.reason,null);
    assert.equal(plan.changes.length,1);
    const cut = plan.changes[0];
    assert.equal(cut.status,'cut');
    assert.equal(cut.resolvedAt,at);
    assert.equal(cut.conflictExit.signalId,winner.id);
    assert.equal(cut.r, loser==='buy' ? Number((-1.5/10.5).toFixed(8)) : Number((.5/10.5).toFixed(8)));
    assert.match(goldenResultLabel(cut,{id:'XAUUSD',precision:2}),loser==='buy'?/CUT LOSS/:/CUT PROFIT/);
    assert.equal(old.status,'active');
    const pending = position(loser,{status:'pending',filledAt:null,fillObservedAt:null,validFrom:at+60});
    const cancel = planGoldM5ReverseConflict({signal:winner,existing:[pending],pressure,quote:()=>null}).changes[0];
    assert.equal(cancel.status,'cancelled');
    assert.equal(cancel.r,undefined);
    assert.equal(cancel.filledAt,null);
  });
}

test('neutral pressure, wrong reverse, and missing exit evidence do not switch',()=>{
  const sell=position('sell',{createdAt:at}), buy=position('buy');
  for (const [pressure,observed] of [[0,quote],[-1,quote],[1,()=>null]]) {
    const plan=planGoldM5ReverseConflict({signal:sell,existing:[buy],pressure,quote:observed});
    assert.ok(plan.reason);
    assert.deepEqual(plan.changes,[]);
  }
  const possiblyFilled=position('buy',{status:'pending',filledAt:null,fillObservedAt:null});
  const plan=planGoldM5ReverseConflict({signal:sell,existing:[buy,possiblyFilled],pressure:1,quote:old=>old===buy?quote():({bar:{...bar,closed:false,time:at,low:99},at,frame:'5m'})});
  assert.ok(plan.reason);
  assert.deepEqual(plan.changes,[]);
});

test('SIM and different timeframe cannot change the LIVE book or terminal history',()=>{
  const others=[position('buy',{mode:'technical-replay'}),position('buy',{timeframe:'15m'}),position('buy',{status:'tp'}),position('buy',{market:'EURUSD'})];
  assert.deepEqual(planGoldM5ReverseConflict({signal:position('sell',{createdAt:at}),existing:others,pressure:1,quote}).changes,[]);
});

test('reported screenshot: different SIM SELL and LIVE BUY on XAUUSD M5 show only LIVE BUY; keep SIM TP/SL',()=>{
  const live=position('buy',{id:'live-2255',createdAt:at-300,sourceClosedAt:at-600});
  const sim=position('sell',{id:'sim-2240',mode:'technical-replay',createdAt:at-1200,sourceClosedAt:at-1500});
  const tp={...sim,id:'historical-tp',status:'tp',resolvedAt:at-600};
  const sl={...sim,id:'historical-sl',status:'sl',resolvedAt:at-600};
  const m15={...sim,id:'m15',timeframe:'15m'};
  const nonGold={...sim,id:'other',market:'EURUSD'};
  const replay=[sim,tp,sl,m15,nonGold], before=structuredClone(replay);
  assert.equal(liveGoldenCounterparts([live],replay).size,0);
  const shown=replayGoldenForDisplay([live],replay);
  assert.deepEqual(shown.map(s=>s.id),[tp.id,sl.id,m15.id,nonGold.id]);
  assert.deepEqual(replay,before);
  const visuals=signalVisuals([live,...replayGoldenForDisplay([live],[sim])],{bars:[{...bar,time:at-1800}],period:300});
  assert.deepEqual(visuals.labels.map(l=>l.id),[live.id]);
  assert.deepEqual(replayGoldenForDisplay([{...live,status:'tp'}],[sim]),[sim]);
  assert.deepEqual(replayGoldenForDisplay([{...live,reverseAtActivation:true}],[sim]),[sim]);
});

for(const pressure of [1,-1]) for(const mode of ['live','technical-replay']) {
  test(`v4.48 ledger upgrade: ${mode}, pressure ${pressure}, actual engine cuts only opposing M5`,()=>{
    const bars = Array.from({length:180},(_,i)=>{
      const close=3500 + pressure*(i*.3 + Math.max(0,i-171)*.6);
      const open=close-pressure*(i>171?.9:.3);
      return { time:at-(180-i)*300,end:at-(179-i)*300,open,close,low:Math.min(open,close)-.12,high:Math.max(open,close)+.12,closed:true,volume:100 };
    });
    const close=bars.at(-1).close;
    const open=['buy','sell'].map(side=>{
      const dir=side==='buy'?1:-1;
      return position(side,{mode,entry:close+1,entryLow:close+.9,entryHigh:close+1.1,sl:close+1-dir*10,tp:close+1+dir*15});
    });
    const terminal={...open[0],id:'history-sl',status:'sl',resolvedAt:at-300,exit:open[0].sl,r:-1};
    const before=structuredClone([...open,terminal]);
    const result=evaluateGoldenSignals({market:'XAUUSD',frames:{'5m':bars},asOf:at,mode,previousSignals:[...open,terminal],
      options:{goldM5ConflictReverse:true,goldAdaptiveDirection:true,replayFrom:at-1},
      fundamental:{available:true,fresh:true,allowNewSignals:true,bias:'neutral',knownAt:at,validUntil:at+90}});
    assert.equal(result.version,GOLDEN_VERSION);
    assert.equal(result.config.goldM5ConflictReverse,true);
    const winner=pressure===1?'sell':'buy', loser=pressure===1?'buy':'sell';
    assert.equal(result.signals.find(s=>s.id===winner).status,'active');
    assert.equal(result.signals.find(s=>s.id===loser).status,'cut');
    assert.equal(result.signals.find(s=>s.id==='history-sl').status,'sl');
    assert.equal(result.signals.find(s=>s.id==='history-sl').r,-1);
    assert.deepEqual([...open,terminal],before);
  });
}
