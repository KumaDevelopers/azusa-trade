// Only M5 observations can trigger this cancellation. Longer replay candles
// do not establish what could have been observed while the limit was pending.
const PENDING_GAP_ATR = 1.5;
const PENDING_RANGE_ATR = 3;

export function pendingLimitVolatility(signal, bar, observedAt) {
  if (signal.status !== "pending" || signal.version === "3.0.0" || Number.isFinite(signal.filledAt)) return null;
  const { atr, previousClose } = bar.pendingVolatilityReference ?? {};
  if (!Number.isFinite(atr) || atr <= 0 || !Number.isFinite(previousClose)) return null;
  const side = signal.side === "buy" ? 1 : -1;
  const tick = Math.max(Number(signal.tick) || 0, Math.abs(signal.entry) * 1e-12);
  if (side * (bar.open - signal.entry) <= -tick) return null;
  const openingShock = Math.abs(bar.open - previousClose) >= atr * PENDING_GAP_ATR;
  const rangeShock = bar.high - bar.low >= atr * PENDING_RANGE_ATR;
  if (!openingShock && !rangeShock) return null;
  const crossedEntry = side === 1 ? bar.low <= signal.entry - tick : bar.high >= signal.entry + tick;
  if (!openingShock && crossedEntry) {
    if (!bar.closed) return null;
    return { ...signal, status: "unresolved", resolvedAt: observedAt, lastEvaluatedAt: bar.end,
      resolution: "Lonjakan dan kemungkinan fill terjadi dalam candle yang sama. Urutannya tidak teramati." };
  }
  return { ...signal, status: "cancelled", cancelledAt: observedAt, resolvedAt: observedAt,
    lastEvaluatedAt: bar.closed ? bar.end : signal.lastEvaluatedAt,
    resolution: openingShock
      ? "Limit dibatalkan karena lonjakan saat pembukaan M5 sebelum limit terisi."
      : "Limit dibatalkan karena rentang M5 melonjak saat limit belum terisi." };
}
