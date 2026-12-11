/** WIB calendar-day accounting; no browser timezone or visible-chart filtering.
 * Outcome day: actual observed resolution. Issue cohort: eventual observed result
 * as of this report; a different view, never combined with outcome-day returns. */
const OFFSET=7*3600, DAY=86400;
const TERMINAL=new Set(['tp','sl','cut','expired','cancelled','unresolved']);
export function goldenWibDay(seconds) {
  if(!Number.isFinite(seconds)) return null;
  const d=new Date((seconds+OFFSET)*1000);
  return Number.isFinite(d.getTime())?d.toISOString().slice(0,10):null;
}
export function goldenDailyReport(signals,asOf,summarize,mode='live',frames=[],coverage={}) {
  const today=goldenWibDay(asOf), yesterday=goldenWibDay(asOf-DAY);
  const groups=new Map();
  const dayGroup=day=>{
    if(!day)return null;
    if(!groups.has(day))groups.set(day,{issued:[],resolved:[],filled:[]});
    return groups.get(day);
  };
  dayGroup(today);dayGroup(yesterday);
  const seen=new Set();let excluded=0;
  for(const signal of signals||[]) {
    if(!signal||signal.reverseAtActivation||typeof signal.id!=='string'||seen.has(signal.id)||signal.mode&&signal.mode!==mode)continue;
    if(!Number.isFinite(signal.createdAt)||signal.createdAt>asOf){excluded++;continue;}
    seen.add(signal.id);
    // Don't attribute a future or un-timestamped terminal state to an earlier day.
    const terminal=TERMINAL.has(signal.status), resolved=Number.isFinite(signal.resolvedAt)&&signal.resolvedAt>=signal.createdAt&&signal.resolvedAt<=asOf;
    const filled=Number.isFinite(signal.filledAt)&&signal.filledAt>=signal.createdAt&&signal.filledAt<=asOf;
    const current=(terminal&&!resolved)||signal.status==='active'&&!filled?{...signal,status:filled?'active':'pending',r:null,resolvedAt:null}:signal;
    if(terminal&&!resolved)excluded++;
    dayGroup(goldenWibDay(signal.createdAt))?.issued.push(current);
    if(terminal&&resolved)dayGroup(goldenWibDay(signal.resolvedAt))?.resolved.push(signal);
    if(filled)dayGroup(goldenWibDay(signal.filledAt))?.filled.push(signal);
  }
  const compact=items=>{
    const m=summarize(items,mode);
    return {totalSignals:m.totalSignals,closed:m.closed,wins:m.wins,losses:m.losses,flat:m.flat,takeProfits:m.takeProfits,stopLosses:m.stopLosses,cutLosses:m.cutLosses,earlyExits:m.earlyExits,cutProfits:m.cutProfits,breakEvenExits:m.breakEvenExits,winRate:m.winRate,netR:m.netR,profitFactor:m.profitFactor,profitFactorUnbounded:m.profitFactorUnbounded,pending:m.pending,active:m.active,cancelled:m.cancelled,expired:m.expired,unresolved:m.unresolved,observedAtLeast70:m.closed>0&&m.winRate>=70,targetVerified:false};
  };
  const groupStats=(g,tf)=>{
    const select=items=>tf?items.filter(s=>s.timeframe===tf):items;
    return {outcomes:compact(select(g.resolved)),issued:compact(select(g.issued)),fills:select(g.filled).length};
  };
  const days=Object.fromEntries([...groups].sort(([a],[b])=>b.localeCompare(a)).map(([day,g])=>{
    const methods=[...new Set([...g.issued,...g.resolved,...g.filled].map(s=>s.method).filter(m=>typeof m==='string'))].sort();
    const methodStats=Object.fromEntries(methods.map(m=>[m,groupStats({issued:g.issued.filter(s=>s.method===m),resolved:g.resolved.filter(s=>s.method===m),filled:g.filled.filter(s=>s.method===m)})]));
    return [day,{...groupStats(g),frames:Object.fromEntries(frames.map(tf=>[tf,groupStats(g,tf)])),methods:methodStats}];
  }));
  return {timezone:'Asia/Jakarta',asOf,today,yesterday,days,coverage,excluded,definition:'WR outcome-day = wins / all realized closed results, grouped by resolvedAt WIB. Issued cohort grouped by createdAt WIB with results known as of report. LIVE and SIM separate; no guarantee of daily target.'};
}
