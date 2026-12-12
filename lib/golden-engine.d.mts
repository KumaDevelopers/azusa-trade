import type { Bar, Market } from "./types";
import type { GoldenCosts, GoldenReport, GoldenSignal, ForexTargetProfile, GoldenNewsWindow } from "./golden-types";
import type { MacroContext } from "./fundamentals.mjs";
export const GOLDEN_VERSION: string;
export function supportsGoldenSignalVersion(version: unknown): boolean;
export const GOLDEN_FRAMES: readonly string[];
export function defaultForexTargetProfile(market: Market | string): ForexTargetProfile;
export function candleLimit(market: Market | string): 180 | 400;
export function defaultCosts(market: Market | string, referencePrice?: number): GoldenCosts & { assumed: boolean; description: string };
export function advanceGoldenSignal(signal: GoldenSignal, bar: Bar): GoldenSignal;
export function summarizeGoldenSignals(signals: GoldenSignal[], mode?: string): Record<string, unknown>;
export function evaluateGoldenSignals(options: {
  market: Market | string; frames?: Record<string, Bar[]>; asOf?: number;
  fundamental?: MacroContext | null; macroAt?: (at: number, market: Market | string) => MacroContext;
  mode?: "live" | "technical-replay"; costs?: GoldenCosts | null; previousSignals?: GoldenSignal[];
  frameAvailability?: Record<string, { available: boolean; reason?: string | null; checkedAt?: number }>;
  options?: { btcFlexibleRoutes?: boolean; goldFlexibleRoutes?: boolean; limitEntryOffsetPolicy?: boolean; minScore?: number; minRR?: number; forexTargetProfile?: ForexTargetProfile; cryptoStrategy?: "legacy-v428"; goldStrategy?: "legacy-v434"; goldConflictPolicy?: boolean; goldProfitProtection?: boolean; goldEntryConfirmation?: boolean; goldNewsProtection?: boolean; goldRiskSelection?: boolean; goldStructureGuard?: boolean; goldM5ReverseOnActivation?: boolean; goldM15ReverseOnActivation?: boolean; goldM30ReverseOnActivation?: boolean; goldH1ReverseOnActivation?: boolean; nonGoldProtection?: boolean; goldAdaptiveDirection?: boolean; wibSessionPolicy?: boolean; wibSessionGuard?: boolean; goldDirectionGuard?: boolean; replayFrom?: number; newsSchedule?: GoldenNewsWindow[]; goldMultiStrategy?: boolean; goldOpportunityRanking?:boolean };
}): GoldenReport;
