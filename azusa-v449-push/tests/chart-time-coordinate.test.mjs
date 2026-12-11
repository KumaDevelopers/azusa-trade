import test from 'node:test';
import assert from 'node:assert/strict';
import {chartTimeCoordinate, placeGoldenLabel} from '../lib/chart-time-coordinate.mjs';
const bars = [{time:1000},{time:1300},{time:1600},{time:1900}];
const xs = new Map([[1000,650],[1300,660],[1600,670],[1900,680]]);
const x = time => xs.get(time) ?? null;
test('publication 5 seconds after close uses real pixel coordinates, not x=0 or local logical index',()=>{
  assert.equal(chartTimeCoordinate(bars,1305,x,300,10),660+10*5/300);
  assert.equal(chartTimeCoordinate(bars,1300,x,300,10),660);
  assert.equal(chartTimeCoordinate(bars,1750,x,300,10),675);
});
test('LIVE inside last candle and forward levels project from last real candle, including one-bar chart',()=>{
  assert.equal(chartTimeCoordinate(bars,1905,x,300,10),680+10*5/300);
  assert.equal(chartTimeCoordinate(bars,2200,x,300,10),690);
  assert.equal(chartTimeCoordinate([bars[3]],2200,x,300,10),690);
});
test('panning and zoom use current chart coordinates; old history is not pinned left',()=>{
  assert.equal(chartTimeCoordinate(bars,999,x,300,10),null);
  assert.equal(chartTimeCoordinate(bars,1450,t=>x(t)-800,300,10),-135);
  assert.equal(chartTimeCoordinate(bars,1450,t=>x(t)*2,300,20),1330);
  assert.equal(chartTimeCoordinate(bars,1450,t=>t===1300?null:x(t),300,10),null);
});
test('interpolation also works between MTF chart candles and across a compressed data gap',()=>{
  const b=[{time:1000},{time:4600},{time:11800}]; const p=new Map([[1000,400],[4600,420],[11800,440]]);
  assert.equal(chartTimeCoordinate(b,2800,t=>p.get(t),3600,20),410);
  assert.equal(chartTimeCoordinate(b,8200,t=>p.get(t),3600,20),430);
});
test('visible labels fit within the plot; off-screen anchors are hidden, not clamped',()=>{
  const base={x:4,y:190,width:500,height:300,boxWidth:160,boxHeight:57,down:false};
  const rect=placeGoldenLabel(base);
  assert.ok(rect.left>=4 && rect.left+rect.width<=496 && rect.top+rect.height<=296);
  assert.equal(placeGoldenLabel({...base,x:-1}),null);
  assert.equal(placeGoldenLabel({...base,x:501}),null);
  const other=placeGoldenLabel({...base,occupied:[rect]});
  assert.ok(other.top+other.height<=rect.top || other.top>=rect.top+rect.height || other.left>=rect.left+rect.width || other.left+other.width<=rect.left);
});
