// Reproduce a downloaded diagnostic using the locally installed real engine.
// No requests, no credentials, no trades. LIVE is a decision replay at the
// captured timestamp, not an attempt to publish or execute a current order.
import { readFileSync, writeFileSync } from 'node:fs';
import { evaluateGoldenSignals, GOLDEN_FRAMES, GOLDEN_VERSION, defaultForexTargetProfile } from '../lib/golden-engine.mjs';
const path=process.argv[2];
if(!path){console.error('Usage: node scripts/replay-golden-diagnostic.mjs "Golden-Diagnostic-....json" [balanced|extended|intraday]');process.exit(1);}
const raw=JSON.parse(readFileSync(path,'utf8'));
if(!raw.market || !Number.isFinite(raw.asOf) || !raw.frames || !Object.values(raw.frames).some(Array.isArray)) throw new Error('Invalid diagnostic export');
const requestedProfile=process.argv[3] ?? raw.forexTargetProfile;
const forexTargetProfile=["extended","intraday","balanced"].includes(requestedProfile) ? requestedProfile : defaultForexTargetProfile(raw.market);
const input={market:raw.market,asOf:raw.asOf,frames:raw.frames,costs:raw.costs,frameAvailability:raw.frameAvailability,options:{forexTargetProfile,newsSchedule:raw.newsSchedule,goldAdaptiveDirection:true,wibSessionPolicy:true,goldFlexibleRoutes:true,btcFlexibleRoutes:true,limitEntryOffsetPolicy:true,goldM5ReverseOnActivation:false,goldM15ReverseOnActivation:true,goldM30ReverseOnActivation:true,goldH1ReverseOnActivation:true,nonGoldProtection:true}};
const live=evaluateGoldenSignals({...input,fundamental:raw.fundamental,mode:'live'});
const sim=evaluateGoldenSignals({...input,mode:'technical-replay',frameAvailability:Object.fromEntries(Object.entries(raw.frames).map(([tf,b])=>[tf,{available:Array.isArray(b)&&b.length>0}]))});
const report={version:GOLDEN_VERSION,input:{market:raw.market,asOf:raw.asOf,source:raw.source,forexTargetProfile,frames:raw.frames,costs:raw.costs,frameAvailability:raw.frameAvailability,fundamental:raw.fundamental},
  note:'Reproduksi scan dengan ledger kosong dan snapshot fundamental pada timestamp ekspor; bukan forward test, bukan backtest fundamental. SIM OHLC memakai model fill engine.',original:{diagnostics:raw.diagnostics,rejections:raw.rejections,signals:raw.signals},live,sim};
console.table(GOLDEN_FRAMES.map(tf=>({TF:tf,closed:live.coverage[tf].bars,coverage:live.coverage[tf].status,livePatterns:live.diagnostics[tf].patterns,liveIssued:live.diagnostics[tf].published,simIssued:sim.diagnostics[tf].published,topReject:live.rejections.filter(r=>r.timeframe===tf).sort((a,b)=>b.count-a.count)[0]?.reason||'-'})));
console.table(live.candidates.map(c=>({tf:c.timeframe,method:c.method,side:c.side,score:c.score,RR:c.netRR,entry:c.entry,TP:c.tp,SL:c.sl,reason:c.rejectionReasons.join(' | ')})));
const output=path.replace(/\.json$/i,'')+'-replay-v'+GOLDEN_VERSION+'.json';
writeFileSync(output,JSON.stringify(report,null,2));console.log('Audit saved:',output);
