import test from 'node:test';
import assert from 'node:assert/strict';
import { makeMarketProvider } from '../lib/pine-advanced.mjs';
import { readFileSync } from 'node:fs';
const now = Date.UTC(2026,11,7,12)/1000;
const data = Array.from({length: 180}, (_, i) => ({time: now-(180-i)*14400,end: now-(179-i)*14400,open: 3000+i,high: 3002+i,low:2999+i,close:3001+i,closed:true}));
test('Golden HTF obtains real pre-chart warmup even when Pine requests a shorter window, capped at 180', async () => {
  const provider = makeMarketProvider({market:'XAUUSD',frame:'1h',bars:[],limitPerSeries:180,useArchive:false,confirmedOnly:true,asOf:now,fetchImpl: async url=>{
    assert.match(url,/frame=4h/); assert.match(url,/limit=180/);
    return {ok:true,json:async()=>({bars:data,stale:false})};
  }});
  const rows=await provider.getMarketData('XAUUSD','240',42,(now-42*14400)*1000,now*1000);
  assert.equal(rows.length,180); assert.ok(rows[0].openTime < (now-42*14400)*1000); assert.ok(rows.every(r=>r.closeTime<=now*1000));
});
test('SIM is explicit by default, manual mode remains fail-closed and visuals only occur on valid plan publication',()=>{
 const s=readFileSync(new URL('../indicators/GoldGuard.pine',import.meta.url),'utf8');
 assert.match(s,/mode = input.string\("Uji teknikal saja"/);
 assert.match(s,/fundamentalReady = technicalOnly or macroFresh/);
 assert.match(s,/if state == 0 and not resolved and validPlan and newStructure[\s\S]*?planLabel := label.new/);
 assert.match(s,/if resolved and not na\(planLabel\)/);
 assert.doesNotMatch(s,/timeframe.in_seconds\(htf\)/);
});
