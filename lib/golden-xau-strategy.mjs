// XAUUSD decisions use only candles closed at the source decision time.
// A method supplies a location and a trigger. ATR, HTF, news and execution
// checks in the engine apply to each proposal before a limit can be issued.
import { GOLD_MULTI_METHODS, goldCandleTrigger, goldMultiSetups } from './golden-xau-confluence.mjs';
import { GOLD_SNR_BREAK, GOLD_SNR_FLIP, goldSNRSetups } from './golden-xau-snr.mjs';

export const GOLD_STRATEGY_FRAMES = Object.freeze(['5m', '15m', '30m', '1h']);
export const GOLD_AUCTION_METHODS = Object.freeze({
  fvg: 'gold-fvg-retest',
  range: 'gold-tested-range',
  trend: 'gold-trend-retest',
  micro: 'gold-local-trend-pullback',
});
const auctionMethods = Object.values(GOLD_AUCTION_METHODS);
export const GOLD_RECOVERY_RETEST = "gold-recovery-retest-v443";
export const goldAuctionMethod = method => auctionMethods.includes(method) || method === GOLD_RECOVERY_RETEST;
const low = (bar, side) => side === 1 ? bar.low : -bar.high;
const high = (bar, side) => side === 1 ? bar.high : -bar.low;
const min = (bars, side) => Math.min(...bars.map(bar => low(bar, side)));
const max = (bars, side) => Math.max(...bars.map(bar => high(bar, side)));
const contiguous = bars => bars.every((bar, index) => bar.closed === true &&
  (!index || bar.time === bars[index - 1].end));

function auctionSetups(bars, values, index) {
  const recent = bars.slice(index - 23, index + 1);
  const atr = values[index - 1].atr;
  if (recent.length !== 24 || !contiguous(recent) || !(atr > 0)) return [];
  const bar = bars[index], prev = bars[index - 1], out = [];
  if (recent.slice(-3).some(candle => candle.high - candle.low > 2.5 * atr)) return [];
  for (const side of [1, -1]) {
    const close = side * bar.close, body = side * (bar.close - bar.open);
    const range = bar.high - bar.low;
    if (range < .18 * atr || close - low(bar, side) < .62 * range || close < side * prev.close + .06 * atr) continue;
    const pattern = goldCandleTrigger(bars, index, side, atr);
    // A body closing through the previous candle in the setup direction can
    // confirm the retest even if it does not have a named candle shape.
    const followThrough = body >= .16 * atr && close > side * prev.open + .04 * atr;
    if (!pattern && !followThrough) continue;
    const tested = Math.min(low(bar, side), low(prev, side));
    const add = (method, level, invalidation, anchor, reason, detail = {}, rangeRoof) => {
      const entry = Math.min(close - .15 * atr, level + .36 * atr, Math.max(level + .08 * atr, close - .48 * atr));
      if (close - entry > 1.0 * atr || entry - invalidation < .12 * atr ||
          entry - invalidation > 1.35 * atr || close - level > 1.35 * atr) return;
      out.push({ method, direction: side, entry: side * entry, structure: side * invalidation,
        anchor: bars[anchor].time, patternQuality: pattern ? 13 : 11,
        ...(Number.isFinite(rangeRoof) ? { rangeRoof: side * rangeRoof } : {}),
        priceAction: { level: side * level, pivot: side * invalidation, confirmationClosedAt: bar.end,
          ...(pattern ? { pattern } : {}), ...detail },
        reasons: [reason, pattern || 'Close konfirmasi melewati body sebelumnya',
          'Limit di area retest, SL di luar invalidasi'] });
    };

    // SMC: displacement breaks structure and leaves a real three-candle
    // imbalance. A closed rejection of its first return is the trigger.
    for (let end = index - 2; end >= index - 11; end--) {
      const bottom = high(bars[end - 2], side), top = low(bars[end], side);
      const impulse = bars[end - 1], broken = max(bars.slice(end - 8, end - 1), side);
      if (top - bottom < .10 * atr || side * (impulse.close - impulse.open) < .5 * atr ||
          side * impulse.close <= broken + .08 * atr) continue;
      if (tested > top + .18 * atr || tested < bottom - .12 * atr || close < top + .08 * atr ||
          bars.slice(end + 1, index - 1).some(candle => low(candle, side) <= top)) continue;
      add(GOLD_AUCTION_METHODS.fvg, (top + bottom) / 2, Math.min(tested, bottom), end,
        'SMC/FVG: break struktur pada close dan retest pertama imbalance',
        { fvg: side * (top + bottom) / 2, bos: side * broken, displacementClosedAt: impulse.end });
      break;
    }

    // Range rotation uses both boundaries, two separate touches and a
    // close back inside. Impulsive one-sided legs cannot establish a range.
    const auction = recent.slice(0, -2);
    const floor = min(auction, side), roof = max(auction, side), width = roof - floor;
    const first = auction.findIndex(candle => low(candle, side) < floor + .24 * atr);
    const repeated = auction.slice(first + 3).some(candle => low(candle, side) < floor + .24 * atr);
    if (repeated && width >= 2.4 * atr && width <= 6.0 * atr &&
        values[index - 1].efficiency <= .38 && tested >= floor - .4 * atr &&
        tested <= floor + .26 * atr && close >= floor + .18 * atr &&
        close <= floor + .3 * width) {
      add(GOLD_AUCTION_METHODS.range, floor, Math.min(tested, floor - .08 * atr),
        index - 1, 'Trend/Range: dua sentuhan batas dan close kembali ke dalam range',
        { touches: 2 }, roof);
    }

    // Trend: a healthy directional leg, a recognizable pullback, and
    // directional follow-through near that pullback before placing a limit.
    const leg = side * (bars[index - 3].close - bars[index - 12].close);
    const pullback = min(bars.slice(index - 2, index + 1), side);
    const priorHigh = max(bars.slice(index - 8, index - 2), side);
    const fast = side * values[index - 1].fast;
    // A short, orderly pause in a directional trend may not reach EMA20.
    // Use the local rising support/falling resistance as the invalidation.
    const shortLeg = bars.slice(index - 7, index - 2);
    const nearTrendSide = side * (prev.close - bars[index - 2].close);
    const nearRoof = max(shortLeg, side);
    const localFloor = min(bars.slice(index - 2, index + 1), side);
    const previousFloor = min(shortLeg, side);
    const directionalPath = side * (bars[index - 3].close - bars[index - 8].close);
    if (values[index - 1].trend === side && directionalPath >= .85 * atr &&
        nearTrendSide < -.10 * atr && localFloor > previousFloor + .12 * atr &&
        nearRoof - localFloor >= .50 * atr && nearRoof - localFloor <= 1.7 * atr &&
        close >= side * prev.open + .06 * atr && close > fast && close <= nearRoof + .30 * atr) {
      const level = Math.min(close - .17 * atr, Math.max(localFloor + .18 * atr, side * prev.close));
      add(GOLD_AUCTION_METHODS.micro, level, localFloor, index - 1,
        'Trend: koreksi pendek membentuk struktur lebih tinggi/rendah sebelum close searah');
    }
    if (values[index - 1].trend === side && leg >= 1.1 * atr &&
        priorHigh - pullback >= .8 * atr && priorHigh - pullback <= 2.8 * atr &&
        pullback >= fast - .55 * atr && close >= fast - .05 * atr &&
        close <= priorHigh + .08 * atr) {
      const level = Math.max(pullback + .18 * atr, Math.min(fast, close - .2 * atr));
      add(GOLD_AUCTION_METHODS.trend, level, pullback, index - 1,
        'Trend: pullback ke area EMA dan close kembali searah leg');
    }
  }
  return out;
}

export function goldStrategySetups(frame, bars, values, index, includeMulti = true) {
  if (!GOLD_STRATEGY_FRAMES.includes(frame) || index < 54) return [];
  const multi = includeMulti ? goldMultiSetups(frame, bars, values, index, true) : [];
  return [...goldSNRSetups(frame, bars, values, index, true), ...multi, ...auctionSetups(bars, values, index)];
}

// Fresh opposing structural breaks matter more than a lagging average.
// Range reversals require a reclaim that survives the short opposing leg.
export function goldStrategyMomentumIssue({ bars, values, index, side, htf, range, level, method, entry, target }) {
  const atr = values[index - 1]?.atr;
  const recent = bars.slice(index - 5, index + 1);
  if (!(atr > 0) || recent.length !== 6 || !contiguous(recent)) return 'Gold: konteks momentum belum lengkap.';
  const bar = bars[index];
  const pressure = side * (bar.close - recent[0].close) / atr;
  const shortPressure = side * (bar.close - recent[2].close) / atr;
  const primary = htf[0];
  const current = values[index];
  const band = bars.slice(index - 19, index + 1);
  const floor = min(band, side), roof = max(band, side);
  const inBand = (side * bar.close - floor) / (roof - floor);
  const extension = side * (bar.close - current.fast) / atr;
  const depth = side * (bar.close - entry) / atr;
  const room = side * (target - bar.close) / atr;
  // A shallow fill after an impulse must have room before the next known
  // high/low. A directional trend signal after a retest must still be near
  // the structure supporting its invalidation, not far above value.
  if (!range && extension > 1.35 && inBand >= .85 && shortPressure > 1.1 && room >= 1.50)
    return 'Gold: continuation sudah jauh dari area nilai; tunggu pullback.';
  if (method === GOLD_MULTI_METHODS[4] && primary?.trend === -side && primary.efficiency >= .30 &&
      htf.slice(1).some(frame => frame.structureSide === -side))
    return 'Gold: break awal melawan trend utama dan struktur timeframe berikutnya.';
  if (method === GOLD_SNR_BREAK && !htf.some(frame => frame.trend === side || frame.structureSide === side))
    return 'Gold: break awal SNR belum didukung struktur atau tren timeframe atas.';
  if (range && Number.isFinite(level) && inBand > .60 && side * (bar.close - level) > .70 * atr)
    return 'Gold: setup pantulan sudah melewati area masuk di batas range.';
  if (range && inBand > .30 && shortPressure < -.45 && depth < .45)
    return 'Gold: reversal dangkal di tengah range belum memiliki follow-through.';
  if (inBand > .85 && extension > 1.25 && depth > .40 && pressure > .85 && room > 1.4 &&
      method === GOLD_MULTI_METHODS[0])
    return 'Gold: target retest SND menembus ekstensi yang belum dikonfirmasi.';
  if (Number.isFinite(level) && side * (bar.close - level) < -.18 * atr)
    return 'Gold: close terakhir tidak mempertahankan level retest.';
  if (primary?.trend === -side && primary.efficiency >= .30 &&
      (primary.recentStructureSide ?? primary.structureSide) === -side)
    return 'Gold: trend dan break struktur HTF terbaru masih berlawanan.';
  if (method === GOLD_SNR_FLIP && inBand > .28 && inBand < .60 && pressure < -.60 && shortPressure < .2)
    return 'Gold: flip di tengah range perlu dorongan baru setelah retest.';
  if (range && pressure < -1.30 && shortPressure < -.55)
    return 'Gold: belum ada follow-through untuk membalikkan impuls lawan.';
  if (!range && inBand > .28 && current.trend === -side && shortPressure < -.35)
    return 'Gold: tren lokal berlawanan dan belum reclaim.';
  return null;
}

// Additional trades must use a different level. Adding while an existing
// position is near or below its entry doubles essentially the same risk.
export function goldStackingIssue(existing, signal, close) {
  const side = signal.side === 'buy' ? 1 : -1;
  return existing.some(prior => prior.status === 'active' && prior.side === signal.side &&
    (side * (close - prior.entry) < prior.riskWithCosts || side * (signal.sl - prior.entry) <= 0))
    ? 'Gold: setup tambahan belum punya invalidasi terpisah dari posisi aktif.' : null;
}

/** A separate recovery route: an established opposite leg, a confirmed close
 * through local structure, and a later higher-low/lower-high retest. This is
 * intentionally symmetric and does not use the direction of a prior signal. */
export function goldRecoverySetups(frame, bars, values, index) {
  if (!["5m", "15m", "30m"].includes(frame) || index < 54) return [];
  const atr = values[index - 1]?.atr, b = bars[index];
  if (!(atr > 0) || !contiguous(bars.slice(index - 15, index + 1))) return [];
  const out = [];
  for (const side of [1, -1]) {
    const c = side * b.close;
    if (side * (b.close - b.open) < .12*atr || c - low(b,side) < .60*(b.high-b.low)) continue;
    for (let j=index-2; j>=index-5; j--) {
      const base = bars.slice(j-5,j), earlier = bars.slice(j-10,j-5), impulse = bars[j];
      const level = max(base, side), floor = min(base, side), close = side*impulse.close;
      // Price first traded against the recovery direction, then broke a
      // local ceiling on a closed directional body (not a wick).
      if (side*(base.at(-1).close-earlier[0].close) > -.45*atr ||
          close <= level+.10*atr || side*(impulse.close-impulse.open) < .35*atr ||
          impulse.high-impulse.low > 2.5*atr) continue;
      const pullback = bars.slice(j+1,index+1), tested = min(pullback, side);
      if (tested < level-.25*atr || tested > level+.35*atr || tested < floor+.35*atr ||
          pullback.some(x=>side*x.close<level-.08*atr) || c<level+.18*atr || c>level+1.2*atr ||
          c<side*bars[index-1].close+.06*atr) continue;
      const entry = Math.min(c-.15*atr,Math.max(level+.12*atr,tested+.18*atr));
      const stopAnchor = Math.min(tested,level-.08*atr);
      if (entry-stopAnchor<.12*atr || entry-stopAnchor>1.1*atr) continue;
      out.push({method:GOLD_RECOVERY_RETEST,direction:side,entry:side*entry,structure:side*stopAnchor,
        anchor:impulse.time,patternQuality:13,priceAction:{level:side*level,pivot:side*stopAnchor,bos:side*level,breakClosedAt:impulse.end,confirmationClosedAt:b.end},
        reasons:["Recovery: break struktur berlawanan setelah leg lama", "Retest terpisah membentuk higher low/lower high dan close kembali searah", "Limit setelah konfirmasi; SL di luar retest"]});
      break;
    }
  }
  return out;
}
