import { readFileSync } from "node:fs";
import { correctLegacyXauOutcome } from "../lib/golden-xau-execution.mjs";
import { xauQualityIssue, XAU_M5_MIN_NET_RR } from "../lib/golden-xau-quality.mjs";

const file = process.argv[2];
if (!file) { console.error('Usage: node scripts/audit-xau-v427.mjs "Golden-Diagnostic-XAUUSD.json"'); process.exit(2); }
const input=JSON.parse(readFileSync(file,"utf8"));
if(input.market!=="XAUUSD" || !Array.isArray(input.frames?.["5m"]) || !Array.isArray(input.signals)) throw new Error("Diagnostic XAUUSD with candles and LIVE ledger required");
const closed=input.frames["5m"].filter(b=>b.closed && b.end<=input.asOf).slice(-180);
const byTime=new Map(closed.map(b=>[b.time,b]));
const repaired=input.signals.map(s=>correctLegacyXauOutcome(s,byTime));
const counts = records => ({total:records.length,tp:records.filter(s=>s.status==="tp").length,sl:records.filter(s=>s.status==="sl").length,
  pending:records.filter(s=>s.status==="pending").length,active:records.filter(s=>s.status==="active").length,cancelled:records.filter(s=>s.status==="cancelled").length,
  expired:records.filter(s=>s.status==="expired").length,unresolved:records.filter(s=>s.status==="unresolved").length});
const checks=(input.replay?.signals??[]).filter(s=>s.timeframe==="5m"&&s.method==="gold-m5-sweep").map(s=>{
  const index=closed.findIndex(b=>b.end===s.sourceClosedAt);
  return {entry:s.entry,side:s.side,originalStatus:s.status,oldRR:s.netRR,
    pressureIssue:xauQualityIssue({frame:"5m",bars:closed,index,side:s.side==="buy"?1:-1,atr:s.atr,method:s.method,rangeRoute:true,htf:s.htf}),
    oldPlanBelowNewRR:s.netRR<XAU_M5_MIN_NET_RR};
});
console.log(JSON.stringify({scope:"Existing LIVE ledger correction and old M5 candidate checks, not a fresh replay",oldLive:counts(input.signals),correctedLive:counts(repaired),corrections:repaired.filter((s,i)=>s!==input.signals[i]).map(s=>({id:s.id,status:s.status,correction:s.outcomeCorrection})),oldSweepChecks:checks},null,2));
// With the full project this also regenerates all setups from the same snapshot.
let engine;
try { engine=await import("../lib/golden-engine.mjs"); }
catch(error){console.error("Full replay unavailable: "+error.message);process.exitCode=1;}
if(engine){
  const replay=engine.evaluateGoldenSignals({market:input.market,frames:input.frames,asOf:input.asOf,costs:input.costs,mode:"technical-replay",
    options:{forexTargetProfile:input.forexTargetProfile},frameAvailability:input.frameAvailability});
  const byFrame=Object.fromEntries(engine.GOLDEN_FRAMES.map(tf=>[tf,engine.summarizeGoldenSignals(replay.signals.filter(s=>s.timeframe===tf),"technical-replay")]));
  console.log(JSON.stringify({scope:"Fresh technical replay, no historical fundamentals; not forward validation",version:replay.version,oldReplay:input.replay?.metrics,newReplay:replay.metrics,byFrame},null,2));
}
