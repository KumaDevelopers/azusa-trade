import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { evaluateGoldenSignals } from "../lib/golden-engine.mjs";
import { goldQuietHoursAt, goldQuietHoursCutoff } from "../lib/golden-quiet-hours.mjs";

const midnight = Date.parse("2026-12-11T00:00:00+07:00") / 1000;
const reopening = midnight + 7 * 3600;
test("XAUUSD pause repeats every WIB day and includes 00:00 but excludes 07:00", () => {
  assert.equal(goldQuietHoursAt(midnight - 1), null);
  assert.deepEqual(goldQuietHoursAt(midnight), { from: midnight, until: reopening });
  assert.equal(goldQuietHoursAt(reopening - 1).until, reopening);
  assert.equal(goldQuietHoursAt(reopening), null);
  assert.equal(goldQuietHoursAt(midnight + 86400).from, midnight + 86400);
  assert.equal(goldQuietHoursCutoff(midnight - 60, midnight), midnight);
  assert.equal(goldQuietHoursCutoff(reopening, reopening + 1), null);
});

const fixture = JSON.parse(readFileSync(new URL("./fixtures/xau-snr-dec09.json", import.meta.url)));
const latest = 1796798405;

for (const mode of ["live", "technical-replay"]) {
  test(`native ${mode} XAUUSD blocks publication in quiet hours and resumes after 07:00 WIB`, () => {
    const run = (hoursBack, quietHours) => {
      const shift = hoursBack * 3600;
      const asOf = latest - shift;
      const frames = Object.fromEntries(Object.entries(fixture.frames).map(([frame, bars]) =>
        [frame, bars.map(bar => ({ ...bar, time: bar.time - shift, end: bar.end - shift }))]));
      return evaluateGoldenSignals({
        ...fixture, frames, asOf, mode,
        fundamental: { available: true, fresh: true, allowNewSignals: true, blocked: false,
          bias: "neutral", knownAt: asOf - 10, validUntil: asOf + 60 },
        options: { goldQuietHours: quietHours, goldM5ReverseOnActivation: true, goldNewsProtection: false },
      });
    };
    const asOf = latest - 8 * 3600;
    assert.ok(run(8, false).signals.some(item => item.timeframe === "5m" && item.createdAt === asOf));
    const paused = run(8, true);
    assert.ok(paused.quietHours);
    assert.ok(paused.signals.every(item => !goldQuietHoursAt(item.createdAt)));
    assert.ok(run(6, true).signals.some(item => item.timeframe === "5m" && item.createdAt === latest - 6 * 3600));
  });
}

test("midnight blocks a new market reversal while a previously active position can hit TP", () => {
  const seed = {
    id: "trigger", setupKey: "trigger", version: "4.40.1", market: "XAUUSD", timeframe: "5m",
    executionTimeframe: "5m", side: "buy", mode: "technical-replay", status: "pending",
    reverseAtActivation: true, createdAt: midnight - 310, validFrom: midnight - 300,
    lastEvaluatedAt: midnight - 310, expiresAt: midnight + 900, entry: 3650, sl: 3644, tp: 3660,
    tick: .01, riskWithCosts: 6.5,
  };
  const active = { ...seed, id: "active", setupKey: "active", status: "active", reverseAtActivation: false,
    filledAt: midnight - 310, fillObservedAt: midnight - 310 };
  const market = (time, open, high, low, close) => ({ time, end: time + 300, open, high, low, close, closed: true });
  const frames = { "5m": [market(midnight - 300, 3651, 3655, 3649, 3653), market(midnight, 3653, 3661, 3652, 3659)] };
  const options = { goldQuietHours: true, goldNewsProtection: false };
  const report = evaluateGoldenSignals({ market: "XAUUSD", mode: "technical-replay", asOf: midnight + 300,
    frames, previousSignals: [seed, active], options });
  const reversal = report.signals.find(item => item.id === seed.id);
  assert.equal(reversal.status, "cancelled");
  assert.equal(reversal.resolvedAt, midnight);
  assert.equal(reversal.fillObservedAt, undefined);
  assert.equal(report.signals.find(item => item.id === active.id).status, "tp");
});
