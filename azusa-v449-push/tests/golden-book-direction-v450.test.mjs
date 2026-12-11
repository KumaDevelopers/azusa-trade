import test from 'node:test';
import assert from 'node:assert/strict';
import {goldBookDominance,reconcileGoldBooks} from '../lib/golden-book-direction.mjs';
import {evaluateGoldenSignals,GOLDEN_VERSION} from '../lib/golden-engine.mjs';
const t=1797001200, at=t+120;
function bar(time,period,open,close,closed=true) { return {time,end:time+period,open,close,high:Math.max(open,close)+.1,low:Math.min(open,close)-.1,volume:100,closed}; }
function feeds(side=1) {
  const m5=Array.from({length:30},(_,i)=>{const c=3700-side*(i-29)*.9;return bar(t-(30-i)*300,300,c+side*.7,c);});
  const m1=Array.from({length:13},(_,i)=>{const c=3700+side*(12-i)*.18;return bar(t-(13-i)*60,60,c+side*.18,c);});
  m1.push(bar(t,60,3700,3701.6),bar(t+60,60,3701.6,3702.6));
  if(side===-1) for(let i=13;i<15;i++){const b=m1[i];m1[i]=bar(b.time,60,7400-b.open,7400-b.close);}
  return {'5m':{bars:m5,checkedAt:at},'1m':{bars:m1,checkedAt:at}};
}
function position(side,mode,status='active',extra={}) {
 const d=side==='buy'?1:-1,entry=3700-d*2;
 return {id:`${mode}-${side}`,market:'XAUUSD',version:'4.49.0',mode,timeframe:'5m',method:'trend-pullback',side,status,entry,entryLow:entry,entryHigh:entry,sl:entry-d*10,tp:entry+d*20,createdAt:t-300,validFrom:t-240,lastEvaluatedAt:t,expiresAt:at+900,filledAt:status==='active'?t-240:null,fillObservedAt:status==='active'?t-180:null,costs:{spread:.3,commission:.1,slippage:.1},riskWithCosts:10.5,tick:.01,...extra};
}
for(const side of [1,-1])test(`two fresh M1 closes override stale ${side===1?'SELL':'BUY'} M5 structure only for M5`,()=>{
 const f=feeds(side),want=side===1?'buy':'sell',against=side===1?'sell':'buy';
 assert.equal(goldBookDominance({'5m':f['5m']},'5m',at)?.side,against);
 assert.deepEqual(goldBookDominance(f,'5m',at),{side:want,at,timeframe:'1m'});
 assert.equal(goldBookDominance(f,'15m',at),null);
 const winner=position(against,'live','active',{createdAt:t,validFrom:t,filledAt:t,fillObservedAt:t+60,lastEvaluatedAt:at});
 const loser=position(want,'technical-replay');
 const r=reconcileGoldBooks({live:[winner],replay:[loser],feeds:f,at,ready:true});
 assert.equal(r.live[0],winner);assert.equal(r.replay[0].status,'cut');assert.equal(r.replay[0].conflictExit.confirmationTimeframe,'1m');
 assert.equal(r.decisions[0].rawDominance,want);assert.equal(r.decisions[0].side,against);assert.ok(r.replay[0].r>0);assert.deepEqual(r.blockedFrames,[]);
 assert.equal(r.replay[0].sl,loser.sl);assert.equal(r.replay[0].tp,loser.tp);
});
test('one M1 close or a forming candle cannot reverse M5 dominance',()=>{
 const f=feeds();f['1m'].bars.at(-1).closed=false;
 assert.equal(goldBookDominance(f,'5m',at)?.side,'sell');
});
test('stale, future or discontinuous M1 cannot override M5',()=>{
 const stale=feeds();stale['1m'].checkedAt=at-61;assert.equal(goldBookDominance(stale,'5m',at)?.side,'sell');
 const gap=feeds();gap['1m'].bars.splice(5,1);assert.equal(goldBookDominance(gap,'5m',at)?.side,'sell');
 assert.notEqual(goldBookDominance(feeds(),'5m',t+60)?.timeframe,'1m');
});
test('normal TP/SL wins if already resolved; fast confirmation cannot rewrite',()=>{
 const winner=position('buy','live'),loser=position('sell','technical-replay','sl',{resolvedAt:t+60,r:-1});
 const r=reconcileGoldBooks({live:[winner],replay:[loser],feeds:feeds(),at,ready:true});assert.equal(r.replay[0],loser);assert.equal(r.decisions.length,0);
});
test('v4.49 history is accepted by v4.50',()=>{
 const old=position('buy','live','tp',{resolvedAt:t,r:2,exit:3718});
 const r=evaluateGoldenSignals({market:'XAUUSD',frames:{},asOf:at,mode:'live',previousSignals:[old]});
 assert.equal(GOLDEN_VERSION,'4.51.0');assert.equal(r.signals.find(s=>s.id===old.id)?.status,'tp');
});
