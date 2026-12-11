import test from "node:test";
import assert from "node:assert/strict";
import { advanceSignal } from "../lib/golden-signal-execution.mjs";
import { correctLegacyXauOutcome, xauBeforeValidity, xauPendingOpenInvalidation } from "../lib/golden-xau-execution.mjs";
import { xauQualityIssue, XAU_M5_MIN_NET_RR, XAU_M5_SWEEP_REWARD_R } from "../lib/golden-xau-quality.mjs";

// Only engine dependency adapter. Tests run the production execution module,
// not a copy of its implementation, without the omitted instrument registry.
const dependencies = { frameSeconds: { "5m":300, "1h":3600 },
  validBar: b => [b.open,b.high,b.low,b.close].every(Number.isFinite) && b.high >= Math.max(b.open,b.close,b.low) && b.low <= Math.min(b.open,b.close),
  ledgerVersions: new Set(["3.0.0","4.25.0","4.26.0","4.27.0"]) };
const advance = (s,b) => advanceSignal(s,b,dependencies);
const V = 1796802000;
const pending = (changes={}) => ({id:"gm3:XAUUSD:5m:1796801700:sell:gold-m5-sweep",version:"4.25.0",market:"XAUUSD",mode:"live",timeframe:"5m",executionTimeframe:"5m",side:"sell",status:"pending",createdAt:1796801751.233,validFrom:V,expiresAt:V+1500,lastEvaluatedAt:1796801751.233,entry:3760.66,sl:3764.26,tp:3755.75,tick:.01,riskWithCosts:4.1,costs:{spread:.3,commission:.1,slippage:.1},filledAt:null,exit:null,r:null,...changes});
// Exact two candles from supplied diagnostic 1796803679.
const before = {time:1796801700,end:V,open:3757.911,high:3765.45,low:3757.323,close:3764.912,closed:true};
const first = {time:V,end:V+300,open:3764.971,high:3768.144,low:3764.556,close:3766.864,closed:true};
const bar = (time,open,high,low,close,extra={})=>({time,end:time+300,open,high,low,close,closed:true,...extra});

test("reported 3760.66 signal: pre-validity close cancels; no fill, R, or exit",()=>{
  const result=advance(pending(),before);
  assert.equal(result.status,"cancelled"); assert.equal(result.resolvedAt,V);
  assert.equal(result.filledAt,null);assert.equal(result.r,null);assert.equal(result.exit,null);
  assert.deepEqual(advance(result,first),result);
});
test("first eligible open beyond stop cannot be counted as a virtual SL (BUY and SELL)",()=>{
  const a=advance(pending(),first);assert.equal(a.status,"cancelled");assert.equal(a.r,null);
  const buy=pending({side:"buy",entry:100,sl:98,tp:104});
  const b=advance(buy,bar(V,97,99,96,98));assert.equal(b.status,"cancelled");assert.equal(b.filledAt,null);
});
test("fresh forming close invalidates only after issue and before activation; pre-issue wick ignored",()=>{
  const s=pending(), forming={...before,closed:false};
  assert.equal(xauBeforeValidity(s,forming,s.createdAt-1),null);
  assert.equal(xauBeforeValidity(s,{...forming,close:3758},s.createdAt+10),null);
  assert.equal(xauBeforeValidity(s,forming,s.createdAt+10).status,"cancelled");
  assert.equal(xauBeforeValidity(s,forming,V+1),null);
  assert.equal(xauPendingOpenInvalidation(s,{...first,closed:false},V+5).status,"cancelled");
});
test("later opening gap with pending and unknown fill is unresolved, never SL or a free win",()=>{
  const s=pending({lastEvaluatedAt:V+300});
  const r=advance(s,bar(V+300,3765,3767,3764,3766));
  assert.equal(r.status,"unresolved");assert.equal(r.r,null);assert.equal(r.filledAt,null);
});
test("continuous fill then stop remains a loss, active gap losses remain losses",()=>{
  const s=pending();const b=advance(s,bar(V,3759,3761,3758,3760));
  assert.equal(b.status,"active");assert.equal(b.filledAt,V);
  const loss=advance(b,bar(V+300,3765,3767,3764,3766));
  assert.equal(loss.status,"sl");assert.ok(loss.r < -1);
  const sameBar=advance(s,bar(V,3759,3765,3758,3764.5));
  assert.equal(sameBar.status,"sl");assert.equal(sameBar.filledAt,V);assert.ok(sameBar.r<0);
});
test("same-candle volatility and possible fill are unknown; shock before entry cancels",()=>{
  const s=pending();
  const r=advance(s,bar(V,3759,3766,3756,3764,{pendingVolatilityReference:{atr:2,previousClose:3759}}));
  assert.equal(r.status,"unresolved");assert.equal(r.r,null);
  const noFill=advance(s,bar(V,3758,3759,3750,3755,{pendingVolatilityReference:{atr:2,previousClose:3758}}));
  assert.equal(noFill.status,"cancelled");assert.equal(noFill.r,null);
});
test("old 3760.66 ledger repair needs both observed candles; records original outcome",()=>{
  const old=pending({status:"sl",lastEvaluatedAt:V+300,filledAt:V,fillObservedAt:V+300,fillPrice:3760.66,resolvedAt:V+300,exit:3765.071,r:-1.17341463,resolution:"SL tetap tersentuh; gap/slippage dihitung."});
  const original=structuredClone(old), data=new Map([[before.time,before],[first.time,first]]);
  const fixed=correctLegacyXauOutcome(old,data);
  assert.equal(fixed.status,"cancelled");assert.equal(fixed.r,null);assert.equal(fixed.outcomeCorrection.priorR,old.r);
  assert.equal(fixed.outcomeCorrection.evidence.firstEligibleOpen,3764.971);
  assert.deepEqual([fixed.entry,fixed.sl,fixed.tp,fixed.id],[old.entry,old.sl,old.tp,old.id]);
  assert.deepEqual(old,original);assert.deepEqual(correctLegacyXauOutcome(fixed,data),fixed);
  assert.deepEqual(correctLegacyXauOutcome(old,new Map([[first.time,first]])),old);
  assert.deepEqual(correctLegacyXauOutcome({...old,filledAt:V-300},data),{...old,filledAt:V-300});
});
test("no false correction across missing data, expiry, legacy v3, or other markets",()=>{
  const s=pending();
  assert.equal(advance(s,bar(V+300,3765,3767,3764,3766)).status,"unresolved");
  assert.equal(advance(pending({expiresAt:V}),first).status,"expired");
  for(const changes of [{market:"BTCUSDT"},{market:"EURUSD"},{version:"3.0.0"}]){
    assert.equal(advance(pending(changes),first).status,"sl");
  }
});
const sample=(start, rows)=>rows.map(([open,high,low,close],i)=>bar(start+i*300,open,high,low,close));
test("M5 rejects weak reclaim into a strong opposite impulse, using only closed past bars",()=>{
  const rows=sample(1796794500,[[3769.437,3773.995,3769.28,3770.376],[3770.115,3770.48,3761.065,3764.488],[3764.265,3764.337,3756.173,3756.879],[3756.768,3758.231,3755.141,3758.034]]);
  const ctx={frame:"5m",bars:rows,index:3,side:1,atr:5.28604811,method:"gold-m5-sweep",rangeRoute:true};
  assert.match(xauQualityIssue(ctx),/reclaim terlalu lemah/);
  assert.equal(xauQualityIssue({...ctx,bars:[...rows,bar(rows.at(-1).end,1,100,1,99)]}),xauQualityIssue(ctx));
  assert.equal(xauQualityIssue({...ctx,side:-1}),null);
});
test("normal M5 reclaim is not rejected by new pressure filter; extreme unsupported setup is",()=>{
  const rows=sample(1796797200,[[3754.832,3760.135,3754.183,3758.004],[3758.013,3760.056,3755.771,3757.891],[3757.83,3758.531,3752.483,3752.562],[3752.686,3755.791,3751.282,3755.195]]);
  const ctx={frame:"5m",bars:rows,index:3,side:1,atr:4.66218867,method:"gold-m5-sweep",rangeRoute:true};
  assert.equal(xauQualityIssue(ctx),null);
  assert.match(xauQualityIssue({...ctx,atr:1}),/candle ekstrem/);
  assert.equal(XAU_M5_MIN_NET_RR,1.3);assert.equal(XAU_M5_SWEEP_REWARD_R,1.65);
});

test("XAU pending uses a faster adverse impulse guard without changing BTC/forex thresholds",()=>{
  const s=pending({tp:3740});
  const shock=bar(V,3750,3759,3750,3758,{pendingVolatilityReference:{atr:4,previousClose:3750}});
  assert.equal(advance(s,shock).status,"cancelled");
  assert.equal(advance({...s,market:"BTCUSDT"},shock).status,"pending");
  assert.equal(advance({...s,market:"EURUSD"},shock).status,"pending");
});
