// Local comparison of BTC strategy policies using identical data and costs.
// This is in-sample technical replay, not a verified forward trading result.
import fs from 'node:fs';
import {evaluateGoldenSignals,GOLDEN_VERSION,GOLDEN_FRAMES} from '../lib/golden-engine.mjs';
const path=process.argv[2];
if(!path){console.error('Usage: node scripts/audit-btc-v462.mjs <BTC diagnostic.json> [output.json]');process.exit(1);}
const raw=JSON.parse(fs.readFileSync(path,'utf8'));
if(raw.market!=='BTCUSDT'||!raw.frames||!Number.isFinite(raw.asOf))throw new Error('Expected BTCUSDT diagnostic');
const asOf=raw.replay?.asOf??raw.asOf;
const options={forexTargetProfile:raw.forexTargetProfile,newsSchedule:raw.newsSchedule,wibSessionPolicy:true,limitEntryOffsetPolicy:true,nonGoldProtection:true};
const input={market:raw.market,frames:raw.frames,asOf,costs:raw.costs,mode:'technical-replay',frameAvailability:Object.fromEntries(Object.entries(raw.frames).map(([tf,b])=>[tf,{available:Array.isArray(b)&&b.length>0}]))};
const report=enabled=>{
 const r=evaluateGoldenSignals({...input,options:{...options,btcFlexibleRoutes:enabled}});
 return {metrics:r.metrics,diagnostics:r.diagnostics,coverage:r.coverage,rejections:r.rejections,byFrame:Object.fromEntries(GOLDEN_FRAMES.map(tf=>[tf,{issued:r.diagnostics[tf].published,closed:r.signals.filter(s=>s.timeframe===tf&&Number.isFinite(s.r)).length}])),daily:Object.fromEntries(Object.entries(r.daily.days).map(([k,v])=>[k,v.outcomes]))};
};
const result={version:GOLDEN_VERSION,asOf,source:raw.source,market:raw.market,notes:['Same candles, assumed costs and WIB schedule. The old comparison disables BTC flex and its breakout entry guard only.','Several exploratory strategy variants were inspected on this diagnostic. No independent holdout or historical fundamental validation.','400 source candles each timeframe; higher-frame history spans different dates. Unresolved, pending, cancelled and active results are not wins or losses.'],targetVerified:false,baseline:report(false),revised:report(true)};
console.table(GOLDEN_FRAMES.map(tf=>({tf,old:result.baseline.byFrame[tf].issued,revised:result.revised.byFrame[tf].issued})));
console.table([result.baseline.metrics,result.revised.metrics].map(m=>({total:m.totalSignals,closed:m.closed,wins:m.wins,losses:m.losses,WR:m.winRate,netR:m.netR,unresolved:m.unresolved})));
fs.writeFileSync(process.argv[3]||'btc-v462-audit.json',JSON.stringify(result,null,2));
