import type { Bar } from "./types";
import type { MacroContext } from "./fundamentals.mjs";

export type DollarTrend = {
  source: string;
  status: "ready" | "unavailable";
  direction: number;
  observedAt: number;
  closedAt: number | null;
  expiresAt: number;
  changePct: number | null;
};
export function measureDollarTrend(bars: Bar[], observedAt: number, source?: string): DollarTrend;
export function applyDollarTrend(context: MacroContext, trend: DollarTrend | null | undefined, asOf: number): MacroContext;
