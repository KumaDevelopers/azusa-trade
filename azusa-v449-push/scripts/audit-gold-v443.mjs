// Offline comparison of the old reversal configuration and the new UI configuration.
import {readFileSync} from 'node:fs';
import {evaluateGoldenSignals,GOLDEN_VERSION} from '../lib/golden-engine.mjs';
const path=process.argv[2];
if (!path) {console.error('Usage: node scripts/audit-gold-v443.mjs "diagnostic.json"');process.exit(1);}
const d=JSON.parse(readFileSync(path,'utf8'));
if(d.market!=='XAUUSD')throw new Error('XAUUSD diagnostic required');
const input={market:d.market,frames:d.frames,costs:d.costs,frameAvailability:d.frameAvailability,asOf:d.asOf,mode:'technical-replay'};
const date=new Date((d.asOf+7*3600)*1000).toISOString().slice(0,10);
function result(label,options){
 const report=evaluateGoldenSignals({...input,options:{newsSchedule:d.newsSchedule,forexTargetProfile:d.forexTargetProfile,...options}});
 const rows=report.signals.filter(s=>!s.reverseAtActivation&&new Date((s.createdAt+7*3600)*1000).toISOString().slice(0,10)===date&&((s.createdAt+7*3600)%86400)>=25200);
 const closed=rows.filter(s=>['tp','sl','cut'].includes(s.status)&&Number.isFinite(s.r));
 const wins=closed.filter(s=>s.r>0).length, losses=closed.filter(s=>s.r<0).length;
 return {label,date,signals:rows.length,tp:rows.filter(s=>s.status==='tp').length,sl:rows.filter(s=>s.status==='sl').length,cutProfit:rows.filter(s=>s.status==='cut'&&s.r>0).length,cutLoss:rows.filter(s=>s.status==='cut'&&s.r<0).length,pending:rows.filter(s=>s.status==='pending').length,active:rows.filter(s=>s.status==='active').length,expired:rows.filter(s=>s.status==='expired').length,cancelled:rows.filter(s=>s.status==='cancelled').length,unresolved:rows.filter(s=>s.status==='unresolved').length,wins,losses,winRate:wins+losses?100*wins/(wins+losses):null};
}
console.log('Engine',GOLDEN_VERSION,'SIM only; no saved ledger, no historical actual fundamentals.');
console.table([result('Legacy reversal',{goldM5ReverseOnActivation:true}),result('v'+GOLDEN_VERSION,{goldAdaptiveDirection:true,wibSessionPolicy:true})]);
