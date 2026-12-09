/** Closed-candle entry validation. These rules inspect only the supplied
 * decision prefix; they do not read outcomes or change published levels. */
const directionLow = (bar, side) => side === 1 ? bar.low : -bar.high;
const directionHigh = (bar, side) => side === 1 ? bar.high : -bar.low;
const contiguousClosed = bars => bars.every((bar, index) => bar.closed === true &&
  Number.isFinite(bar.end) && bar.end > bar.time && (!index || bar.time === bars[index - 1].end));
const STRUCTURE_RETEST = 'structure-retest';

/** A local break is a proposal, not a completed retest. Publish a fresh limit
 * only after a later closed candle tests the broken level and price resumes.
 * The stop anchor is an observed extreme of the break/retest structure.
 * Existing engine risk, fee and target gates still apply to the returned plan. */
export function confirmedStructureRetests(bars, values, index) {
  const bar = bars[index], feature = values[index], atr = values[index - 1]?.atr;
  if (index < 54 || !bar || !(atr > 0) || !feature?.trend || feature.efficiency < .25) return [];
  const side = feature.trend;
  if (side !== 1 && side !== -1) return [];
  const stretch = side * (bar.close - feature.fast);
  if (!Number.isFinite(stretch) || stretch <= 0 || stretch > atr * 2) return [];
  const range = bar.high - bar.low;
  if (!(range >= atr * .30 && range <= atr * 2.2) ||
      side * (bar.close - bar.open) < atr * .12 ||
      side * bar.close - directionLow(bar, side) < range * .65 ||
      side * (bar.close - bars[index - 1].close) < atr * .08) return [];

  // Search newest break first. The break itself must precede this decision;
  // future bars appended to the input cannot complete an earlier retest.
  for (let brokenAt = index - 1; brokenAt >= index - 4; brokenAt--) {
    const breakout = bars[brokenAt], breakoutFeature = values[brokenAt];
    const breakoutATR = values[brokenAt - 1]?.atr;
    const window = bars.slice(brokenAt - 5, index + 1);
    if (!(breakoutATR > 0) || !contiguousClosed(window) ||
        breakoutFeature?.trend !== side || breakoutFeature.efficiency < .25) continue;
    if (window.some((candle, offset) => candle.high - candle.low >
        (values[brokenAt - 6 + offset]?.atr ?? 0) * 2.8)) continue;

    const before = bars.slice(brokenAt - 5, brokenAt);
    const pullback = before.slice(1).some((candle, offset) =>
      side * (candle.close - before[offset].close) < -breakoutATR * .12);
    if (!pullback) continue;
    const level = Math.max(...bars.slice(brokenAt - 2, brokenAt).map(candle => directionHigh(candle, side)));
    const breakDistance = side * breakout.close - level;
    if (breakDistance < breakoutATR * .15 || breakDistance > breakoutATR * 1.2 ||
        side * (breakout.close - breakout.open) < breakoutATR * .35) continue;

    const after = bars.slice(brokenAt + 1, index + 1);
    // Holding means every intervening CLOSE stays outside the old level.
    // A wick may test it by at most 0.35 ATR; a deep re-entry invalidates the break.
    if (after.some(candle => side * candle.close < level ||
        directionLow(candle, side) < level - breakoutATR * .35)) continue;
    const tested = after.find(candle => directionLow(candle, side) <= level + breakoutATR * .20);
    if (!tested || side * bar.close < level + breakoutATR * .12 ||
        side * bar.close - level > atr * 1.2) continue;

    const entry = level + breakoutATR * .04;
    const structure = Math.min(...bars.slice(brokenAt, index + 1).map(candle => directionLow(candle, side)));
    if (side * bar.close - entry < atr * .10 || entry - structure < atr * .10 ||
        entry - structure > atr * 2.2) continue;
    return [{
      method: STRUCTURE_RETEST, direction: side, entry: side * entry,
      structure: side * structure, anchor: breakout.time, patternQuality: 9,
      priceAction: { brokenLevel: side * level, breakoutClosedAt: breakout.end, retestClosedAt: tested.end, confirmationClosedAt: bar.end },
      reasons: ['Break struktur sudah ditutup sebelum retest',
        'Retest berikutnya bertahan di luar level dan close melanjutkan arah',
        'Limit baru pada level teruji; SL di luar struktur aktual'],
    }];
  }
  return [];
}

/** The newer swing continuation routes claim a pullback into value. A source
 * close over 2 ATR beyond EMA20 is a late continuation, even if an older candle
 * inside the short lookback happened to move against the trend. This gate is
 * intentionally limited to those pullback routes; sweeps, range entries and
 * independently confirmed channel breaks have different structures. */
export function continuationQualityIssue({ bars, values, index, side, method }) {
  if (!['gold-swing-structure', 'gold-swing-trigger'].includes(method)) return null;
  const bar = bars[index], feature = values[index], atr = values[index - 1]?.atr;
  if (!bar || !(atr > 0) || !Number.isFinite(feature?.fast)) return 'Gold: struktur pullback belum siap.';
  if (side * (bar.close - feature.fast) > atr * 2) {
    return 'Gold: close kelanjutan sudah lebih dari 2 ATR dari EMA20; tunggu pullback baru.';
  }
  return null;
}
