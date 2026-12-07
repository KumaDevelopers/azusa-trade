import test from "node:test";
import assert from "node:assert/strict";
import { NEWS_POLICY, buildMacroContext, normalizeBiquote, normalizeTradingEconomics, parseBlsCalendar, parseNumericValue, parseProviderTime, predictionScenarios } from "../lib/fundamentals.mjs";
import { createFundamentalService } from "../server/fundamentals.mjs";

const NOW = Date.parse("2026-12-07T16:00:00Z") / 1000;
const iso = time => new Date(time * 1000).toISOString().replace(/Z$/, "");
function raw(overrides = {}) {
  return { CalendarId: "cpi-1", Country: "United States", Date: iso(NOW - 3600), Event: "CPI YoY", Category: "Inflation Rate", DateSpan: "0", Importance: 3, Actual: "3.1%", Forecast: "2.9%", Previous: "3%", TEForecast: "3%", Unit: "%", Source: "BLS", SourceURL: "https://www.bls.gov/", ...overrides };
}
function snapshot(rows = [raw()], options = {}) {
  const observedAt = options.observedAt ?? NOW;
  return { provider: "Trading Economics", status: "live", observedAt, expiresAt: observedAt + 120, events: normalizeTradingEconomics(rows, observedAt), coverage: { from: NOW - 3 * 86400, to: NOW + 7 * 86400, complete: true }, ...options };
}
const jsonResponse = data => new Response(JSON.stringify(data), { status: 200, headers: { "content-type": "application/json" } });
const blsText = `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:winter\r\nDTSTART;TZID=US-Eastern:20261210T083000\r\nSUMMARY:Consumer Price Index\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nUID:summer\r\nDTSTART;TZID=America/New_York:20260710T083000\r\nSUMMARY:Producer Price Index\r\nEND:VEVENT\r\nEND:VCALENDAR`;

test("economic values preserve real zero, expand scales, and reject missing/non-numeric values", () => {
  assert.equal(parseNumericValue("178K"), 178000);
  assert.equal(parseNumericValue("7.079M"), 7079000);
  assert.equal(parseNumericValue("−0.2%"), -0.2);
  assert.equal(parseNumericValue("0%"), 0);
  assert.equal(parseNumericValue("1,234"), 1234);
  for (const value of [null, undefined, "", "-", "N/A", "5-6%", "about 4"]) assert.equal(parseNumericValue(value), null);
});

test("explicit missing primary fields override supplemental zero placeholders", () => {
  const fields = [["Actual", "actual"], ["Forecast", "forecast"], ["Previous", "previous"], ["TEForecast", "projection"], ["Revised", "revision"]];
  for (const missing of ["", " \t", null, undefined, "-", "N/A"]) {
    for (const [providerField, normalizedField] of fields) {
      const event = normalizeTradingEconomics([raw({ [providerField]: missing, [`${providerField}Value`]: 0 })], NOW)[0];
      assert.equal(event[normalizedField], null, `${providerField} must remain missing`);
      assert.equal(event[`${normalizedField}Value`], null, `${providerField} must not become zero`);
    }
  }
  const missingActual = snapshot([raw({ Actual: "", ActualValue: 0 })]);
  assert.equal(buildMacroContext(missingActual, NOW).status, "awaiting_actual");
  assert.equal(predictionScenarios(missingActual)[0].actual, null);
  assert.equal(predictionScenarios(missingActual)[0].status, "awaiting_release");
  const missingConsensus = snapshot([raw({ Forecast: "", ForecastValue: 0 })]);
  assert.equal(buildMacroContext(missingConsensus, NOW).status, "missing_consensus");
});

test("real zero primary values remain valid released economic values", () => {
  for (const value of ["0", "0%", 0]) {
    const event = normalizeTradingEconomics([raw({ Actual: value, ActualValue: 0, Forecast: value, ForecastValue: 0, Previous: value, PreviousValue: 0, TEForecast: value, TEForecastValue: 0, Revised: value, RevisedValue: 0 })], NOW)[0];
    for (const field of ["actual", "forecast", "previous", "projection", "revision"]) assert.equal(event[`${field}Value`], 0);
    assert.equal(event.actualKnownAt, NOW);
  }
});

test("numeric-only rows preserve zero only when the primary text field is absent", () => {
  const row = raw();
  for (const field of ["Actual", "Forecast", "Previous", "TEForecast", "Revised"]) {
    delete row[field];
    row[`${field}Value`] = 0;
  }
  const event = normalizeTradingEconomics([row], NOW)[0];
  for (const field of ["actual", "forecast", "previous", "projection", "revision"]) {
    assert.equal(event[`${field}Value`], 0);
    assert.equal(event[field], "0");
  }
});

test("TE timezone-less ISO timestamps are interpreted as UTC", () => {
  assert.equal(parseProviderTime("2026-12-07T13:30:00"), Date.parse("2026-12-07T13:30:00Z") / 1000);
  assert.equal(parseProviderTime("2026-12-07T20:30:00+07:00"), Date.parse("2026-12-07T13:30:00Z") / 1000);
  assert.equal(parseProviderTime("not a date"), null);
});

test("future actual is discarded even if a provider populates it early", () => {
  const data = snapshot([raw({ Date: iso(NOW + 3600), Actual: "9.9%" })]);
  assert.equal(data.events[0].actual, null);
  assert.equal(data.events[0].actualValue, null);
  assert.equal(data.events[0].actualKnownAt, null);
  const prediction = predictionScenarios(data, "BTCUSDT")[0];
  assert.equal(prediction.actual, null);
  assert.equal(prediction.status, "upcoming");
  assert.equal(prediction.probability, null);
  assert.equal(prediction.calibrated, false);
});

test("a current response never becomes historical fundamental evidence", () => {
  const data = snapshot();
  const beforeObservation = buildMacroContext(data, NOW - 1, "XAUUSD");
  assert.equal(beforeObservation.allowNewSignals, false);
  assert.equal(beforeObservation.status, "unknown_at_time");
  assert.equal(predictionScenarios(data, "XAUUSD", NOW - 1).length, 0);
  const atObservation = buildMacroContext(data, NOW, "XAUUSD");
  assert.equal(atObservation.allowNewSignals, true);
  assert.equal(atObservation.bias, "bearish");
  assert.equal(atObservation.requiresPriceConfirmation, true);
  assert.equal(atObservation.priceConfirmationAfter, NOW - 3600 + NEWS_POLICY.afterSeconds);
});

test("changed actual values get new knowledge timestamps; unchanged fields retain their observation time", () => {
  const first = normalizeTradingEconomics([raw()], NOW);
  const later = normalizeTradingEconomics([raw({ Actual: "3.2%" })], NOW + 60, first);
  assert.equal(later[0].actualKnownAt, NOW + 60);
  assert.equal(later[0].forecastKnownAt, NOW);
  assert.equal(later[0].scheduleKnownAt, NOW);
  const rescheduled = normalizeTradingEconomics([raw({ Date: iso(NOW + 7200) })], NOW + 80, later);
  assert.equal(rescheduled[0].scheduleKnownAt, NOW + 80);
  assert.equal(rescheduled[0].actual, null);
});

test("conditional USD channel respects quoted currency and inverses claims/unemployment", () => {
  const stronger = snapshot();
  assert.equal(buildMacroContext(stronger, NOW, "XAUUSD").bias, "bearish");
  assert.equal(buildMacroContext(stronger, NOW, "BTCUSDT").bias, "bearish");
  assert.equal(buildMacroContext(stronger, NOW, "USDJPY").bias, "bullish");
  assert.equal(buildMacroContext(stronger, NOW, "EURUSD").bias, "bearish");
  const claims = snapshot([raw({ Event: "Initial Jobless Claims", Category: "Initial Jobless Claims", Actual: "200K", Forecast: "250K", Previous: "240K", Unit: "K" })]);
  assert.equal(buildMacroContext(claims, NOW, "XAUUSD").usdBias, 1);
  const unemployment = snapshot([raw({ Event: "Unemployment Rate", Category: "Unemployment Rate", Actual: "4.4%", Forecast: "4.2%" })]);
  assert.equal(buildMacroContext(unemployment, NOW, "XAUUSD").usdBias, -1);
});

test("simultaneous conflicting employment releases are blocked, not cherry-picked", () => {
  const data = snapshot([
    raw({ CalendarId: "jobs", Event: "Non Farm Payrolls", Category: "Non Farm Payrolls", Actual: "220K", Forecast: "180K", Previous: "170K" }),
    raw({ CalendarId: "jobless", Event: "Unemployment Rate", Category: "Unemployment Rate", Actual: "4.5%", Forecast: "4.2%", Previous: "4.2%" }),
  ]);
  const context = buildMacroContext(data, NOW, "BTCUSDT");
  assert.equal(context.bias, "mixed");
  assert.equal(context.allowNewSignals, false);
  assert.equal(context.eventIds.length, 2);
});

test("opposing revisions block a deceptively positive headline", () => {
  const data = snapshot([raw({ Event: "Non Farm Payrolls", Category: "Non Farm Payrolls", Actual: "220K", Forecast: "180K", Previous: "100K", Revised: "200K" })]);
  assert.equal(buildMacroContext(data, NOW).bias, "mixed");
  assert.equal(buildMacroContext(data, NOW).allowNewSignals, false);
});

test("consensus is not invented from previous or provider projections", () => {
  const data = snapshot([raw({ Forecast: "", Previous: "2.9%", TEForecast: "2.8%" })]);
  assert.equal(buildMacroContext(data, NOW).status, "missing_consensus");
  const scenario = predictionScenarios(data)[0];
  assert.equal(scenario.forecast, null);
  assert.equal(scenario.projectedUsdBias, null);
  assert.equal(scenario.scenarios.length, 1);
});

test("pre-release projections do not become a live directional bias", () => {
  const data = snapshot([raw({ Date: iso(NOW + 3600), Actual: "", TEForecast: "10%" })]);
  assert.equal(buildMacroContext(data, NOW).bias, "neutral");
  assert.equal(buildMacroContext(data, NOW).allowNewSignals, true);
  assert.equal(predictionScenarios(data)[0].projectedUsdBias, 1);
  assert.match(predictionScenarios(data)[0].projectionLabel, /bukan angka actual/);
  assert.deepEqual(buildMacroContext(data, NOW).entryBlackouts.map(({ from, until, knownAt }) => ({ from, until, knownAt })), [{ from: NOW + 1800, until: NOW + 4800, knownAt: NOW }]);
});

test("high-impact news blackout includes pre-release and post-release settling window", () => {
  assert.equal(NEWS_POLICY.beforeSeconds, 1800);
  assert.equal(NEWS_POLICY.afterSeconds, 1200);
  for (const offset of [1799, 0, -1199]) {
    const data = snapshot([raw({ Date: iso(NOW + offset) })]);
    const context = buildMacroContext(data, NOW);
    assert.equal(context.status, "news_blackout");
    assert.equal(context.allowNewSignals, false);
  }
  const after = snapshot([raw({ Date: iso(NOW - 1200) })]);
  assert.equal(buildMacroContext(after, NOW).allowNewSignals, true);
});

test("delayed releases, stale data, incomplete coverage and schedule-only fallback cannot authorize entries", () => {
  assert.equal(buildMacroContext(snapshot([raw({ Actual: "" })]), NOW).status, "awaiting_actual");
  assert.equal(buildMacroContext(snapshot([raw({ Actual: "", Date: iso(NOW - 10 * 3600) })]), NOW).status, "awaiting_actual");
  assert.equal(buildMacroContext(snapshot(), NOW + 121).status, "stale");
  assert.equal(buildMacroContext(snapshot([], { coverage: { from: NOW - 3600, to: NOW + 3600, complete: false } }), NOW).status, "incomplete");
  assert.equal(buildMacroContext(snapshot([], { status: "calendar_only" }), NOW).allowNewSignals, false);
  assert.equal(buildMacroContext(null, NOW).allowNewSignals, false);
});

test("estimated release times block their whole UTC date", () => {
  const data = snapshot([raw({ DateSpan: "1", Date: iso(NOW + 3 * 3600) })]);
  assert.equal(buildMacroContext(data, NOW).status, "news_blackout");
  assert.match(buildMacroContext(data, NOW).reason, /Jam .* belum pasti/);
});

test("BLS calendar parses Eastern winter/summer correctly without fabricated actuals", () => {
  const events = parseBlsCalendar(blsText, NOW);
  assert.equal(events.length, 2);
  assert.equal(events.find(event => event.id === "bls:winter").scheduledAt, Date.parse("2026-12-10T13:30:00Z") / 1000);
  assert.equal(events.find(event => event.id === "bls:summer").scheduledAt, Date.parse("2026-07-10T12:30:00Z") / 1000);
  assert.ok(events.every(event => event.actual === null && event.forecast === null));
});

function bq(overrides = {}) {
  return { id:"a:1", eventId:"a:cpi", countryCode:"US", currency:"USD", time:iso(NOW-3600)+"Z", name:"CPI YoY", importance:"high", type:"indicator", unit:"percent", timeMode:"exact", actual:3.1, forecast:2.9, previous:3, revisedPrevious:null, ...overrides };
}
test("biquote normalization handles zero, null, future values and revision direction", () => {
  const e = normalizeBiquote([bq({actual:0, forecast:null, previous:3, revisedPrevious:2.8})], NOW)[0];
  assert.equal(e.actualValue,0); assert.equal(e.forecastValue,null); assert.equal(e.projectionValue,null);
  assert.equal(e.previousValue,2.8); assert.equal(e.revisionValue,3);
  assert.equal(normalizeBiquote([bq({time:iso(NOW+3600)+"Z"})],NOW)[0].actual,null);
  const first=normalizeBiquote([bq()],NOW);
  const next=normalizeBiquote([bq({actual:3.2})],NOW+60,first);
  assert.equal(next[0].forecastKnownAt,NOW); assert.equal(next[0].actualKnownAt,NOW+60);
  assert.equal(normalizeBiquote([bq({timeMode:"tentative"})],NOW)[0].timePrecision,"estimated");
});
test("free provider works with empty env, caches and fails closed", async () => {
  const urls=[]; let fail=false;
  const service=createFundamentalService({fetchImpl:async url=>{urls.push(url); if(fail) throw Error("offline"); return jsonResponse([bq()]);}});
  const first=await service.getSnapshot({env:{},now:NOW});
  assert.equal(first.status,"live"); assert.equal(first.provider,"biquote"); assert.deepEqual(first.requirements,[]);
  const url=new URL(urls[0]); assert.equal(url.origin,"https://biquote.io"); assert.equal(url.pathname,"/api/calendar"); assert.equal(url.searchParams.get("countries"),"US"); assert.equal(url.searchParams.has("c"),false);
  assert.equal(buildMacroContext(first,NOW).bias,"bearish"); assert.equal(first.scenarios[0].projection,null);
  await service.getSnapshot({now:NOW+10}); assert.equal(urls.length,1);
  fail=true; const stale=await service.getSnapshot({now:NOW+30}); assert.equal(stale.status,"stale"); assert.equal(stale.dataObservedAt,NOW); assert.equal(buildMacroContext(stale,NOW+30).allowNewSignals,false);
});
test("provider failure returns BLS schedule only without paid-key requirement", async () => {
  const urls=[]; const service=createFundamentalService({fetchImpl:async url=>{urls.push(url); return url.includes("biquote.io")?new Response("error",{status:503}):new Response(blsText);}});
  const data=await service.getSnapshot({env:{},now:NOW}); assert.equal(urls.length,2); assert.equal(data.status,"calendar_only"); assert.equal(data.coverage.complete,false); assert.equal(data.events[0].forecast,null); assert.deepEqual(data.requirements,[]); assert.equal(buildMacroContext(data,NOW).allowNewSignals,false);
});
test("empty, malformed, foreign and truncated calendars fail closed", async () => {
  for(const upstream of [[], [bq({countryCode:"CN"})],[bq({time:"invalid"})],Array.from({length:500},(_,i)=>bq({id:String(i)}))]) {
    const service=createFundamentalService({fetchImpl:async url=>url.includes("biquote.io")?jsonResponse(upstream):new Response("error",{status:403})});
    const data=await service.getSnapshot({now:NOW}); assert.equal(data.status,"unavailable"); assert.equal(data.code,"incomplete_calendar"); assert.equal(buildMacroContext(data,NOW).allowNewSignals,false);
  }
});

test('a completed nonnumeric announcement does not wait twelve hours for a nonexistent actual number', () => {
  const result = buildMacroContext(snapshot([raw({Event: 'Treasury announcement', Category: 'Other', Actual: '', Forecast: ''})]), NOW);
  assert.equal(result.status, 'ready');
});
