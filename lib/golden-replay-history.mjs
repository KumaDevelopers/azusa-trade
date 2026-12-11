import { goldQuietHoursAt } from "./golden-quiet-hours.mjs";

// A completed archived result can supplement a cold rebuild. The latest
// checkpoint owns overlapping results and all orders still in flight.
export function restoreGoldenReplayHistory(checkpoints, asOf) {
  const [latest, ...older] = checkpoints;
  if (!latest) return undefined;
  const offset = 7 * 3600;
  const day = 86400;
  const policyStart = latest.version === "4.40.2" ? latest.startedAt : asOf;
  const pauseBegan = Math.floor((policyStart + offset) / day) * day - offset;
  const eligible = signal => signal.status === "active" || signal.createdAt < pauseBegan || !goldQuietHoursAt(signal.createdAt);
  const signals = new Map(latest.signals.filter(eligible).map(signal => [signal.id, signal]));
  let startedAt = latest.startedAt;
  for (const archive of older) {
    startedAt = Math.min(startedAt, archive.startedAt);
    for (const signal of archive.signals) {
      if (!signals.has(signal.id) && eligible(signal) && ["tp", "sl", "cut"].includes(signal.status) &&
          Number.isFinite(signal.resolvedAt) && signal.resolvedAt < latest.startedAt) signals.set(signal.id, signal);
    }
  }
  return { ...latest, startedAt, signals: [...signals.values()] };
}
