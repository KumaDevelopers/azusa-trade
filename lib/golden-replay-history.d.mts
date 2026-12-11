import type { GoldenReplayCheckpoint } from "./golden-types";
export function restoreGoldenReplayHistory(
  checkpoints: Array<GoldenReplayCheckpoint & { version: string }>, asOf: number
): GoldenReplayCheckpoint | undefined;
