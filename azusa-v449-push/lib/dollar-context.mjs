const HOUR = 3600;
const MINIMUM_BARS = 24;
const MIN_MOVE = .10;
const MIN_EMA_GAP = .03;
const STRONG_MOVE = .20;

export function measureDollarTrend(bars, observedAt, source = "biquote MT5 · DXY H1") {
  const byEnd = new Map();
  for (const bar of bars) {
    const end = bar.end ?? bar.time + HOUR;
    if (bar.closed === true && Number.isFinite(end) && end <= observedAt &&
      end - bar.time === HOUR && Number.isFinite(bar.close) && bar.close > 0) byEnd.set(end, bar.close);
  }
  const closed = [...byEnd].sort(([a], [b]) => a - b).slice(-48);
  const latest = closed.at(-1);
  const window = closed.slice(-7);
  const unavailable = { source, status: "unavailable", direction: 0, observedAt, closedAt: null,
    expiresAt: observedAt, changePct: null };
  if (!Number.isFinite(observedAt) || closed.length < MINIMUM_BARS || latest[0] + 2 * HOUR <= observedAt ||
    !window.every(([end], index) => !index || end === window[index - 1][0] + HOUR)) return unavailable;

  const ema = period => closed.reduce((previous, [, close]) => previous + 2 / (period + 1) * (close - previous), closed[0][1]);
  const changePct = 100 * (latest[1] / window[0][1] - 1);
  const emaGapPct = 100 * (ema(6) - ema(18)) / latest[1];
  const direction = Math.abs(changePct) >= MIN_MOVE && Math.abs(emaGapPct) >= MIN_EMA_GAP &&
    Math.sign(changePct) === Math.sign(emaGapPct) ? Math.sign(changePct) : 0;
  return { ...unavailable, status: "ready", direction, closedAt: latest[0], expiresAt: latest[0] + 2 * HOUR, changePct };
}

// The market observation is separate from the economic calendar and never makes a blocked calendar eligible.
export function applyDollarTrend(context, trend, asOf) {
  const current = trend?.status === "ready" && trend.observedAt <= asOf &&
    trend.closedAt <= asOf && trend.expiresAt > asOf;
  if (!current) return { ...context, dollarTrend: null };
  const result = { ...context, dollarTrend: trend };
  if (context.blocked || !context.allowNewSignals || !trend.direction) return result;
  const goldDirection = -trend.direction;
  const calendarDecision = { bias: context.bias, allowNewSignals: context.allowNewSignals, blocked: context.blocked,
    status: context.status, reason: context.reason, assetBias: context.assetBias };
  const description = trend.direction > 0 ? "DXY menguat; prioritas SELL XAUUSD" : "DXY melemah; prioritas BUY XAUUSD";
  if (context.assetBias && context.assetBias !== goldDirection) return { ...result,
    calendarDecision,
    bias: "mixed", status: "dollar_news_conflict", allowNewSignals: false, blocked: true, eligible: false,
    reason: "Arah DXY bertentangan dengan surprise data AS. Sinyal XAUUSD menunggu arah yang sejalan.",
  };
  if (!context.assetBias && Math.abs(trend.changePct) < STRONG_MOVE) {
    return { ...result, preferredSide: goldDirection > 0 ? "buy" : "sell",
      reason: description + ". Pergerakan moderat; struktur XAUUSD tetap menentukan izin entry." };
  }
  return { ...result, calendarDecision, bias: goldDirection > 0 ? "bullish" : "bearish", assetBias: goldDirection,
    reason: description + (context.assetBias ? " dan surprise data AS searah." : ". Kalender AS mengizinkan setup."),
  };
}
