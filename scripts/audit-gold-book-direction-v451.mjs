import {readFileSync} from 'node:fs';
import {goldBookDominance} from '../lib/golden-book-direction.mjs';
// Re-evaluate only the raw direction detector, using closed candles as of
// each minute. This is not a replay of LIVE fills or conflict exits.
const [path,from,to]=process.argv.slice(2);
if(!path||!from||!to)throw new Error('Usage: node scripts/audit-gold-book-direction-v451.mjs diagnostic.json 2026-12-11T22:58:00+07:00 2026-12-11T23:16:00+07:00');
const report=JSON.parse(readFileSync(path,'utf8'));
if(report.market!=='XAUUSD')throw new Error('XAUUSD diagnostic required');
const start=Date.parse(from)/1000,end=Date.parse(to)/1000;
if(!Number.isFinite(start)||!Number.isFinite(end)||end<start||end>report.asOf||end-start>86400)throw new Error('Invalid audit interval');
const output=[];
for(let at=start;at<=end;at+=60){
  const feeds=Object.fromEntries(['1m','5m'].map(tf=>[tf,{checkedAt:at,bars:(report.frames[tf]??[]).filter(b=>b.closed===true&&b.end<=at)}]));
  const raw=goldBookDominance(feeds,'5m',at);
  output.push({wib:new Date((at+25200)*1000).toISOString().replace('Z','+07:00'),raw:raw?.side??null,confirmation:raw?.timeframe??null,conflictPreference:raw?(raw.side==='buy'?'sell':'buy'):null});
}
console.log(JSON.stringify({engine:report.engineVersion,liveLedgerCount:report.signals?.length??null,scope:'closed candle direction audit; historical feed arrival times and LIVE fills not reconstructed',output},null,2));
