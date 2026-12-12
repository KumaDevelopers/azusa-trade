/** Virtual signal policy, not a broker fill/cancellation confirmation.
 * Existing active positions retain their original fixed stop/target.
 */
const unfilledGold = signal => (signal.market === "XAUUSD" || ["4.28.0", "4.29.0", "4.30.0", "4.31.0", "4.32.0", "4.33.0", "4.34.0", "4.35.0", "4.36.0", "4.37.0", "4.38.0", "4.39.0", "4.40.0", "4.40.1", "4.41.0", "4.42.0", "4.43.0", "4.44.0", "4.45.0", "4.46.0", "4.47.0", "4.48.0", "4.49.0", "4.49.1", "4.50.0", "4.51.0", "4.52.0", "4.53.0", "4.53.1", "4.54.0", "4.6", "4.6.1", "4.6.2"].includes(signal.version)) && signal.version !== "3.0.0" &&
  signal.status === "pending" && !Number.isFinite(signal.filledAt);
const invalidAt = (signal, price) => Number.isFinite(price) &&
  (signal.side === "buy" ? price <= signal.sl : price >= signal.sl);
const targetAt = (signal, price) => Number.isFinite(price) &&
  (signal.side === "buy" ? price >= signal.tp : price <= signal.tp);
const cancel = (signal, time, lastEvaluatedAt, resolution) => ({ ...signal,
  status: "cancelled", cancelledAt: time, resolvedAt: time, lastEvaluatedAt,
  filledAt: null, fillObservedAt: null, fillPrice: null, exit: null, r: null,
  ambiguous: false, resolution });

/** During the publication-to-validFrom window, no fill is possible. A close or
 * fresh last-price observation can invalidate the setup; do not use a wick
 * that may predate publication. observedAt is the actual data observation. */
export function xauBeforeValidity(signal, bar, observedAt) {
  if (!unfilledGold(signal) || !Number.isFinite(signal.validFrom) ||
      !Number.isFinite(observedAt) || observedAt <= signal.createdAt ||
      observedAt > signal.validFrom || bar.time >= signal.validFrom ||
      !(signal.validFrom > signal.createdAt)) return null;
  if (bar.closed && bar.end !== observedAt) return null;
  if (!invalidAt(signal, bar.close) && !targetAt(signal, bar.close)) return null;
  return cancel(signal, observedAt, Math.max(signal.lastEvaluatedAt, observedAt),
    invalidAt(signal, bar.close) ? "Limit: harga sudah melewati invalidasi SL sebelum limit berlaku; CANCEL, tidak ada fill virtual."
      : "Limit: target telah tercapai sebelum limit berlaku; CANCEL, tidak ada fill virtual.");
}

/** At the first eligible open, a virtual limit is not admitted when the setup
 * is already beyond SL. After the first bar, an opening gap across SL may
 * reflect a broker fill; mark unknown unless there is a verified prior fill.
 * Never retrospectively cancel a known filled position. */
export function xauPendingOpenInvalidation(signal, bar, observedAt) {
  if (!unfilledGold(signal) || !Number.isFinite(signal.validFrom) ||
      !Number.isFinite(observedAt) || observedAt < bar.time || bar.time >= signal.expiresAt ||
      bar.time !== Math.max(signal.lastEvaluatedAt, signal.validFrom) || !invalidAt(signal, bar.open)) return null;
  if (bar.time === signal.validFrom) return cancel(signal, bar.time,
    bar.closed ? bar.end : signal.lastEvaluatedAt,
    "Limit: pembukaan pertama sudah melewati SL sebelum aktivasi limit virtual; CANCEL, tidak ada fill.");
  return { ...signal, status: "unresolved", resolvedAt: observedAt,
    lastEvaluatedAt: bar.closed ? bar.end : signal.lastEvaluatedAt,
    resolution: "Limit: pending mengalami gap melewati SL. Urutan fill di broker tidak terverifikasi; tidak diklaim TP/SL." };
}

/** Strict, auditable correction of old virtual same-opening SL records only.
 * Need both contiguous M5 observations and the pre-validity close beyond SL.
 * Unprovable historical outcomes remain unchanged. */
export function correctLegacyXauOutcome(signal, m5ByTime) {
  if (signal.market !== "XAUUSD" || signal.mode !== "live" || signal.status !== "sl" ||
      signal.executionTimeframe !== "5m" || signal.outcomeCorrection || ["4.27.0", "4.28.0", "4.29.0", "4.30.0", "4.31.0", "4.32.0", "4.33.0", "4.34.0", "4.35.0", "4.36.0", "4.37.0", "4.38.0", "4.39.0", "4.40.0", "4.40.1", "4.41.0", "4.42.0", "4.43.0", "4.44.0", "4.45.0", "4.46.0", "4.47.0", "4.48.0", "4.49.0", "4.49.1", "4.50.0", "4.51.0", "4.52.0", "4.53.0", "4.53.1", "4.54.0", "4.6", "4.6.1", "4.6.2"].includes(signal.version) ||
      signal.version === "3.0.0" || !Number.isFinite(signal.validFrom) ||
      !(signal.createdAt < signal.validFrom) || signal.filledAt !== signal.validFrom ||
      signal.fillObservedAt !== signal.resolvedAt || signal.resolvedAt !== signal.validFrom + 300 ||
      signal.fillPrice !== signal.entry) return signal;
  const before = m5ByTime.get(signal.validFrom - 300), first = m5ByTime.get(signal.validFrom);
  if (!before?.closed || !first?.closed || before.end !== signal.validFrom || first.end !== signal.resolvedAt ||
      before.end <= signal.createdAt || !invalidAt(signal, before.close) || !invalidAt(signal, first.open)) return signal;
  return { ...cancel(signal, signal.validFrom, signal.lastEvaluatedAt,
    "Koreksi v4.27: close sebelum aktivasi dan open pertama telah melewati SL. Limit virtual belum berlaku; CANCEL. Riwayat asli disimpan."),
    outcomeCorrection: { policy: "xau-preactivation-v4.27", priorStatus: signal.status, priorR: signal.r,
      priorExit: signal.exit, priorFilledAt: signal.filledAt, priorFillObservedAt: signal.fillObservedAt,
      priorFillPrice: signal.fillPrice, priorResolvedAt: signal.resolvedAt, priorResolution: signal.resolution,
      priorAmbiguous: signal.ambiguous, evidence: { preActivationClose: before.close, firstEligibleOpen: first.open, validFrom: signal.validFrom } } };
}
