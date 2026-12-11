const DAY = 24 * 3600;
const WIB_OFFSET = 7 * 3600;
const PAUSE_LENGTH = 7 * 3600;

const midnightWib = at => Math.floor((at + WIB_OFFSET) / DAY) * DAY - WIB_OFFSET;

export function goldQuietHoursAt(at) {
  if (!Number.isFinite(at)) return null;
  const from = midnightWib(at);
  const until = from + PAUSE_LENGTH;
  return at < until ? { from, until } : null;
}

// The last instant is included so an activation at precisely midnight is blocked.
export function goldQuietHoursCutoff(from, to) {
  if (!Number.isFinite(from) || !Number.isFinite(to) || to < from) return null;
  const cutoff = goldQuietHoursAt(from) ? from : midnightWib(from) + DAY;
  return cutoff <= to ? cutoff : null;
}

export function pauseGoldPending(signal, at, bar) {
  if (signal.status !== "pending") return null;
  const from = Math.max(signal.createdAt, signal.lastEvaluatedAt);
  const cutoff = goldQuietHoursCutoff(from, at);
  if (cutoff === null || cutoff >= signal.expiresAt) return null;
  const exposureStart = Math.max(from, signal.validFrom ?? signal.createdAt);
  const tick = signal.tick ?? 0;
  const touched = bar && (signal.side === "buy" ? bar.low <= signal.entry - tick : bar.high >= signal.entry + tick);
  const unknownFill = !signal.reverseAtActivation && cutoff > exposureStart &&
    (!bar || bar.time > exposureStart || touched);
  return {
    ...signal, status: unknownFill ? "unresolved" : "cancelled",
    resolvedAt: cutoff, lastEvaluatedAt: at, ...(unknownFill ? {} : { cancelledAt: cutoff }),
    resolution: unknownFill
      ? "Jeda XAUUSD 00.00–07.00 WIB. Data sebelum jeda belum memastikan apakah limit terisi."
      : "Pemicu entry dihentikan saat jeda XAUUSD 00.00–07.00 WIB.",
  };
}
