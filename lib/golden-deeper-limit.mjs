// Mandatory website execution policy, applied once to newly qualified LIMIT
// proposals. The user's BTC pip convention is 10 quote units per pip.
// Existing orders and terminal history are not migrated or re-priced.
export const deeperLimitOffset = market => market === 'XAUUSD' ? 3 : market === 'BTCUSDT' ? 200 : 0;
// The old v4.54 policy required penetration. Keep its published behavior.
// New v4.6.1 uses exact touch only for virtual fills, not broker guarantees.
export const limitFillThreshold = signal => signal.limitOffset?.policy === 'fixed-deeper-limit-v461' ? 0 : Math.max(Number(signal.tick)||0,Math.abs(signal.entry)*1e-12);
const clean = n => Number(n.toFixed(8));
export function deepenLimitProposal(proposal, {close, costAt}) {
  const s=proposal.signal, offset=deeperLimitOffset(s.market);
  if (!offset || s.status!=='pending' || s.limitOffset || s.reverseAtActivation || proposal.reasons.length) return proposal;
  const d=s.side==='buy'?1:-1, tick=s.tick;
  const invalid=reason=>({...proposal,reasons:[...proposal.reasons,`Limit offset: ${reason}`],technicalEligible:false});
  if (!(tick>0) || ![s.entry,s.entryLow,s.entryHigh,s.sl,s.tp,close].every(Number.isFinite) || !['buy','sell'].includes(s.side)) return invalid('data harga tidak lengkap.');
  const round=x=>clean(Math.round(x/tick)*tick);
  const delta=-d*offset, entry=round(s.entry+delta), sl=round(s.sl+delta), shiftedTarget=round(s.tp+delta);
  if (Math.abs(entry-s.entry-delta)>Math.max(1e-7,tick*1e-5)) return invalid('offset wajib tidak cocok dengan tick instrumen.');
  const risk=clean(d*(entry-sl));
  if (!(entry>0&&sl>0&&risk>0&&d*(close-entry)>=tick*2-1e-8)) return invalid('entry atau SL bergeser ke harga yang tidak valid.');
  const costs=costAt(entry), fee=costs.spread+costs.commission, riskWithCosts=clean(risk+fee+costs.slippage);
  const minRR=Number.isFinite(proposal.minimumNetRR)?proposal.minimumNetRR:0;
  const requiredDistance=Math.max(tick*2,d*(close-entry)+tick*2,riskWithCosts*minRR+fee);
  // Start with translated TP (same price distances), then retain more of
  // the original confirmed target if the translated TP is already behind
  // the decision close or fails the original after-fee RR floor. Never go
  // beyond the original confirmed target/structural wall.
  const targetDistance=Math.max(d*(shiftedTarget-entry),requiredDistance);
  const rawTarget=entry+d*targetDistance;
  const tp=clean((d===1?Math.ceil(rawTarget/tick-1e-7):Math.floor(rawTarget/tick+1e-7))*tick);
  const netRR=clean((d*(tp-entry)-fee)/riskWithCosts);
  if (!(tp>0&&riskWithCosts>0&&Number.isFinite(netRR)&&netRR+1e-7>=minRR&&d*(tp-s.tp)<=tick*1e-5&&d*(tp-close)>0)) return invalid('TP/SL baru tidak memenuhi ruang harga atau RR bersih; tidak menerbitkan entry asli.');
  // Never increase planned Gold risk; recalculate rate-based BTC fees at
  // the new entry and do not exceed the original fee/risk gate.
  if (s.market==='XAUUSD' && riskWithCosts>s.riskWithCosts+1e-7) return invalid('risiko Gold meningkat.');
  if (Number.isFinite(proposal.maximumFeeRatio) && fee+(s.market==='BTCUSDT'&&s.strategyGeneration==='crypto-v429'?costs.slippage:0)>risk*proposal.maximumFeeRatio+tick*1e-6) return invalid('biaya baru melampaui batas risiko.');
  const limitOffset={policy:'fixed-deeper-limit-v461',priceOffset:offset,pips:s.market==='XAUUSD'?30:20,baseEntry:s.entry,baseSL:s.sl,baseTP:s.tp,shiftedTarget,targetAdjusted:Math.abs(tp-shiftedTarget)>tick*.5};
  return {...proposal,signal:{...s,entry,entryLow:round(s.entryLow+delta),entryHigh:round(s.entryHigh+delta),sl,tp,risk,riskWithCosts,netRR,costs,limitOffset,
    targetBasis:`LIMIT offset ${offset} USD; SL diterjemahkan dari setup asli; TP dihitung ulang tanpa melewati target struktur asli. ${s.targetBasis??''}`,
    reasons:[...(s.reasons??[]),`LIMIT ${s.side.toUpperCase()} digeser ${offset} USD sebelum publikasi (${limitOffset.pips} pip menurut konfigurasi).`]},technicalEligible:true};
}

// A complete observed path without a fill is a CANCEL, never an SL. A
// missing interval or a candle crossing expiry with possible fill is unknown.
export function expireUnfilledLimit(signal, at, lastEvaluatedAt=at) {
  if (!signal.limitOffset) return {...signal,status:'expired',resolvedAt:at,lastEvaluatedAt,resolution:'Limit tidak tersentuh sebelum kedaluwarsa.'};
  return {...signal,status:'cancelled',cancelledAt:at,resolvedAt:at,lastEvaluatedAt,exit:null,r:null,resolution:'LIMIT offset: masa berlaku habis tanpa fill teramati; CANCEL, bukan SL.'};
}
