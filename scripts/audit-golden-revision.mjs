// Offline, reproducible diagnostic audit. Reads only selected JSON snapshots;
// never fetches quotes, submits orders, tunes rules or changes an input file.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import * as current from '../lib/golden-engine.mjs';

const args=process.argv.slice(2),files=[];
let baselinePath=null,output=resolve(`Audit-Golden-v${current.GOLDEN_VERSION}.json`);
for(let i=0;i<args.length;i++){
  if(args[i]==='--baseline')baselinePath=args[++i];
  else if(args[i]==='--output')output=resolve(args[++i]);
  else files.push(resolve(args[i]));
}
if(!files.length){
  console.error('Usage: node scripts/audit-golden-revision.mjs [--baseline PROJECT_DIR] [--output AUDIT.json] DIAGNOSTIC.json ...');
  process.exit(1);
}
if(files.includes(output))throw new Error('Output must not overwrite a diagnostic input.');
const baseline=baselinePath?await import(pathToFileURL(resolve(baselinePath,'lib/golden-engine.mjs'))):null;
const fixedFields=['id','version','entry','entryLow','entryHigh','sl','tp','costs','createdAt','issuedAt','validFrom'];
const failures=[];
function periods(engine,report,asOf){
  const byIssued=(days)=>engine.summarizeGoldenSignals(report.signals.filter(s=>s.createdAt>=asOf-days*86400),'technical-replay');
  return {all:report.metrics,issuedLast7Days:byIssued(7),issuedLast24Hours:byIssued(1),
    perTimeframe7Days:Object.fromEntries(current.GOLDEN_FRAMES.map(tf=>[tf,engine.summarizeGoldenSignals(report.signals.filter(s=>s.createdAt>=asOf-7*86400&&s.timeframe===tf),'technical-replay')]))};
}
function evaluate(engine,raw){
  const input={market:raw.market,frames:raw.frames,asOf:raw.asOf,costs:raw.costs,frameAvailability:raw.frameAvailability};
  const sim=engine.evaluateGoldenSignals({...input,mode:'technical-replay'});
  const live=engine.evaluateGoldenSignals({...input,mode:'live',fundamental:raw.fundamental});
  const retained=engine.evaluateGoldenSignals({...input,mode:'live',fundamental:raw.fundamental,previousSignals:raw.signals||[]});
  return {version:engine.GOLDEN_VERSION,summary:periods(engine,sim,raw.asOf),sim,
    capturedLiveDecision:{mode:live.mode,asOf:live.evaluatedAt,metrics:live.metrics,signals:live.signals,rejections:live.rejections},
    retainedLiveLedger:{metrics:retained.metrics,signals:retained.signals}};
}
function verify(raw,result){
  const checks={caps:true,fixedLedger:true,terminalOutcomes:true,forexPipFloors:true,causalPublication:true};
  const limit=current.candleLimit(raw.market);
  for(const coverage of Object.values(result.sim.coverage))if(coverage.bars>limit||coverage.cap!==limit)checks.caps=false;
  for(const old of raw.signals||[]){
    const retained=result.retainedLiveLedger.signals.find(s=>s.id===old.id);
    if(!retained||fixedFields.some(k=>!isDeepStrictEqual(old[k],retained[k])))checks.fixedLedger=false;
    if(['tp','sl','cancelled','expired','unresolved'].includes(old.status)&&(!retained||['status','resolvedAt','exit','r'].some(k=>!isDeepStrictEqual(old[k],retained[k]))))checks.terminalOutcomes=false;
  }
  for(const signal of [...result.sim.signals,...result.capturedLiveDecision.signals]){
    if(signal.createdAt<signal.sourceClosedAt||signal.validFrom<signal.createdAt||signal.filledAt!=null&&signal.filledAt<signal.validFrom)checks.causalPublication=false;
    if(result.sim.profile==='forex'){
      const pip=/JPY$/.test(raw.market) ? .01 : .0001;
      const direction=signal.side==='buy'?1:-1,net=(direction*(signal.tp-signal.entry)-signal.costs.spread-signal.costs.commission)/pip;
      const floor=result.sim.config.forexMinNetPips[signal.timeframe];
      if(net+1e-5<floor)checks.forexPipFloors=false;
    }
  }
  return checks;
}
const comparisons=[];
for(const file of files){
  const bytes=readFileSync(file),raw=JSON.parse(bytes.toString('utf8'));
  if(!raw.market||!Number.isFinite(raw.asOf)||!raw.frames)throw new Error(`Invalid diagnostic: ${file}`);
  const after=evaluate(current,raw),before=baseline?evaluate(baseline,raw):null;
  const checks=verify(raw,after);
  for(const [name,ok] of Object.entries(checks))if(!ok)failures.push({file,check:name});
  const beforeSignals=before?.sim.signals||[],afterSignals=after.sim.signals;
  const added=afterSignals.filter(s=>!beforeSignals.some(old=>old.id===s.id));
  const removed=beforeSignals.filter(s=>!afterSignals.some(next=>next.id===s.id));
  comparisons.push({source:{name:file.split(/[\\/]/).at(-1),sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length,asOf:raw.asOf},input:raw,
    originalLedgerMetrics:current.summarizeGoldenSignals(raw.signals||[],'live'),before,after,checks,
    decisionChanges:before?{added,removed}:null});
  const r=after.summary.issuedLast7Days;
  console.log(`${raw.market} ${raw.asOf}: ${r.totalSignals} plans / ${r.wins} TP / ${r.losses} SL / ${r.closed} closed / WR ${r.winRate??'n/a'}%`);
}
const report={schemaVersion:1,version:current.GOLDEN_VERSION,baselineVersion:baseline?.GOLDEN_VERSION??null,
  notes:[
    'Comparison uses exactly the same input bytes, costs and captured timestamp for both engines.',
    'Rules were revised after inspecting these diagnostics. Results are in-sample, not independent out-of-sample validation.',
    'Snapshots overlap; do not pool their trades or count timeframes as independent observations.',
    'Technical replay has no historical fundamental archive. Current fundamental snapshots are never applied retrospectively.',
    'Recent windows are grouped by signal creation time; open, expired, cancelled and unresolved plans are not wins.',
    'LIVE decision replay with an empty ledger is separate from the supplied immutable issuance ledger.',
    'Zero losses with zero closed trades is not a win rate. The requested 70–80% remains an unverified target.',
    'Net R is per signal; simultaneous correlated positions do not constitute an account equity simulation.'
  ],checksPassed:failures.length===0,failures,comparisons};
mkdirSync(dirname(output),{recursive:true});writeFileSync(output,JSON.stringify(report,null,2));
console.log(`Saved: ${output}`);
if(failures.length)process.exitCode=1;
