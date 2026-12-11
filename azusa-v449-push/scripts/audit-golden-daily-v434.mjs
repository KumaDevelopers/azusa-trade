// Evaluate by WIB calendar date, on exactly the supplied candles and costs.
// The captured LIVE ledger is reported as observed, not regenerated from history.
import {readFileSync,writeFileSync} from 'node:fs';
import {evaluateGoldenSignals,GOLDEN_FRAMES,GOLDEN_VERSION,summarizeGoldenSignals} from '../lib/golden-engine.mjs';
import {goldenDailyReport} from '../lib/golden-daily.mjs';
const file=process.argv[2];if(!file){console.error('Usage: node scripts/audit-golden-daily-v434.mjs Golden-Diagnostic-PAIR.json [audit.json]');process.exit(1);}
const raw=JSON.parse(readFileSync(file,'utf8'));
if(!raw.market||!raw.frames||!Number.isFinite(raw.asOf))throw Error('Diagnostic requires market, frames and asOf');
const replay=flag=>evaluateGoldenSignals({market:raw.market,frames:raw.frames,costs:raw.costs,asOf:raw.asOf,frameAvailability:raw.frameAvailability,mode:'technical-replay',options:{goldStrategy:"legacy-v434",forexTargetProfile:raw.forexTargetProfile,goldOpportunityRanking:flag}});
const base=replay(false),candidate=raw.market==='XAUUSD'?replay(true):null;
const observed=goldenDailyReport(raw.signals??[],raw.asOf,summarizeGoldenSignals,'live',GOLDEN_FRAMES,raw.coverage??{});
const capture=raw.replay?goldenDailyReport(raw.replay.signals??[],raw.replay.asOf??raw.asOf,summarizeGoldenSignals,'technical-replay',GOLDEN_FRAMES,raw.replay.coverage??raw.coverage??{}):null;
const report={version:GOLDEN_VERSION,market:raw.market,inputVersion:raw.engineVersion,asOf:raw.asOf,timezone:'Asia/Jakarta',source:file.split(/[\\/]/).at(-1),notes:['Actual LIVE from diagnostic; old records as captured, not rerun or merged with SIM.','SIM does not include historical fundamental observations. Candle caps unchanged.','Ranking experiment is not active by default and failed 10 legacy selection tests when enabled globally. No independent evidence of a daily 70% result.','Results grouped by actual resolution date; issue-cohort is provided separately. Day without completed positions has null WR.'],capturedLive:observed,capturedSim:capture,defaultSim:base.daily,experimentalRankingSim:candidate?.daily??null};
const dates=[base.daily.today,base.daily.yesterday];
const table=[];
for(const [mode,d] of [['LIVE captured',observed],['SIM captured',capture],['SIM default',base.daily],['SIM experiment',candidate?.daily]])if(d)for(const date of dates)for(const frame of ['all','5m','15m','30m','1h']){const g=frame==='all'?d.days[date]:d.days[date]?.frames[frame];if(!g)continue;const m=g.outcomes;table.push({mode,date,frame,issued:g.issued.totalSignals,fills:g.fills,TP:m.wins,SL:m.losses,WR:m.winRate,netR:m.netR,cancel:m.cancelled,exp:m.expired,unknown:m.unresolved});}
console.table(table);
if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify(report,null,2));
