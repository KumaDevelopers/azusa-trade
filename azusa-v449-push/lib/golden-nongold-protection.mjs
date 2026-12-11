import { byId, frames, validBar } from './instruments.mjs';

const BASE_ARM = Object.freeze({'5m':.60,'15m':.63,'30m':.65,'1h':.67,'4h':.70,'1d':.72,'1w':.74});
const clamp = (v,min,max) => Math.min(max,Math.max(min,v));
const clean = n => Number(n.toFixed(8));
const direction = s => s.side === 'buy' ? 1 : -1;
const fee = (s,k) => Math.max(0,Number(s.costs?.[k])||0);
export function nonGoldProtectedMarket(market) {
  const m = typeof market === 'string' ? byId[market] : market;
  return Boolean(m && m.id !== 'XAUUSD' && ['Crypto','Forex','Metals'].includes(m.category));
}

// Only the source timeframe's completed candles are considered; no future
// data or a single intrabar wick can confirm a reversal. The first close
// breaks a prior four-bar extreme, the second confirms beyond that level.
export function nonGoldSourceObservation(data, index, timeframe, market) {
  if (!data?.available || index < 0 || !data.bars[index]?.closed) return null;
  const last = data.bars[index], atr = data.features[index]?.atr;
  const result = { at:last.end, atr, reversal:null };
  if (index < 5 || !(data.features[index-2]?.atr > 0)) return result;
  const rows = data.bars.slice(index-5,index+1);
  if (!rows.every((b,i) => b.closed === true && validBar(b) && (!i || b.time === rows[i-1].end))) return result;
  const history = rows.slice(0,4), first = rows[4], second = rows[5];
  const scale = data.features[index-2].atr;
  const crypto = byId[market]?.category === 'Crypto';
  const buffer = scale * (crypto ? .20 : .12);
  for (const side of [1,-1]) {
    const level = side === 1 ? Math.max(...history.map(b=>b.high)) : Math.min(...history.map(b=>b.low));
    const range = first.high-first.low;
    const closeLocation = side === 1 ? first.close-first.low : first.high-first.close;
    if (range > 0 && side*(first.close-level) >= buffer && side*(first.close-first.open) >= .35*scale &&
        closeLocation >= .60*range && side*(second.close-level) >= buffer &&
        side*(second.close-first.close) >= -.15*scale) {
      result.reversal = { side, level, firstFrom:first.time, firstAt:first.end, confirmedAt:second.end, timeframe, atr:scale };
      break;
    }
  }
  return result;
}

export function nonGoldProtectionEligible(signal, bar, openTime, end) {
  return signal.nonGoldProtection === true && nonGoldProtectedMarket(signal.market) &&
    signal.status === 'active' && bar.closed === true && validBar(bar) && end > openTime && Number.isFinite(signal.fillObservedAt) &&
    openTime >= signal.fillObservedAt && (!Number.isFinite(signal.nonGoldProtectionFrom) || openTime >= signal.nonGoldProtectionFrom) &&
    (signal.mode !== 'live' || end-openTime === 300);
}

// Only cut an underwater position on newly confirmed adverse source structure.
// Existing TP/SL and the WIB session boundary are evaluated before this call.
export function cutNonGoldOnStructure(signal, bar, openTime, end, observation) {
  if (!nonGoldProtectionEligible(signal,bar,openTime,end)) return signal;
  const reverse = observation?.reversal, dir = direction(signal);
  const since = Math.max(signal.fillObservedAt, signal.nonGoldProtectionFrom ?? -Infinity);
  if (!reverse || observation.at !== end || reverse.confirmedAt !== end || reverse.timeframe !== signal.timeframe ||
      reverse.side !== -dir || reverse.firstFrom < since) return signal;
  const cost = fee(signal,'spread')+fee(signal,'commission'), slip = fee(signal,'slippage');
  const exit = clean(bar.close-dir*slip), net = dir*(exit-signal.entry)-cost;
  const risk = signal.riskWithCosts || Math.abs(signal.entry-signal.sl)+cost+slip;
  if (!(exit>0 && risk>0 && net<0)) return signal;
  return {...signal,status:'cut',exit,r:clean(net/risk),resolvedAt:end,lastEvaluatedAt:end,
    structureExit:{...reverse,price:bar.close},
    resolution:`CUT LOSS virtual: dua close ${signal.timeframe.toUpperCase()} mengonfirmasi break struktur lawan; harga exit dan biaya teramati.`};
}

export function nonGoldTrailingPlan(signal, atr) {
  const target = Math.abs(signal.tp-signal.entry);
  const market = byId[signal.market], base = BASE_ARM[signal.timeframe];
  if (!(atr>0 && target>0 && base) || !nonGoldProtectedMarket(market)) return null;
  const crypto = market.category==='Crypto';
  const ratio=atr/target;
  const arm=clamp(base+(crypto ? .035 : 0)+Math.max(0,ratio-.30)*.20,.60,.86);
  const buffer=Math.max(target*.13,atr*(crypto?1:market.category==='Metals' ? .90 : .75),2*signal.tick);
  return {arm,buffer,target};
}

export function updateNonGoldTrailingStop(signal, bar, openTime, end, observation, currentStop) {
  if (!nonGoldProtectionEligible(signal,bar,openTime,end)) return signal;
  const dir=direction(signal), tick=signal.tick;
  const atr=observation?.at<=end && observation.atr>0 ? observation.atr : signal.atr;
  const plan=nonGoldTrailingPlan(signal,atr);
  if (!plan || !(tick>0)) return signal;
  const progress=dir*(bar.close-signal.entry)/plan.target;
  if (progress+1e-9<plan.arm) return signal;
  const cap=progress>=.95?.80:progress>=.90?.68:progress>=.80?.45:0;
  const floor=fee(signal,'spread')+fee(signal,'commission')+fee(signal,'slippage')+tick;
  const locked=Math.max(floor,Math.min(cap*plan.target,progress*plan.target-plan.buffer));
  const stop=clean(dir*Math.ceil((dir*signal.entry+locked)/tick-1e-8)*tick);
  if (dir*(stop-currentStop)<tick/2 || dir*(bar.close-stop)<tick/2 || dir*(signal.tp-stop)<tick/2) return signal;
  return {...signal,trailingStop:{price:stop,from:signal.trailingStop?.from??end,updatedAt:end,step:progress}};
}
