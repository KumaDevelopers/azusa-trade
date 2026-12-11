import { nonGoldProtectedMarket } from "./golden-nongold-protection.mjs";
export const GOLD_TRAILING_STEPS = Object.freeze([
  { progress: .70, lock: 0 },
  { progress: .80, lock: .50 },
  { progress: .90, lock: .70 },
  { progress: .95, lock: .80 },
]);

export function effectiveGoldenStop(signal) {
  const trail = signal.trailingStop?.price;
  const side = signal.side === "buy" ? 1 : -1;
  return ((signal.profitProtection === true && signal.market === "XAUUSD") ||
    (signal.nonGoldProtection === true && nonGoldProtectedMarket(signal.market))) &&
    Number.isFinite(trail) && side * (trail - signal.entry) > 0 &&
    side * (signal.tp - trail) > 0 ? trail : signal.sl;
}

export function updateGoldTrailingStop(signal, bar, openTime, end) {
  // Coarse LIVE bars can resolve existing stops, but tightening requires
  // a closed M1/M5 observation. SIM uses the configured OHLC execution path.
  if (!signal.profitProtection || signal.market !== "XAUUSD" || signal.status !== "active" ||
      (Number.isFinite(signal.profitProtectionFrom) && end <= signal.profitProtectionFrom) ||
      (signal.mode === "live" && ![60, 300].includes(end - openTime))) return signal;
  const direction = signal.side === "buy" ? 1 : -1;
  const targetDistance = direction * (signal.tp - signal.entry);
  const tick = signal.tick;
  if (!(targetDistance > 0 && tick > 0)) return signal;
  const progress = direction * (bar.close - signal.entry) / targetDistance;
  const step = GOLD_TRAILING_STEPS.findLast(row => progress + 1e-9 >= row.progress);
  if (!step) return signal;
  const { spread = 0, commission = 0, slippage = 0 } = signal.costs ?? {};
  const floor = spread + commission + slippage + tick;
  const locked = Math.max(floor, step.lock * targetDistance);
  const stop = direction * Math.ceil((direction * signal.entry + locked) / tick - 1e-8) * tick;
  // Every replacement is tighter, safely on the other side of the current
  // close, and becomes effective only on the following execution interval.
  if (direction * (stop - effectiveGoldenStop(signal)) < tick / 2 ||
      direction * (bar.close - stop) < tick / 2 || direction * (signal.tp - stop) < tick / 2) return signal;
  signal.trailingStop = {
    price: Number(stop.toFixed(8)),
    from: signal.trailingStop?.from ?? end,
    updatedAt: end,
    step: step.progress,
  };
  return signal;
}
