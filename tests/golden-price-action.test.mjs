import { test } from "node:test";
import assert from "node:assert/strict";
import { goldPriceActionSetups, rejectionPattern } from "../lib/gold-price-action.mjs";

const candle = (index, open, high, low, close) => ({ time: index * 1800, open, high, low, close });
const mirror = bars => bars.map(bar => ({ ...bar, open: 200 - bar.open, high: 200 - bar.low,
  low: 200 - bar.high, close: 200 - bar.close }));

test("candle pattern bodies and wicks are symmetric for BUY and SELL", () => {
  const prior = candle(0, 100.60, 100.80, 100.08, 100.20);
  const hammer = [prior, candle(1, 100.3, 100.65, 99.4, 100.5)];
  const engulfing = [prior, candle(1, 100.19, 100.96, 99.4, 100.85)];
  assert.equal(rejectionPattern(hammer, 1, 1, 1), "Hammer");
  assert.equal(rejectionPattern(mirror(hammer), 1, -1, 1), "Shooting Star");
  assert.equal(rejectionPattern(engulfing, 1, 1, 1), "Bullish Engulfing");
  assert.equal(rejectionPattern(mirror(engulfing), 1, -1, 1), "Bearish Engulfing");
  assert.equal(rejectionPattern(engulfing, 1, -1, 1), null);
  const star = [candle(0, 101.3, 101.5, 100.4, 100.5), candle(1, 100.52, 100.61, 100.26, 100.45),
    candle(2, 100.5, 101.1, 100.39, 101.03)];
  assert.equal(rejectionPattern(star, 2, 1, 1), "Morning Star");
  assert.equal(rejectionPattern(mirror(star), 2, -1, 1), "Evening Star");
});

test("a Hammer produces a zone setup only near a previously confirmed support or demand", () => {
  const bars = Array.from({ length: 19 }, (_, i) => candle(i, 101, 101.4, 100.4, 100.8));
  bars[12] = candle(12, 100.3, 100.65, 99.5, 100.35);
  bars[18] = candle(18, 100.30, 100.65, 99.40, 100.5);
  const [support] = goldPriceActionSetups(bars, 18, 1).filter(setup => setup.method === "zone-rejection");
  assert.ok(support.reasons.includes("SNR support"));
  assert.equal(support.anchor, bars[12].time);
  const [resistance] = goldPriceActionSetups(mirror(bars), 18, 1).filter(setup => setup.method === "zone-rejection");
  assert.ok(resistance.reasons.includes("SNR resistance"));
  bars[12] = bars[11];
  assert.ok(!goldPriceActionSetups(bars, 18, 1).some(setup => setup.method === "zone-rejection"));
});

test("a demand base requires a completed displacement, and a later close through the zone invalidates it", () => {
  const bars = Array.from({ length: 19 }, (_, i) => candle(i, 101, 101.35, 100.5, 100.9));
  bars[12] = candle(12, 100.2, 100.4, 99.9, 100);
  bars[13] = candle(13, 100.1, 102.2, 100.04, 102.1);
  bars[18] = candle(18, 100.6, 100.9, 100.18, 100.8);
  const [buy] = goldPriceActionSetups(bars, 18, 1).filter(setup => setup.method === "zone-rejection");
  assert.ok(buy.reasons.includes("SND demand"));
  const [sell] = goldPriceActionSetups(mirror(bars), 18, 1).filter(setup => setup.method === "zone-rejection");
  assert.ok(sell.reasons.includes("SND supply"));
  bars[15] = candle(15, 100.6, 100.7, 99.55, 99.65);
  assert.ok(!goldPriceActionSetups(bars, 18, 1).some(setup => setup.reasons.includes("SND demand")));
});

test("a sweep only qualifies as SMC after a later candle breaks micro structure", () => {
  const bars = Array.from({ length: 19 }, (_, i) => candle(i, 100.1, 100.3, 99.9, 100.15));
  bars[12] = candle(12, 100.1, 100.34, 99.4, 100.07);
  bars[16] = candle(16, 100.0, 100.08, 99.9, 100.04);
  bars[17] = candle(17, 99.66, 100.25, 99.1, 99.71);
  bars[18] = candle(18, 100.36, 101.08, 100.23, 100.98);
  assert.ok(!goldPriceActionSetups(bars, 17, 1).some(setup => setup.method === "smc-sweep"));
  const [smc] = goldPriceActionSetups(bars, 18, 1).filter(setup => setup.method === "smc-sweep");
  assert.equal(smc.anchor, bars[17].time);
  assert.ok(smc.reasons.includes("BOS mikro searah setelah reclaim"));
  assert.ok(smc.reasons.includes("Retest area FVG"));
  assert.ok(goldPriceActionSetups(mirror(bars), 18, 1).some(setup => setup.method === "smc-sweep" && setup.direction === -1));
  bars[18].close = 100.27;
  assert.ok(!goldPriceActionSetups(bars, 18, 1).some(setup => setup.method === "smc-sweep"));
});
