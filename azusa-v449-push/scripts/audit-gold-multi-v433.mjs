// Offline comparison with identical diagnostic input; no broker access or order submission.
import {readFileSync,writeFileSync} from 'node:fs';
import {evaluateGoldenSignals,GOLDEN_VERSION,GOLDEN_FRAMES,summarizeGoldenSignals} from '../lib/golden-engine.mjs';
const file=process.argv[2];if(!file){console.error('Usage: node scripts/audit-gold-multi-v433.mjs Golden-Diagnostic-XAUUSD.json [report.json]');process.exit(1);}
const raw=JSON.parse(readFileSync(file,'utf8'));if(raw.market!=='XAUUSD'||!raw.frames||!Number.isFinite(raw.asOf))throw Error('XAUUSD diagnostic required');
const compare=enabled=>{const r=evaluateGoldenSignals({market:raw.market,frames:raw.frames,costs:raw.costs,asOf:raw.asOf,frameAvailability:raw.frameAvailability,mode:'technical-replay',options:{goldStrategy:"legacy-v434",goldMultiStrategy:enabled}});return{metrics:r.metrics,frames:Object.fromEntries(GOLDEN_FRAMES.map(tf=>[tf,summarizeGoldenSignals(r.signals.filter(s=>s.timeframe===tf),'technical-replay')])),methods:Object.fromEntries(['5m','15m'].map(tf=>[tf,r.diagnostics[tf].methods]))};};
const report={version:GOLDEN_VERSION,market:raw.market,asOf:raw.asOf,source:file.split(/[\\/]/).at(-1),mode:'technical-replay',note:'Same captured data, costs and fill policy; not independent validation or live results. Baseline disables only v4.33 multi-strategy routes.',baseline:compare(false),multi:compare(true)};
console.table(['baseline','multi'].flatMap(k=>['5m','15m'].map(tf=>({variant:k,frame:tf,signals:report[k].frames[tf].totalSignals,TP:report[k].frames[tf].wins,SL:report[k].frames[tf].losses,CANCEL:report[k].frames[tf].cancelled,EXP:report[k].frames[tf].expired,WR:report[k].frames[tf].winRate}))));
if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify(report,null,2));
