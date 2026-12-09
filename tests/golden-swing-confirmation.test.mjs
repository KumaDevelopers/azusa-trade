import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyUntouchedSwingPath, freshSwingNewsClose } from '../lib/golden-swing-confirmation.mjs';
import { rotationPressureIssue } from '../lib/golden-market-strategies.mjs';
const bar=(time,end,open=105,high=108,low=103,close=106)=>({time,end,open,high,low,close,closed:true});
const periods={'5m':300,'15m':900,'1h':3600,'4h':14400};
const frames={'1h':{available:true,bars:[bar(0,3600)]},'15m':{available:true,bars:[bar(3600,4500)]},'5m':{available:true,bars:[bar(4500,4800),bar(4800,5100)]}};
const input={frames,periods,sourceFrame:'4h',from:0,to:5100,side:1,entry:100,tp:110};
test('swing path bridges a short M5 window using contiguous closed bars without inventing fills',()=>{
 assert.deepEqual(verifyUntouchedSwingPath(input),{ok:true,frames:['1h','15m','5m']});
 for(const side of [1,-1]){
  const setup={...input,side,entry:side===1?100:110,tp:side===1?110:100};
  for(const touch of [100,110]){
   const x=structuredClone(frames);if(touch===100)x['1h'].bars[0].low=100;else x['1h'].bars[0].high=110;
   assert.equal(verifyUntouchedSwingPath({...setup,frames:x}).ok,false);
  }
 }
 for(const changed of [null, {...frames['15m'],available:false},{available:true,bars:[{...frames['15m'].bars[0],closed:false}]}]){
  assert.equal(verifyUntouchedSwingPath({...input,frames:{...frames,'15m':changed}}).ok,false);
 }
 assert.equal(verifyUntouchedSwingPath({...input,to:5200}).ok,false);
});
test('swing post-news confirmation uses two contiguous fully post-cutoff closes and actual directional structure',()=>{
 const bars=[bar(300,600,105,108,103,106),bar(600,900,106,109,105,108)];
 const f=[{atr:2,structureSide:0},{atr:2,structureSide:1}];
 assert.equal(freshSwingNewsClose(bars,f,300,1,905),900);
 assert.equal(freshSwingNewsClose(bars,f,301,1,905),null);
 assert.equal(freshSwingNewsClose(bars,f,300,-1,905),null);
 assert.equal(freshSwingNewsClose(bars,f,300,1,1201),null);
 assert.equal(freshSwingNewsClose([bars[0],{...bars[1],closed:false}],f,300,1,905),null);
});
test('Gold range fade rejects a six-candle counter impulse even when macro source trend agrees',()=>{
 const bars=[3765.17,3765.97,3765.37,3772.16,3769.51,3772.71,3772.97].map((close,time)=>({close,time}));
 const values=bars.map(()=>({atr:5.10712738,trend:-1,efficiency:.24}));
 assert.match(rotationPressureIssue(bars,values,6,{direction:-1,anchor:5}),/Impuls enam candle/);
});
