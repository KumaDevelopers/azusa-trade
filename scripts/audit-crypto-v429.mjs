// Compare old and new routes using identical data, source availability and costs.
// Replays are descriptive/in-sample; no strategy is marked verified.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {markets,byId} from '../lib/instruments.mjs';
import {initialGoldenCosts} from '../lib/golden-display.mjs';
import {evaluateGoldenSignals,summarizeGoldenSignals,GOLDEN_FRAMES,GOLDEN_VERSION} from '../lib/golden-engine.mjs';
const dir=fileURLToPath(new URL('../public/snapshots/',import.meta.url));
const inputs=[];
for(const m of markets.filter(x=>x.category==='Crypto')){
 const rows=fs.readdirSync(dir).filter(x=>x.startsWith(m.id+'-')).map(x=>[x.slice(m.id.length+1,-5),JSON.parse(fs.readFileSync(path.join(dir,x)))]);
 if(!rows.length)continue;
 const frames=Object.fromEntries(rows.map(([tf,x])=>[tf,x.bars]));
 inputs.push({market:m.id,name:m.id+' snapshot',frames,asOf:Math.max(...rows.map(([,x])=>x.updated>1e11?x.updated/1000:x.updated)),costs:initialGoldenCosts(byId[m.id],frames['5m'].filter(b=>b.closed).at(-1).close)});
}
for(const p of process.argv.slice(2).filter(x=>!x.startsWith('--'))){
 const raw=JSON.parse(fs.readFileSync(p,'utf8'));
 if(!raw.market||!raw.frames||!Number.isFinite(raw.asOf))throw new Error('Invalid diagnostic: '+p);
 inputs.push({...raw,name:`${raw.market} diagnostic ${Math.floor(raw.asOf)}`});
}
function stats(report){
 return {metrics:report.metrics,coverage:report.coverage,diagnostics:report.diagnostics,methods:Object.fromEntries(report.methods.map(m=>[m,summarizeGoldenSignals(report.signals.filter(s=>s.method===m),'technical-replay')])),byFrame:Object.fromEntries(GOLDEN_FRAMES.map(tf=>[tf,summarizeGoldenSignals(report.signals.filter(s=>s.timeframe===tf),'technical-replay')])),rejections:report.rejections};
}
const comparisons=[];
for(const item of inputs){
 const options={forexTargetProfile:item.forexTargetProfile};
 const old=evaluateGoldenSignals({...item,mode:'technical-replay',previousSignals:[],options:{...options,cryptoStrategy:'legacy-v428'}});
 const revised=evaluateGoldenSignals({...item,mode:'technical-replay',previousSignals:[],options});
 const normalize=s=>({...s,version:undefined});
 const unchanged=old.profile==='crypto'?null:JSON.stringify(old.signals.map(normalize))===JSON.stringify(revised.signals.map(normalize));
 const result={name:item.name,market:item.market,asOf:item.asOf,source:item.source||'bundled snapshot',costs:item.costs,forexTargetProfile:item.forexTargetProfile||null,unchangedNonCrypto:unchanged,old:stats(old),revised:stats(revised),targetVerified:false};
 comparisons.push(result);
}
const available=new Set(inputs.map(x=>x.market));
const missing=markets.filter(x=>x.category==='Crypto'&&!available.has(x.id)).map(x=>x.id);
const result={version:GOLDEN_VERSION,mode:'technical-replay',targetVerified:false,notes:['All comparisons use the same candles and configured fees for both routes. No historical fundamental testing or broker fills.','Overlapping BTC diagnostics are not independent; do not pool them. Snapshot missing M30/W1 cannot be treated as evidence of that timeframe.','Multiple exploratory variants were tested on these histories; these are not untouched validation data. 400 candle runtime cap remains.'],missingCryptoPairs:missing,comparisons};
console.table(comparisons.map(x=>({sample:x.name,oldTP:x.old.metrics.wins,oldSL:x.old.metrics.losses,oldWR:x.old.metrics.winRate,TP:x.revised.metrics.wins,SL:x.revised.metrics.losses,WR:x.revised.metrics.winRate,netR:x.revised.metrics.netR,closed:x.revised.metrics.closed,cancel:x.revised.metrics.cancelled,expired:x.revised.metrics.expired,unresolved:x.revised.metrics.unresolved,unchanged:x.unchangedNonCrypto})));
const out=path.resolve('golden-v429-local-audit.json');fs.writeFileSync(out,JSON.stringify(result,null,2));console.log('Missing crypto data:',missing.join(', ')||'none');console.log('Audit:',out);
if(process.argv.includes('--enforce')){
 const fails=comparisons.filter(x=>byId[x.market]?.category==='Crypto'&&(x.revised.metrics.closed<100||x.revised.metrics.winRate<70||x.revised.metrics.netR<=0));
 if(missing.length||fails.length){console.error('Release gate FAILED: insufficient sample/WR/netR:',fails.map(x=>x.name).join(', '));process.exitCode=2;}
 else{console.log('Numerical gate only; still requires independent holdout and forward validation.');}
}
