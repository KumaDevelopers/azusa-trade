import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evaluateGoldenSignals,GOLDEN_VERSION} from '../lib/golden-engine.mjs';
import {GOLD_SNR_FLIP,goldSNRHTF,goldSNRStillHeld} from '../lib/golden-xau-snr.mjs';
// Sanitized supplied OHLC/costs; no account data, no news history or invented M1.
const raw=JSON.parse(readFileSync(new URL('./fixtures/xau-snr-dec09.json',import.meta.url)));
const at=1796798405;
const expectedId='gm3-sim:XAUUSD:5m:1796798400:buy:gold-snr-flip-v432';
const replay=(input={})=>evaluateGoldenSignals({...raw,mode:'technical-replay',...input});
const pick=r=>r.signals.find(s=>s.id===expectedId);
const levels=s=>[s.entry,s.sl,s.tp];
const clipped=Object.fromEntries(Object.entries(raw.frames).map(([tf,bs])=>[tf,bs.filter(b=>b.closed&&b.end<=at)]));

test('local SNR allows lagging HTF trend, not a recent adverse primary break or missing data',()=>{
 const primary={status:'confirmed',trend:-1,structureSide:0,recentStructureSide:0,efficiency:.28},secondary={status:'confirmed',trend:-1,structureSide:0,efficiency:.40};
 assert.equal(goldSNRHTF([primary,secondary],1),true);
 assert.equal(goldSNRHTF([{...primary,recentStructureSide:-1},secondary],1),false);
 assert.equal(goldSNRHTF([primary,{...secondary,status:'unavailable'}],1),false);
 assert.equal(goldSNRHTF([primary,{...secondary,structureSide:-1,efficiency:.50}],1),false);
 assert.equal(goldSNRHTF([{...primary,trend:1}, {...secondary,trend:1}],-1),true);
});
test('observed SNR near 3751: break before retest, pending before fill, TP after later confirmed penetration',()=>{
 const full=pick(replay()),early=pick(replay({asOf:at,frames:clipped}));
 assert.ok(full&&early);assert.equal(full.method,GOLD_SNR_FLIP);assert.equal(full.version,GOLDEN_VERSION);
 assert.deepEqual(levels(early),[3753.10,3749.83,3759.15]);assert.deepEqual(levels(full),levels(early));
 assert.equal(early.status,'pending');assert.equal(early.filledAt,null);
 assert.ok(early.priceAction.breakClosedAt<early.priceAction.retestClosedAt);
 assert.ok(full.validFrom>=full.createdAt);assert.ok(full.fillEvidence.from>=full.validFrom);
 assert.ok(full.fillEvidence.low<full.entry);assert.ok(full.fillObservedAt<=full.resolvedAt);
 assert.equal(full.status,'tp');assert.ok(full.netRR>=1.15);assert.ok(full.riskWithCosts<=8);assert.ok(full.r>0);
});
test('same SNR detection under translated prices: no hard-coded level',()=>{
 const shift=123,frames=Object.fromEntries(Object.entries(raw.frames).map(([tf,bs])=>[tf,bs.map(b=>({...b,open:b.open+shift,high:b.high+shift,low:b.low+shift,close:b.close+shift}))]));
 const s=pick(replay({asOf:at,frames}));assert.ok(s);assert.equal(s.status,'pending');assert.deepEqual(levels(s),[3876.10,3872.83,3882.15]);
});
test('new live route still requires fresh macro and does not backfill',()=>{
 const fundamental={available:true,fresh:true,allowNewSignals:true,blocked:false,bias:'neutral',knownAt:at-10,validUntil:at+60};
 const input={...raw,asOf:at,frames:clipped,mode:'live',fundamental};
 const report=evaluateGoldenSignals(input),s=report.signals.find(s=>s.method===GOLD_SNR_FLIP);
 assert.ok(s);assert.equal(s.status,'pending');assert.equal(s.createdAt,at);assert.equal(s.fillPrice,undefined);assert.equal(s.filledAt,null);
 assert.ok(!evaluateGoldenSignals({...input,fundamental:{...fundamental,blocked:true,allowNewSignals:false}}).signals.some(s=>s.method===GOLD_SNR_FLIP));
});
test('a later close through the flipped SNR invalidates an unpublished proposal',()=>{
 const s=pick(replay({asOf:at,frames:clipped}));const good=[{end:s.sourceClosedAt+300,close:s.priceAction.level+.2}],bad=[{end:s.sourceClosedAt+300,close:s.priceAction.level-s.atr}];
 assert.equal(goldSNRStillHeld(s,good,0),true);assert.equal(goldSNRStillHeld(s,bad,0),false);
});

test('Gold SIM resumes a checkpoint without changing a completed result when M5 rolls forward',()=>{
 const outcome=pick(replay());
 assert.equal(outcome.status,'tp');
 const checkpoint=outcome.resolvedAt;
 const frames={...raw.frames,'5m':raw.frames['5m'].filter(b=>b.time>=checkpoint)};
 const refreshed=replay({frames,previousSignals:[outcome],options:{replayFrom:checkpoint}});
 assert.deepEqual(pick(refreshed),outcome);
 assert.ok(refreshed.signals.every(s=>s.id===outcome.id||s.createdAt>checkpoint));
 const frozen=replay({frames,asOf:checkpoint,previousSignals:[outcome],options:{replayFrom:checkpoint}});
 assert.deepEqual(frozen.signals,[outcome]);
});
