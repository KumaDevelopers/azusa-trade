import test from "node:test";
import assert from "node:assert/strict";
import { restoreGoldenReplayHistory } from "../lib/golden-replay-history.mjs";

const at = value => Date.parse("2026-12-" + value + "+07:00") / 1000;
const closed = (id, time, status = "tp") => ({ id, status, createdAt: at(time), resolvedAt: at(time) + 60 });

test("recovers prior SIM results without replacing newer records or restoring the newly paused entries", () => {
  const kept = closed("overlap", "11T11:10:00", "cut");
  const earlier = closed("day10", "10T01:00:00");
  const outside = closed("day11", "11T07:05:00");
  const missing = closed("day09", "09T15:00:00");
  const checkpoint = { version: "4.40.2", startedAt: at("11T13:45:00"), asOf: at("11T13:50:00"), signals: [kept] };
  const older = { version: "4.40.1", startedAt: at("09T06:00:00"), asOf: at("11T13:47:00"),
    signals: [earlier, outside, { ...kept, status: "sl" }, closed("pause", "11T02:00:00", "sl"),
      { ...closed("old-pending", "11T09:00:00"), status: "pending" }] };
  const oldest = { version: "4.40.0", startedAt: at("09T05:00:00"), signals: [missing] };
  const result = restoreGoldenReplayHistory([checkpoint, older, oldest], at("11T14:00:00"));
  assert.equal(result.asOf, checkpoint.asOf);
  assert.equal(result.startedAt, oldest.startedAt);
  assert.deepEqual(result.signals, [kept, earlier, outside, missing]);
});
