import { test } from "node:test";
import assert from "node:assert/strict";
import { applyDollarTrend, measureDollarTrend } from "../lib/dollar-context.mjs";

const HOUR = 3600, now = 1796702405;
const end = now - 5;
const calendar = {
  allowNewSignals: true, blocked: false, assetBias: 0, usdBias: 0, bias: "neutral", reason: "Kalender siap.",
};
function makeBars(direction, increment = .04) {
  return Array.from({ length: 30 }, (_, i) => ({
    time: end - (30 - i) * HOUR, end: end - (29 - i) * HOUR,
    close: 105 + i * increment * direction, closed: true,
  }));
}
test("closed DXY H1 candles route stronger USD to SELL and weaker USD to BUY", () => {
  const strong = measureDollarTrend(makeBars(1), now);
  assert.equal(strong.direction, 1);
  assert.equal(applyDollarTrend(calendar, strong, now).bias, "bearish");
  const weak = measureDollarTrend(makeBars(-1), now);
  assert.equal(weak.direction, -1);
  assert.equal(applyDollarTrend(calendar, weak, now).bias, "bullish");
  assert.equal(measureDollarTrend(makeBars(0), now).direction, 0);
});

test("moderate USD movement gives a priority without overriding a neutral calendar", () => {
  const moderate = measureDollarTrend(makeBars(1, .027), now);
  assert.equal(moderate.direction, 1);
  const context = applyDollarTrend(calendar, moderate, now);
  assert.equal(context.preferredSide, "sell");
  assert.equal(context.bias, "neutral");
  assert.equal(context.allowNewSignals, true);
});

test("DXY does not lift a calendar blackout and conflicting observations leave no bias to trade", () => {
  const strong = measureDollarTrend(makeBars(1), now);
  const blocked = { ...calendar, blocked: true, allowNewSignals: false, reason: "Blok CPI" };
  assert.equal(applyDollarTrend(blocked, strong, now).reason, "Blok CPI");
  const clash = applyDollarTrend({ ...calendar, bias: "bullish", usdBias: -1, assetBias: 1 }, strong, now);
  assert.equal(clash.bias, "mixed");
  assert.equal(clash.allowNewSignals, false);
  assert.equal(clash.status, "dollar_news_conflict");
  assert.equal(applyDollarTrend({ ...calendar, bias: "bearish", assetBias: -1 }, strong, now).blocked, false);
});

test("missing, future, stale, and noncontiguous DXY data do not add direction", () => {
  const bars = makeBars(1);
  const strong = measureDollarTrend(bars, now);
  assert.equal(applyDollarTrend(calendar, strong, now - 1).dollarTrend, null);
  assert.equal(applyDollarTrend(calendar, strong, strong.expiresAt).dollarTrend, null);
  assert.equal(applyDollarTrend({ ...calendar, bias: "bearish" }, undefined, now).bias, "bearish");
  assert.equal(measureDollarTrend(bars.filter((bar, i) => i !== 27), now).status, "unavailable");
  const future = { time: end, end: end + HOUR, close: 500, closed: true };
  assert.deepEqual(measureDollarTrend([...bars, future], now), strong);
});
