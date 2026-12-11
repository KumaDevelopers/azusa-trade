// A direction change is a risk exit, not a new entry or an inverted signal.
// Called AFTER advancing exactly one observed execution candle. A real stop,
// target, ambiguous fill or gap already resolved by that candle always wins.
import { effectiveGoldenStop } from './golden-xau-trailing.mjs';
import { validBar } from './instruments.mjs';
const clean = n => Number(n.toFixed(8));
export function cutGoldM5OnDominance(prior, position, bar) {
  const evidence = bar.goldM5Dominance;
  if (position.market !== 'XAUUSD' || position.timeframe !== '5m' || !position.goldAdaptiveDirection ||
      position.reverseAtActivation || !evidence || !['buy','sell'].includes(evidence.side) ||
      evidence.side === position.side || evidence.at !== bar.end || !['1m','5m'].includes(evidence.timeframe) ||
      !validBar(bar) || bar.closed !== true || ![60,300].includes(bar.end-bar.time) ||
      bar.end <= prior.lastEvaluatedAt || position.lastEvaluatedAt !== bar.end ||
      bar.time < Math.max(prior.createdAt, prior.validFrom ?? prior.createdAt, prior.lastEvaluatedAt)) return position;
  const audit = {side:evidence.side,confirmedAt:bar.end,confirmationTimeframe:evidence.timeframe,price:bar.close,policy:'m5-chronological-dominance-v453'};
  const reason = `XAUUSD M5: dominasi ${evidence.side.toUpperCase()} terkonfirmasi pada close ${evidence.timeframe.toUpperCase()}.`;
  if (prior.status === 'pending' && position.status === 'pending' && !Number.isFinite(position.filledAt)) {
    return {...position,status:'cancelled',resolvedAt:bar.end,cancelledAt:bar.end,dominanceExit:audit,resolution:`${reason} Limit belum terisi; CANCEL.`};
  }
  if (prior.status !== 'active' || position.status !== 'active' || !Number.isFinite(position.filledAt) ||
      !Number.isFinite(position.fillObservedAt) || position.fillObservedAt > bar.time) return position;
  const dir = position.side === 'buy' ? 1 : -1;
  const stop = effectiveGoldenStop(position);
  if (dir*(bar.close-stop) <= 0 || dir*(position.tp-bar.close) <= 0) return position;
  const cost = Math.max(0,Number(position.costs?.spread)||0) + Math.max(0,Number(position.costs?.commission)||0);
  const slip = Math.max(0,Number(position.costs?.slippage)||0);
  const risk = position.riskWithCosts || Math.abs(position.entry-position.sl)+cost+slip;
  const exit = clean(bar.close-dir*slip);
  if (!(exit>0 && risk>0)) return position;
  return {...position,status:'cut',exit,r:clean((dir*(exit-position.entry)-cost)/risk),resolvedAt:bar.end,
    outcomeTimeframe:bar.end-bar.time===60?'1m':'5m',dominanceExit:audit,resolution:`${reason} Posisi virtual ditutup pada harga teramati termasuk slippage dan biaya.`};
}
