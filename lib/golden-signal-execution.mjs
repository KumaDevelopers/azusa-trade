import { effectiveGoldenStop, updateGoldTrailingStop } from "./golden-xau-trailing.mjs";
import { pendingLimitVolatility } from "./golden-pending-volatility.mjs";
import { xauBeforeValidity, xauPendingOpenInvalidation } from "./golden-xau-execution.mjs";
import { GOLD_MULTI_METHODS } from "./golden-xau-confluence.mjs";
const TERMINAL = new Set(["tp", "sl", "cut", "expired", "cancelled", "unresolved"]);
const sec = value => { const n = Number(value); return Number.isFinite(n) ? (n > 1e11 ? n / 1000 : n) : NaN; };
const cleanNumber = number => Number.isFinite(number) ? Number(number.toFixed(8)) : null;

function activateMarketReverse(signal, bar, openTime, end, tick) {
  const side = signal.side === "buy" ? "sell" : "buy";
  const direction = side === "buy" ? 1 : -1;
  const entry = cleanNumber(Math.round(bar.close / tick) * tick);
  const stopDistance = Math.abs(signal.entry - signal.sl);
  const targetDistance = Math.abs(signal.tp - signal.entry);
  const sl = cleanNumber(entry - direction * stopDistance);
  const tp = cleanNumber(entry + direction * targetDistance);
  const { spread = 0, commission = 0, slippage = 0 } = signal.costs ?? {};
  const risk = cleanNumber(Math.abs(entry - sl));
  const riskWithCosts = cleanNumber(risk + spread + commission + slippage);
  if (!(entry > 0 && sl > 0 && tp > 0 && risk > 0 && targetDistance > 0)) {
    return { ...signal, status: "cancelled", lastEvaluatedAt: end, resolvedAt: end,
      resolution: "XAUUSD M5: level awal posisi market virtual di luar rentang harga." };
  }
  const activationSource = {
    side: signal.side, issuedAt: signal.createdAt, entry: signal.entry, sl: signal.sl, tp: signal.tp,
  };
  return {
    ...signal, reverseAtActivation: undefined, activationSource, side, status: "active",
    createdAt: end, issuedAt: end, validFrom: end, lastEvaluatedAt: end,
    entry, entryLow: entry, entryHigh: entry, sl, tp, risk, riskWithCosts,
    netRR: cleanNumber((Math.abs(tp - entry) - spread - commission) / riskWithCosts),
    priceAction: undefined, originalTarget: undefined, targetTimeframe: undefined,
    dollarPreferenceAligned: undefined,
    filledAt: end, fillObservedAt: end, fillPrice: entry,
    fillEvidence: { from: openTime, to: end, open: bar.open, low: bar.low, high: bar.high,
      price: entry, periodSeconds: end - openTime, observedAt: end, kind: "activation-close-market-virtual" },
    targetBasis: "Jarak SL dan TP setup asal diukur ulang dari harga market virtual saat aktivasi.",
    reasons: [`Pemicu ${activationSource.side.toUpperCase()} teramati. Market virtual ${side.toUpperCase()}`],
  };
}

/**
 * OHLC execution convention: no fill on a candle that opened before publication.
 * Require penetration by one tick, not a mere limit touch. On fill bar, target is
 * credited only if the position existed at its open OR the close confirms TP
 * after the entry. Otherwise same-bar TP is deferred; SL wins ambiguity once a fill is established.
 * Gap exits use the adverse open. New protection levels apply only after the observed close.
 */
export function advanceSignal(original, bar, { frameSeconds, validBar, ledgerVersions, goldActivation }) {
  const signal = { ...original };
  const end = sec(bar.end ?? (sec(bar.time) + frameSeconds[signal.executionTimeframe || signal.timeframe]));
  const openTime = sec(bar.time);
  if (TERMINAL.has(signal.status) || !validBar(bar) || bar.closed !== true || end <= signal.lastEvaluatedAt) return signal;
  // Live Gold pending only accepts its actual execution interval (M1 or M5).
  // Larger candles can resolve an already active position, never create one.
  if (signal.market === "XAUUSD" && signal.mode === "live" && signal.status === "pending" && end-openTime!==(signal.executionTimeframe==="1m"?60:300)) return signal;
  if (openTime < Math.max(signal.createdAt, signal.validFrom ?? signal.createdAt)) {
    const invalid = xauBeforeValidity(signal, bar, end);
    if (invalid) return invalid;
    signal.lastEvaluatedAt = end; return signal;
  }
  if (openTime > Math.max(signal.lastEvaluatedAt, signal.validFrom ?? signal.createdAt)) return { ...signal, status: "unresolved", resolvedAt: end, lastEvaluatedAt: end, resolution: "Ada interval candle yang tidak teramati sebelum candle ini. Tidak diasumsikan TP/SL atau tidak terisi." };
  if (signal.status === "pending" && openTime >= signal.expiresAt) return { ...signal, status: "expired", resolvedAt: signal.expiresAt, lastEvaluatedAt: end, resolution: "Limit tidak tersentuh sebelum kedaluwarsa." };
  const openingInvalid = xauPendingOpenInvalidation(signal, bar, end);
  if (openingInvalid) return openingInvalid;
  const volatility = pendingLimitVolatility(signal, bar, end);
  if (volatility) return volatility;
  const direction = signal.side === "buy" ? 1 : -1;
  let filledThisBar = false;
  const tick = Math.max(Number(signal.tick) || 0, Math.abs(signal.entry) * 1e-12);
  if (signal.status === "pending") {
    const penetrated = direction === 1 ? bar.low <= signal.entry - tick : bar.high >= signal.entry + tick;
    const targetReachedBeforeFill = direction * (bar.open - signal.tp) >= 0 ||
      (!penetrated && direction * ((direction === 1 ? bar.high : bar.low) - signal.tp) >= 0);
    if (ledgerVersions.has(signal.version) && signal.version !== "3.0.0" && targetReachedBeforeFill) return { ...signal, status: "cancelled", resolvedAt: end, lastEvaluatedAt: end,
      resolution: "Harga sudah mencapai target sebelum limit terisi." };
    if (!penetrated) { signal.lastEvaluatedAt = end; return signal; }
    if (goldActivation && signal.market === "XAUUSD") {
      const issue = goldActivationIssue(signal, bar, tick, goldActivation.previousM5);
      if (issue) return { ...signal, status: "cancelled", lastEvaluatedAt: end, resolvedAt: end, resolution: issue };
    }
    // The reversal starts at the first observed close confirming activation.
    // Earlier highs and lows from this interval cannot close the new position.
    if (signal.reverseAtActivation && signal.market === "XAUUSD" && signal.timeframe === "5m") {
      return activateMarketReverse(signal, bar, openTime, end, tick);
    }
    signal.status = "active"; signal.filledAt = openTime; signal.fillObservedAt = end; signal.fillPrice = signal.entry; filledThisBar = true;
    if (signal.market === "XAUUSD") {
      // The candle open is an interval anchor, not the exact intrabar fill time.
      signal.fillEvidence = { from: openTime, to: end, low: bar.low, high: bar.high, open: bar.open,
        price: signal.entry, periodSeconds: end-openTime, observedAt: end, kind: "closed-ohlc-virtual" };
    }
  }
  const targetAtOpen = !filledThisBar && (direction === 1 ? bar.open >= signal.tp : bar.open <= signal.tp);
  // Consume the existing stop first. A level set by this candle's close
  // cannot use this candle's earlier wick as execution evidence.
  const stop = effectiveGoldenStop(signal);
  const stopHit = !targetAtOpen && (direction === 1 ? bar.low <= stop : bar.high >= stop);
  const protectedExit = stopHit && stop !== signal.sl;
  const targetTouched = direction === 1 ? bar.high >= signal.tp : bar.low <= signal.tp;
  const filledAtOpen = direction === 1 ? bar.open <= signal.entry - tick : bar.open >= signal.entry + tick;
  const targetAfterFillCertain = !filledThisBar || filledAtOpen || (direction === 1 ? bar.close >= signal.tp : bar.close <= signal.tp);
  const targetHit = targetTouched && targetAfterFillCertain;
  signal.lastEvaluatedAt = end;
  if (!stopHit && !targetHit) {
    if (targetTouched && filledThisBar) signal.fillBarTargetAmbiguous = true;
    return updateGoldTrailingStop(signal, bar, openTime, end);
  }
  const fees = signal.costs || { spread: 0, commission: 0, slippage: 0 };
  const slippage = Math.max(0, Number(fees.slippage) || 0);
  const exit = stopHit ? (direction === 1 ? Math.min(stop, bar.open) - slippage : Math.max(stop, bar.open) + slippage) : signal.tp;
  const cost = Math.max(0, Number(fees.spread) || 0) + Math.max(0, Number(fees.commission) || 0);
  const denominator = signal.riskWithCosts || (Math.abs(signal.entry - signal.sl) + cost + slippage);
  return { ...signal, status: protectedExit ? "cut" : stopHit ? "sl" : "tp", resolvedAt: end, exit: cleanNumber(exit), r: cleanNumber((direction * (exit - signal.entry) - cost) / denominator), ambiguous: stopHit && targetTouched,
    ...(protectedExit ? { trailingExit: true } : {}),
    resolution: protectedExit
      ? (targetTouched ? "Trailing SL dan TP tersentuh dalam candle yang sama. Trailing SL dihitung lebih dulu." : "Trailing SL tersentuh. Harga gap dan slippage diperhitungkan.")
      : stopHit && targetTouched ? "SL dan TP dalam candle yang sama: dihitung SL secara konservatif." : stopHit ? "SL tetap tersentuh; gap/slippage dihitung." : "TP tetap tersentuh setelah entry." };
}

function goldActivationIssue(signal, bar, tick, previousM5) {
  const side = signal.side === "buy" ? 1 : -1;
  if (signal.timeframe === "5m" && signal.reverseAtActivation) {
    const edge = side === 1 ? previousM5?.low : previousM5?.high;
    if (!Number.isFinite(edge) || -side * (bar.close - edge) < tick) {
      return "XAUUSD M5: aktivasi market reverse ditahan karena close belum menembus batas candle M5 sebelumnya.";
    }
  }
  if (signal.timeframe === "15m" && signal.method === GOLD_MULTI_METHODS[1] &&
      side * (bar.open - signal.entry) > 0) {
    // An intrabar touch during a strong candle closing through the planned
    // retest level offers no rejection evidence for the pending Fibonacci plan.
    const risk = Math.abs(signal.entry - signal.sl);
    const adverseBody = -side * (bar.close - bar.open);
    const adverseClose = -side * (bar.close - signal.entry);
    if (adverseBody >= risk / 2 && adverseClose >= risk / 5) {
      return "XAUUSD M15: candle fill menutup melewati limit Fibonacci dengan momentum lawan.";
    }
  }
  return null;
}

