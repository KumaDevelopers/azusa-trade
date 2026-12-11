// Offline, no network or orders. A chronological decision replay with
// hypothetical neutral macro. Does NOT measure real historical fundamentals.
import { readFileSync, writeFileSync } from 'node:fs';
import { evaluateGoldenSignals, GOLDEN_VERSION } from '../lib/golden-engine.mjs';
const args=process.argv.slice(2);
if(!args.length)throw new Error('Usage: node scripts/audit-golden-m5-walk.mjs <XAUUSD diagnostic JSON> [more XAUUSD JSONs]');
const snapshots=args.map(p=>JSON.parse(readFileSync(p,'utf8'))).sort((a,b)=>a.asOf-b.asOf);
if(snapshots.some(d=>d.market!=='XAUUSD'||!d.frames||!Number.isFinite(d.asOf)))throw new Error('Only XAUUSD diagnostics are supported.');
const merged={},revisions={};
for(const d of snapshots)for(const [tf,bars] of Object.entries(d.frames)){
 merged[tf]??=new Map();for(const b of bars){if(b.closed!==true||b.end>d.asOf)continue;
  const old=merged[tf].get(b.time);if(old&&['end','open','high','low','close','volume'].some(k=>old[k]!==b[k]))revisions[tf]=(revisions[tf]||0)+1;
  merged[tf].set(b.time,b);
 }
}
const frames=Object.fromEntries(Object.entries(merged).map(([k,m])=>[k,[...m.values()].sort((a,b)=>a.time-b.time)]));
const last=snapshots.at(-1),neutral=t=>({available:true,fresh:true,allowNewSignals:true,blocked:false,bias:'neutral',knownAt:t,validUntil:t+60,reason:'Hypothetical neutral macro for technical timing test only'});
let ledger=[],evaluations=0;
for(const b of (frames['5m']||[]).slice(54)){
 const t=b.end+5;if(t>last.asOf)continue;
 const result=evaluateGoldenSignals({market:'XAUUSD',frames,costs:last.costs,asOf:t,macroAt:neutral,mode:'live',previousSignals:ledger});
 if(Object.values(result.coverage).some(c=>c.bars>180))throw new Error('Candle cap violated');
 ledger=result.signals;evaluations++;
}
const signals=ledger.filter(s=>s.timeframe==='5m');const statuses={};for(const s of signals)statuses[s.status]=(statuses[s.status]||0)+1;
const report={version:GOLDEN_VERSION,inputs:args,note:'In-sample chronological technical decision replay, assumed neutral macro, latest duplicate closed candle retained; not real LIVE or a forward test. Every evaluation uses at most 180 candles per timeframe. Each signal keeps fixed levels.',duplicateRevisions:revisions,uniqueM5:frames['5m']?.length||0,firstM5:frames['5m']?.[0]?.time,lastM5:frames['5m']?.at(-1)?.end,evaluations,costs:last.costs,statuses,netR:signals.reduce((a,s)=>a+(s.r||0),0),signals};
const out='Audit-Golden-M5-Walk-v'+GOLDEN_VERSION+'.json';writeFileSync(out,JSON.stringify(report,null,2));console.log(JSON.stringify({...report,signals:undefined},null,2));console.log('Saved:',out);
