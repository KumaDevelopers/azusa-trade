// XAUUSD setups use only candles at or before the candidate's closed M30 candle.
const low = (candle, direction) => direction === 1 ? candle.low : -candle.high;
const high = (candle, direction) => direction === 1 ? candle.high : -candle.low;
const top = (bars, start, end, direction) => Math.max(...bars.slice(start, end).map(candle => high(candle, direction)));

export function rejectionPattern(bars, index, direction, atr) {
  const candle = bars[index], previous = bars[index - 1], first = bars[index - 2];
  if (!candle || !previous || !(atr > 0)) return null;
  const open = direction * candle.open, close = direction * candle.close;
  const lo = low(candle, direction), hi = high(candle, direction);
  const body = close - open, range = hi - lo, wick = open - lo;
  if (range < atr * .45 || range > atr * 2.6 || body < atr * .08 || close - lo < range * .65) return null;
  const priorOpen = direction * previous.open, priorClose = direction * previous.close;
  const priorBody = priorOpen - priorClose;

  if (priorBody >= atr * .15 && body >= atr * .32 &&
    open <= priorClose + atr * .06 && close >= priorOpen + atr * .025) {
    return direction === 1 ? "Bullish Engulfing" : "Bearish Engulfing";
  }
  if (first && direction * (first.open - first.close) >= atr * .4 &&
    Math.abs(previous.close - previous.open) <= atr * .22 &&
    low(previous, direction) <= low(first, direction) + atr * .10 && body >= atr * .38 &&
    close >= direction * (first.open + first.close) / 2 + atr * .04) {
    return direction === 1 ? "Morning Star" : "Evening Star";
  }
  if (wick >= body * 2 && wick >= atr * .25 && hi - close <= range * .15) {
    return direction === 1 ? "Hammer" : "Shooting Star";
  }
  return null;
}

function confirmedPivots(bars, index, direction) {
  const levels = [];
  for (let i = Math.max(2, index - 42); i + 2 < index; i++) {
    const value = low(bars[i], direction);
    if (value < low(bars[i - 1], direction) && value <= low(bars[i - 2], direction) &&
      value < low(bars[i + 1], direction) && value <= low(bars[i + 2], direction)) levels.push({ index: i, value });
  }
  return levels;
}

function findZones(bars, index, direction, atr, pivots) {
  const zones = pivots.map(pivot => ({ from: pivot.index + 2, anchor: pivot.index, floor: pivot.value - atr * .10,
    roof: pivot.value + atr * .20, kind: direction === 1 ? "SNR support" : "SNR resistance" }));
  for (let i = Math.max(5, index - 28); i < index; i++) {
    const impulse = bars[i], base = bars[i - 1];
    const decisive = direction * (impulse.close - impulse.open) >= atr * .80 &&
      direction * impulse.close > top(bars, i - 4, i, direction) + atr * .08;
    if (!decisive || direction * (base.close - base.open) > atr * .10 ||
      base.high - base.low > atr * 1.45) continue;
    zones.push({ from: i, anchor: i - 1, floor: low(base, direction), roof: direction * base.open,
      kind: direction === 1 ? "SND demand" : "SND supply" });
  }
  return zones.filter(zone => bars.slice(zone.from + 1, index).every(candle => direction * candle.close >= zone.floor - atr * .12));
}

function fairValueGap(bars, index, direction, atr, around) {
  for (let i = index; i >= index - 2; i--) {
    const distal = high(bars[i - 2], direction), proximal = low(bars[i], direction);
    if (proximal - distal < atr * .12 ||
      bars.slice(i + 1, index + 1).some(candle => low(candle, direction) <= distal)) continue;
    const midpoint = (distal + proximal) / 2;
    if (Math.abs(midpoint - around) <= atr * .35) return midpoint;
  }
  return null;
}

export function goldPriceActionSetups(bars, index, atr) {
  if (index < 12 || !(atr > 0)) return [];
  const candle = bars[index], output = [];
  for (const direction of [1, -1]) {
    const pivots = confirmedPivots(bars, index, direction);
    const pattern = rejectionPattern(bars, index, direction, atr);
    const close = direction * candle.close;
    const extreme = low(candle, direction);
    const body = direction * (candle.close - candle.open);
    const zones = pattern ? findZones(bars, index, direction, atr, pivots).filter(zone =>
      extreme >= zone.floor - atr * .28 && extreme <= zone.roof + atr * .10 &&
      close > zone.roof + atr * .10) : [];
    const zone = zones.sort((a, b) => Math.abs(extreme - a.roof) - Math.abs(extreme - b.roof) || b.from - a.from)[0];
    if (zone) {
      const entry = Math.min(close - atr * .18, Math.max(zone.roof, extreme + (close - extreme) * .40));
      output.push({ method: "zone-rejection", direction, entry: direction * entry,
        structure: direction * Math.min(extreme, zone.floor), anchor: bars[zone.anchor].time, patternQuality: 6,
        priceAction: { zone: { kind: zone.kind, low: direction === 1 ? zone.floor : -zone.roof,
          high: direction === 1 ? zone.roof : -zone.floor } },
        reasons: [pattern, zone.kind, "Close keluar dari zona"] });
    }

    const range = candle.high - candle.low;
    const micro = top(bars, index - 2, index, direction);
    if (body < atr * .35 || range > atr * 2.6 || close - extreme < range * .67 ||
      close < micro + atr * .04) continue;
    for (let i = index - 1; i >= index - 3; i--) {
      const sweep = bars[i];
      const swept = pivots.filter(pivot => pivot.index + 2 < i && low(sweep, direction) < pivot.value - atr * .07 &&
        direction * sweep.close > pivot.value + atr * .04 &&
        bars.slice(pivot.index + 3, i).every(bar => low(bar, direction) >= pivot.value - atr * .06))
        .sort((a, b) => b.index - a.index)[0];
      if (!swept) continue;
      const invalidation = Math.min(...bars.slice(i, index + 1).map(bar => low(bar, direction)));
      if (invalidation < low(sweep, direction) || close - invalidation > atr * 2.6) continue;
      const retestLevel = Math.max(swept.value + atr * .08, direction * candle.open + body * .15);
      const gap = fairValueGap(bars, index, direction, atr, retestLevel);
      const entry = Math.min(close - atr * .18, gap ?? retestLevel);
      output.push({ method: "smc-sweep", direction, entry: direction * entry, structure: direction * invalidation,
        anchor: sweep.time, patternQuality: 6, priceAction: { sweep: direction * swept.value,
          bos: direction * micro, ...(gap === null ? {} : { fvg: direction * gap }) },
        reasons: ["SMC liquidity sweep", "BOS mikro searah setelah reclaim",
          ...(gap === null ? [] : ["Retest area FVG"]), ...(pattern ? [pattern] : [])] });
      break;
    }
  }
  return output;
}
