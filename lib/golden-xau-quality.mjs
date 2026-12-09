/** XAU quality gates use only closed source candles at the decision index. */
export const XAU_M5_MIN_NET_RR = 1.30;
export const XAU_M5_SWEEP_REWARD_R = 1.65;

export function xauQualityIssue({ frame, bars, index, side, atr, rangeRoute, method, htf = [] }) {
  if (!["5m", "15m", "30m", "1h"].includes(frame) || index < 3 || !(atr > 0)) return null;
  const bar = bars[index], prior = bars[index - 3];
  // No inference across a missing source candle or session gap.
  for (let i = index - 2; i <= index; i++) if (bars[i - 1].end !== bars[i].time) return null;
  const body = side * (bar.close - bar.open) / atr;
  const pressure = side * (bar.close - prior.close) / atr;
  const supported = htf.some(h => h.status === "confirmed" && (h.trend === side || h.structureSide === side));
  const range = (bar.high - bar.low) / atr;
  // A single large reversal bar does not establish that a strong three-bar
  // opposing auction is over. Require directional follow-through before
  // allowing the next closed-bar setup to fade that impulse.
  if (frame !== "5m" && rangeRoute && pressure <= -1.8 && side*(bars[index-1].close-bars[index-2].close)<0) {
    return "XAU: impuls lawan masih dominan; tunggu follow-through reclaim sebelum reversal.";
  }
  if (rangeRoute && pressure <= -1.5 && body < .45) {
    return "XAU: tekanan tiga candle masih berlawanan; reclaim terlalu lemah untuk limit reversal.";
  }
  if (range >= 2.5 && !supported) {
    return "XAU: candle ekstrem tanpa dukungan HTF; tunggu struktur baru setelah volatilitas.";
  }
  if (frame === "5m" && method === "gold-m5-sweep" && body < .25 && pressure <= -1) {
    return "XAU M5: sweep melawan momentum tanpa body reclaim yang memadai.";
  }
  return null;
}
