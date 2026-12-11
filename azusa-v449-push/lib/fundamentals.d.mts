import type { Market } from "./types";
import type { FundamentalEvent, FundamentalSnapshot } from "./golden-types";
import type { DollarTrend } from "./dollar-context.mjs";
export type MacroContext = {
  available: boolean; fresh: boolean; allowNewSignals: boolean; blocked: boolean;
  bias: "bullish" | "bearish" | "neutral" | "mixed"; reason: string; knownAt: number | null;
  validUntil: number | null; status: string; assetBias: number; usdBias: number;
  eventIds: string[]; blackout: { from: number; until: number; title?: string; eventId?: string } | null;
  entryBlackouts?: { from: number; until: number; knownAt: number; eventId?: string }[];
  dollarTrend?: DollarTrend | null;
  [key: string]: unknown;
};
export type NewsScenario = { id: string; eventId: string; title: string; kind: string; scheduledAt: number; timePrecision: string; status: string; actual: string | null; forecast: string | null; previous: string | null; projection: string | null; source: string; sourceUrl?: string | null; providerUrl?: string | null;
  projectionLabel: string; probability: null; calibrated: boolean; notice: string;
  scenarios: { condition: string; usdBias: number; assetBias: number; interpretation: string }[];
};
export const NEWS_POLICY: Readonly<{ beforeSeconds: number; afterSeconds: number; biasSeconds: number; missingActualSeconds: number }>;
export function buildMacroContext(snapshot: FundamentalSnapshot | null | undefined, asOf: number, market?: Market | string): MacroContext;
export const macroAt: typeof buildMacroContext;
export function predictionScenarios(snapshot: FundamentalSnapshot | null | undefined, market?: Market | string, asOf?: number): NewsScenario[];
export function parseNumericValue(value: unknown): number | null;
export function parseProviderTime(value: unknown): number | null;
export function normalizeTradingEconomics(rows: unknown[], observedAt: number, previousEvents?: FundamentalEvent[]): FundamentalEvent[];
export function parseBlsCalendar(text: string, observedAt: number): FundamentalEvent[];

export function normalizeBiquote(rows: unknown[], observedAt: number, previousEvents?: FundamentalEvent[]): FundamentalEvent[];
