// Shared application policy. All timestamps are Unix seconds; WIB = UTC+7.
export const GOLDEN_APP_POLICY = Object.freeze({ wibSessionGuard: true, goldDirectionGuard: true, goldM5ReverseOnActivation: false });
const DAY = 86400, OFFSET = 7 * 3600, REOPEN = 7 * 3600;
const short = signal => ['5m', '15m'].includes(signal.timeframe);
const open = signal => ['pending', 'active'].includes(signal.status);
const clean = n => Number(n.toFixed(8));
export const wibDayStart = at => Math.floor((at + OFFSET) / DAY) * DAY - OFFSET;
export const wibEntryBlocked = at => Number.isFinite(at) && at - wibDayStart(at) < REOPEN;
const nextMidnight = at => wibDayStart(at) + DAY;
const cancel = (s, at, cursor, resolution) => ({ ...s, status: 'cancelled', cancelledAt: at, resolvedAt: at, lastEvaluatedAt: cursor, resolution });
const unknown = (s, bar, reason) => ({ ...s, status: 'unresolved', resolvedAt: bar.end, lastEvaluatedAt: bar.end, resolution: reason });
const cursorOf = s => Math.max(s.lastEvaluatedAt, s.validFrom ?? s.createdAt, s.createdAt);
function cut(s, price, at, observation) {
  const side = s.side === 'buy' ? 1 : -1, fees = s.costs ?? {};
  const slippage = Math.max(0, Number(fees.slippage) || 0);
  const cost = Math.max(0, Number(fees.spread) || 0) + Math.max(0, Number(fees.commission) || 0);
  const risk = s.riskWithCosts || Math.abs(s.entry - s.sl) + cost + slippage;
  const exit = clean(price - side * slippage);
  return { ...s, status: 'cut', resolvedAt: at, lastEvaluatedAt: at, exit,
    r: clean((side * (exit - s.entry) - cost) / risk),
    sessionExit: { policy: 'WIB_00_07', observedAt: at, price, observation },
    resolution: 'Jeda 00.00–07.00 WIB: posisi virtual M5/M15 ditutup pada harga teramati, termasuk biaya dan slippage.' };
}
/** Only closed, contiguous observations. A coarse candle that straddles a
 * boundary cannot invent a fill or a midnight exit. Higher-TF positions are
 * never cut by this rule; their pending limits are paused while closed. */
export function sessionBeforeBar(s, bar) {
  if (!open(s) || !bar.closed || !Number.isFinite(bar.time) || !Number.isFinite(bar.end) || bar.end <= s.lastEvaluatedAt || bar.time < cursorOf(s)) return null;
  const start = bar.time, end = bar.end, blocked = wibEntryBlocked(start), boundary = nextMidnight(start);
  const crosses = boundary < end;
  // A missing interval must be handled by the existing continuity model.
  if (start > cursorOf(s)) return null;
  if (s.status === 'active') {
    if (!short(s)) return null;
    if (blocked) return cut(s, bar.open, start, 'open');
    if (crosses) return unknown(s, bar, 'Jeda WIB: candle melintasi tengah malam tanpa harga exit M5/M15 terverifikasi.');
    return null;
  }
  if (start >= s.expiresAt) return null; // ordinary expiry owns this outcome
  if (blocked && short(s)) return cancel(s, start, end, 'Jeda WIB: limit M5/M15 dibatalkan sebelum fill.');
  const fullyBlocked = blocked && end <= wibDayStart(start) + REOPEN;
  if (fullyBlocked) {
    if (end >= s.expiresAt) return { ...s, status: 'expired', resolvedAt: s.expiresAt, lastEvaluatedAt: end, resolution: 'Limit kedaluwarsa selama jeda WIB.' };
    return { ...s, lastEvaluatedAt: end };
  }
  if (blocked || crosses) {
    const dir = s.side === 'buy' ? 1 : -1, tick = Math.max(Number(s.tick) || 0, Math.abs(s.entry) * 1e-12);
    const touched = dir === 1 ? bar.low <= s.entry - tick : bar.high >= s.entry + tick;
    const filledAtOpen = !blocked && (dir === 1 ? bar.open <= s.entry - tick : bar.open >= s.entry + tick);
    if (!short(s) && filledAtOpen) return null;
    if (touched) return unknown(s, bar, 'Jeda WIB: candle kasar melintasi sesi; waktu fill tidak dapat dipastikan.');
    if (short(s)) return cancel(s, blocked ? start : boundary, end, 'Jeda WIB: limit M5/M15 belum terisi saat sesi ditutup.');
    if (end >= s.expiresAt) return { ...s, status: 'expired', resolvedAt: s.expiresAt, lastEvaluatedAt: end, resolution: 'Limit kedaluwarsa tanpa fill teramati.' };
    return { ...s, lastEvaluatedAt: end };
  }
  return null;
}
export function sessionAfterBar(s, bar) {
  if (!open(s) || !short(s) || !bar.closed || s.lastEvaluatedAt !== bar.end || !wibEntryBlocked(bar.end)) return s;
  if (s.status === 'pending') return cancel(s, bar.end, bar.end, 'Jeda WIB: limit M5/M15 dibatalkan sebelum fill.');
  return cut(s, bar.close, bar.end, 'close');
}
