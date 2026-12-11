import test from 'node:test';
import assert from 'node:assert/strict';
import { forexPip, forexTargetPlan, FOREX_MIN_NET_PIPS, forexPositionSetups, FX_POSITION, forexHorizonRangeSetups, FX_HORIZON_RANGE } from '../lib/golden-forex-targets.mjs';
import {evaluateGoldenSignals,GOLDEN_VERSION} from '../lib/golden-engine.mjs';
const NOW=1700000100;
function fixture(market,side=1,frame='5m'){
 const pip=forexPip(market),base=market==='USDJPY'?160:1.1,d=side,price=x=>base+d*x*pip;
 const make=(time,end,o,h,l,c)=>({time,end,open:price(o),high:Math.max(price(h),price(l)),low:Math.min(price(h),price(l)),close:price(c),volume:100,closed:true});
 const targetFrame=frame==='1h'?'1d':'1h',period=frame==='1h'?86400:3600,sourcePeriod=frame==='1h'?3600:300;
 const scale=frame==='1h'?4:1;
 const hbars=Array.from({length:80},(_,i)=>{const end=NOW-(79-i)*period,c=(i-79)*3*scale;return make(end-period,end,c-3*scale,c+2*scale,c-10*scale,c)});
 Object.assign(hbars.at(-1),make(NOW-period,NOW,-8*scale,4*scale,-10*scale,3*scale));
 // A closed HTF breakout supports a measured extension. Synthetic evidence,
 // not a market forecast or performance claim.
 const hfeatures=hbars.map(x=>({trend:d,atr:25*scale*pip,fast:x.close-d*5*scale*pip,efficiency:.6}));
 const bars=Array.from({length:60},(_,i)=>{const end=NOW-(59-i)*sourcePeriod,c=(i-59)*.5*scale;return make(end-sourcePeriod,end,c-.5*scale,c+scale,c-2*scale,c)});
 const values=bars.map(x=>({trend:d,structureSide:d,atr:4*scale*pip,fast:x.close-d*scale*pip,efficiency:.6}));
 return {market,frame,all:{[targetFrame]:{bars:hbars,features:hfeatures,available:true}},bars,values,index:bars.length-1,decisionAt:NOW,side:d,entry:price(-3*scale),baseTarget:price(8*scale),roundTrip:.5*pip,riskWithCosts:8*scale*pip,tick:pip/10,isRange:false};
}
test('pip unit JPY vs non-JPY; defaults are net target floors',()=>{
 assert.equal(forexPip('USDJPY'),.01);assert.equal(forexPip('GBPJPY'),.01);assert.equal(forexPip('GBPUSD'),.0001);assert.equal(forexPip('EURUSD'),.0001);
 assert.equal(FOREX_MIN_NET_PIPS['5m'],30);assert.equal(FOREX_MIN_NET_PIPS['1h'],100);
});
for(const market of ['GBPUSD','USDJPY'])for(const side of [1,-1])for(const frame of ['5m','1h'])test(`${market} ${frame} ${side}: confirmed HTF target and correct net pips`,()=>{
 const input=fixture(market,side,frame),r=forexTargetPlan(input);
 assert.ok(r.extended,JSON.stringify(r));assert.ok(r.netPips>=FOREX_MIN_NET_PIPS[frame]);assert.ok(side*(r.target-input.entry)>0);
 assert.ok(Math.abs((side*(r.target-input.entry)-input.roundTrip)/forexPip(market)-r.netPips)<1e-7);
 const future=structuredClone(input);const h=future.all[r.targetFrame];h.bars.push({...h.bars.at(-1),end:NOW+999999,time:NOW,high:1e6,low:.001});h.features.push({trend:-side,structureSide:-side,atr:1e6});assert.deepEqual(forexTargetPlan(future),r);
 const missing=structuredClone(input);missing.all[r.targetFrame].available=false;assert.ok(!forexTargetPlan(missing).extended);
 const opposite=structuredClone(input);opposite.all[r.targetFrame].features.at(-1).trend=-side;assert.ok(!forexTargetPlan(opposite).extended);
 const shift=structuredClone(input);shift.all[r.targetFrame].features.at(-1).structureSide=-side;assert.ok(!forexTargetPlan(shift).extended,'a confirmed opposing structural break vetoes a lagging aligned EMA');
 assert.ok(!forexTargetPlan({...input,isRange:true}).extended);
});
for(const side of [1,-1])test(`opposing nearer target structure cannot be bypassed with a farther horizon (${side})`,()=>{
 const x=fixture('GBPUSD',side,'1h');x.positionRoute=true;
 const h=structuredClone(x.all['1d']);
 for(let i=0;i<h.bars.length;i++){h.bars[i].end=NOW-(h.bars.length-1-i)*604800;h.bars[i].time=h.bars[i].end-604800;}
 x.all['1w']=h;
 assert.ok(forexTargetPlan(x).extended);
 x.all['1d'].features.at(-1).structureSide=-side;
 const rejected=forexTargetPlan(x);assert.equal(rejected.extended,false);assert.ok(rejected.netPips<100);
 // The same contradiction is harmless until the D1 bar actually closes.
 const current=x.all['1d'];current.features.at(-1).structureSide=side;
 const before=forexTargetPlan(x);current.bars.push({...current.bars.at(-1),time:NOW,end:NOW+86400});current.features.push({...current.features.at(-1),structureSide:-side});
 assert.deepEqual(forexTargetPlan(x),before);
});
test('a previous material opposing pivot blocks the extension instead of forcing 30 pips',()=>{
 const input=fixture('GBPUSD'),h=input.all['1h'];const j=h.bars.length-5;h.bars[j].high=1.1010;h.bars[j].low=1.0950;
 const r=forexTargetPlan(input);assert.equal(r.extended,false);assert.ok(r.netPips<30);
});
for(const side of [1,-1])test(`a neutral nearer horizon cannot hide its material wall behind a farther target (${side})`,()=>{
 const x=fixture('GBPUSD',side);x.positionRoute=true;
 const farther=structuredClone(x.all['1h']);
 for(let i=0;i<farther.bars.length;i++){farther.bars[i].end=NOW-(farther.bars.length-1-i)*14400;farther.bars[i].time=farther.bars[i].end-14400;}
 x.all['4h']=farther;
 const nearer=x.all['1h'];nearer.features.at(-1).trend=0;nearer.features.at(-1).efficiency=.1;
 assert.ok(forexTargetPlan(x).extended,'a farther target may qualify when no nearer wall blocks it');
 const pivot=nearer.bars[nearer.bars.length-5];
 pivot[side===1?'high':'low']=1.1+side*.001;
 pivot[side===1?'low':'high']=1.1-side*.005;
 const blocked=forexTargetPlan(x);
 assert.equal(blocked.extended,false);assert.ok(blocked.netPips<30,'minimum pips must not override known nearer resistance/support');
});
test('v4.15 issued LIVE forex below new floor retains original TP and version',()=>{
 const s={id:'fixed-fx',setupKey:'fixed',version:'4.15.0',market:'GBPUSD',mode:'live',timeframe:'5m',executionTimeframe:'5m',side:'buy',method:'forex-range-retest',entry:1.3000,sl:1.2990,tp:1.3010,createdAt:NOW,issuedAt:NOW,validFrom:NOW,lastEvaluatedAt:NOW,expiresAt:NOW+1800,status:'active',filledAt:NOW,costs:{spread:.00003,commission:.00002,slippage:.00002},reasons:[]};
 const r=evaluateGoldenSignals({market:'GBPUSD',asOf:NOW,previousSignals:[s]});assert.equal(r.version,GOLDEN_VERSION);assert.equal(r.signals.length,1);assert.deepEqual([r.signals[0].version,r.signals[0].entry,r.signals[0].tp,r.signals[0].sl],[s.version,s.entry,s.tp,s.sl]);
});

function positionFixture(side=1,levels=[-2,-4,-5,-4.5,-2.5,0]){
 const input=fixture('GBPUSD',side),{bars,index}=input,pip=forexPip('GBPUSD');const close=bars[index].close;
 for(let j=0;j<levels.length;j++){
  const k=index-levels.length+1+j,c=close+side*levels[j]*pip,o=j?close+side*levels[j-1]*pip:c-side*pip;
  const roof=Math.max(side*o,side*c)+pip*.5,floor=Math.min(side*o,side*c)-pip;
  Object.assign(bars[k],{open:o,close:c,high:side===1?roof:-floor,low:side===1?floor:-roof});
 }
 return input;
}
for(const side of [1,-1])test(`position retest needs a completed pullback and closed structure break (${side})`,()=>{
 const {bars,values,index}=positionFixture(side);
 const a=forexPositionSetups('5m',bars,values,index);assert.ok(a.some(x=>x.method===FX_POSITION&&x.direction===side));
 const f=structuredClone(bars);f.push({...f.at(-1),time:NOW,end:NOW+300,high:100,low:.01});assert.deepEqual(forexPositionSetups('5m',f,values,index),a);
 const partial=structuredClone(bars);partial[index].closed=false;assert.deepEqual(forexPositionSetups('5m',partial,values,index),[]);
 const weak=positionFixture(side,[-2,-4,-5,-4.5,-2.5,-1.7]);weak.values[index].structureSide=0;
 assert.deepEqual(forexPositionSetups('5m',weak.bars,weak.values,index),[],'two weak continuation closes do not replace a structural break');
 const notBroken=structuredClone(bars);notBroken[index-1][side===1?'high':'low']=bars[index].close+side*.00005;
 assert.deepEqual(forexPositionSetups('5m',notBroken,values,index),[],'the actual candle must break the preceding structure, even if feature metadata says otherwise');
});
for(const side of [1,-1])test(`position invalidation retains the last confirmed pivot outside the sliding six bars (${side})`,()=>{
 const x=positionFixture(side,[-2,-4,-6,-5.5,-5,-4.5,-5,-2.5,0]),{bars,values,index}=x;
 const edge=side===1?'low':'high';bars[index-6][edge]-=side*.00005;
 const routes=forexPositionSetups('5m',bars,values,index),route=routes.find(s=>s.direction===side);
 assert.ok(route,JSON.stringify(routes));assert.equal(route.anchor,bars[index-6].time);assert.equal(route.structure,bars[index-6][edge]);
 const localEdge=side===1?Math.min(...bars.slice(index-5,index+1).map(b=>b.low)):Math.max(...bars.slice(index-5,index+1).map(b=>b.high));
 assert.ok(side*(localEdge-route.structure)>0,'the six-bar window must not tighten the stop inside the completed pivot');
 const tooWide=structuredClone(bars);tooWide[index-6][edge]-=side*.01;
 assert.deepEqual(forexPositionSetups('5m',tooWide,values,index),[],'an oversized actual invalidation is rejected rather than moved inside the pivot');
});

 test('wide HTF range must be tested twice and target remains inside its wall',()=>{
 const x=fixture('GBPUSD'),{bars,values,index}=x,pip=.0001,base=1.1;
 const h=x.all['1h'];
 for(let j=0;j<h.bars.length;j++){const c=base+(25+27*Math.sin(j*2*Math.PI/10))*pip,o=base+(25+27*Math.sin((j-1)*2*Math.PI/10))*pip;Object.assign(h.bars[j],{open:o,close:c,high:Math.max(o,c)+pip,low:Math.min(o,c)-pip});h.features[j]={atr:10*pip,trend:0,efficiency:.2,fast:base};}
 const levels=[1,0,1,2,5];for(let j=0;j<5;j++){const k=index-4+j,c=base+levels[j]*pip,o=j?base+levels[j-1]*pip:c-pip;Object.assign(bars[k],{open:o,close:c,high:Math.max(o,c)+pip*.3,low:Math.min(o,c)-pip});}
 const routes=forexHorizonRangeSetups('GBPUSD','5m',bars,values,index,x.all);const route=routes.find(r=>r.method===FX_HORIZON_RANGE&&r.direction===1);assert.ok(route,JSON.stringify(routes));
 const r=forexTargetPlan({...x,entry:route.entry,baseTarget:route.entry+.001,horizonRange:route,riskWithCosts:.0008});assert.ok(r.extended&&r.netPips>=30,JSON.stringify(r));assert.ok(r.target<route.rangeRoof);
 assert.deepEqual(forexHorizonRangeSetups('GBPUSD','5m',bars,values,index,{'1h':{...h,available:false}}),[]);
 h.features.at(-1).structureSide=-1;
 assert.deepEqual(forexHorizonRangeSetups('GBPUSD','5m',bars,values,index,x.all),[],'a range does not override a fresh opposing structural break');
 const contradicted=forexTargetPlan({...x,entry:route.entry,baseTarget:route.entry+.001,horizonRange:route,riskWithCosts:.0008});assert.ok(contradicted.netPips<30);
 });
