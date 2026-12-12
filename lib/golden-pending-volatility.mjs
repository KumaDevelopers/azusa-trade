// Only M5 or Gold M1 observations can trigger this cancellation. Longer replay candles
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
  // Gold can move through a scalp stop before a 3 ATR candle completes.
  // Use the shorter XAU threshold only while no virtual fill is established.
  const gold = signal.market === "XAUUSD";
  const openingShock = Math.abs(bar.open - previousClose) >= atr * (gold ? 1.25 : PENDING_GAP_ATR);
  const range = bar.high - bar.low;
  const rangeShock = range >= atr * (gold ? 2.2 : PENDING_RANGE_ATR) ||
    (gold && range >= atr * 1.8 && side * (bar.close - bar.open) <= -atr * 1.25);
  if (!openingShock && !rangeShock) return null;
  const distance = signal.limitOffset ? 0 : tick;
  const crossedEntry = side === 1 ? bar.low <= signal.entry - distance : bar.high >= signal.entry + distance;
  if (!openingShock && crossedEntry) {
    if (!bar.closed) return null;
    return { ...signal, status: "unresolved", resolvedAt: observedAt, lastEvaluatedAt: bar.end,
      resolution: "Lonjakan dan kemungkinan fill terjadi dalam candle yang sama. Urutannya tidak teramati." };
  }
  const executionLabel = gold && signal.executionTimeframe === "1m" ? "M1" : "M5";
  return { ...signal, status: "cancelled", cancelledAt: observedAt, resolvedAt: observedAt,
    lastEvaluatedAt: bar.closed ? bar.end : signal.lastEvaluatedAt,
    resolution: openingShock
      ? `Limit dibatalkan karena lonjakan saat pembukaan ${executionLabel} sebelum limit terisi.`
      : `Limit dibatalkan karena rentang ${executionLabel} melonjak saat limit belum terisi.` };
}
