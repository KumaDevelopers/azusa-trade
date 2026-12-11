// UTC+7, fixed WIB (no DST). The engine tracks virtual signals, not broker orders.
const DAY = 86400, OFFSET = 7 * 3600, RESUME = 7 * 3600;
export const wibSessionBlocked = at => Number.isFinite(at) && ((at + OFFSET) % DAY + DAY) % DAY < RESUME;
export const nextWibMidnight = at => (Math.floor((at + OFFSET) / DAY) + 1) * DAY - OFFSET;
const short = signal => ['5m','15m'].includes(signal.timeframe);
const clean = n => Number(n.toFixed(8));
const open = s => s.status === 'pending' || s.status === 'active';
function cancel(signal, at) {
  return {...signal, status:'cancelled', resolvedAt:at, cancelledAt:at, lastEvaluatedAt:at,
    resolution:'Jeda WIB 00:00-07:00: limit belum terisi dibatalkan.', exit:null, r:null};
}
function cut(signal, at, price) {
  const direction = signal.side === 'buy' ? 1 : -1;
  const fees = signal.costs ?? {};
  const slippage = Math.max(0, Number(fees.slippage) || 0);
  const costs = Math.max(0, Number(fees.spread) || 0) + Math.max(0, Number(fees.commission) || 0);
  const exit = clean(price - direction * slippage);
  const risk = signal.riskWithCosts || Math.abs(signal.entry - signal.sl) + costs + slippage;
  if (!(exit > 0 && risk > 0)) return signal;
  return {...signal, status:'cut', resolvedAt:at, lastEvaluatedAt:at, exit,
    r:clean((direction * (exit-signal.entry)-costs)/risk), sessionExit:true,
    resolution:'Jeda WIB 00:00-07:00: posisi M5/M15 ditutup virtual dari harga teramati (biaya dan slippage diperhitungkan).'};
}
const unknown = (signal, at) => ({...signal, status:'unresolved', resolvedAt:at,lastEvaluatedAt:at,
  resolution:'Jeda WIB: interval menuju batas sesi tidak teramati lengkap; fill/exit tidak dapat dipastikan.'});
// Called before consuming a closed execution bar, including coarse fallback.
export function wibBeforeBar(signal, bar) {
  if (!signal.wibSessionPolicy || !open(signal) || !bar.closed || !Number.isFinite(bar.time) || !Number.isFinite(bar.end) || bar.end <= signal.lastEvaluatedAt) return null;
  const cursor = Math.max(signal.lastEvaluatedAt, signal.validFrom ?? signal.createdAt);
  const midnight = nextWibMidnight(signal.lastEvaluatedAt);
  if (wibSessionBlocked(bar.time) || wibSessionBlocked(signal.lastEvaluatedAt) || midnight <= bar.time) {
    if (signal.status === 'pending' && bar.time >= signal.createdAt) {
      if (bar.time <= cursor || (signal.validFrom ?? signal.createdAt) >= midnight && midnight <= bar.time) return cancel(signal, Math.max(signal.createdAt, Math.min(bar.time, midnight)));
      return unknown(signal, bar.time);
    }
    if (signal.status === 'active' && short(signal)) {
      if (bar.time !== cursor || midnight < bar.time && !wibSessionBlocked(signal.lastEvaluatedAt)) return unknown(signal, bar.time);
      return cut(signal, bar.time, bar.open);
    }
  }
  // A coarse candle crossing midnight cannot establish the price at midnight.
  if (bar.time < midnight && midnight < bar.end && (signal.status === 'pending' || short(signal))) return unknown(signal, bar.end);
  return null;
}
// Normal TP/SL wins before the boundary; cut only a surviving filled position.
export function wibAfterBar(signal, bar) {
  if (!signal.wibSessionPolicy || !open(signal) || !bar.closed || !wibSessionBlocked(bar.end) || signal.lastEvaluatedAt !== bar.end) return signal;
  if (signal.status === 'pending') return cancel(signal, bar.end);
  return short(signal) ? cut(signal, bar.end, bar.close) : signal;
}
export function wibPendingAtScan(signal, at) {
  if (!signal.wibSessionPolicy || signal.status !== 'pending' || !wibSessionBlocked(at)) return signal;
  const start = Math.floor((at + OFFSET) / DAY) * DAY - OFFSET;
  const boundary = Math.max(start, signal.createdAt);
  return signal.lastEvaluatedAt >= boundary || (signal.validFrom ?? signal.createdAt) >= boundary
    ? cancel(signal, Math.max(boundary, signal.lastEvaluatedAt)) : unknown(signal, at);
}
