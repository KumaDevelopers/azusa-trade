import type { Bar, Market } from "./types";
import type { DollarTrend } from "./dollar-context.mjs";

export type ForexTargetProfile = "balanced" | "extended" | "intraday";
export type GoldenCosts = { spread: number; commission: number; slippage: number; rateModel?: "crypto-default-rate-v1" };
export type GoldenSignal = {
  id: string; version?: string; market?: string; timeframe: string; side: "buy" | "sell";
  method: string; createdAt: number; issuedAt?: number; sourceClosedAt?: number; expiresAt: number; validFrom?: number; executionTimeframe?: string; outcomeTimeframe?: string;
  entry: number; entryLow: number; entryHigh: number; sl: number; tp: number;
  netRR: number; score: number; status: string; filledAt?: number | null; fillObservedAt?: number | null;
  reverseAtActivation?: boolean;
  wibSessionPolicy?: boolean;
  goldAdaptiveDirection?: boolean;
  costs?: GoldenCosts;
  sessionExit?: boolean;
  activationSource?: { side: "buy" | "sell"; issuedAt: number; entry: number; sl: number; tp: number };
  fillEvidence?: { from:number;to:number;low:number;high:number;open:number;price:number;periodSeconds:number;observedAt:number;kind:string };
  profitProtection?: boolean;
  profitProtectionFrom?: number;
  trailingStop?: { price: number; from: number; updatedAt: number; step: number };
  trailingExit?: boolean;
  conflictExit?: { signalId: string; timeframe: string; side: string; observedAt?: number; price?: number };
  resolvedAt?: number | null; exit?: number | null; r?: number | null;
  reason?: string; reasons?: string[]; ambiguity?: string; mode?: string;
  priceAction?: { microPullback?: boolean; confirmationClosedAt?: number; pivot?: number; level?: number; pattern?: string; fib?: { ratio: number; origin: number; peak: number }; firstRetest?: boolean; zone?: { kind: string; low: number; high: number }; sweep?: number; bos?: number; fvg?: number };
  fundamental?: { bias?: string; reason?: string; dollarTrend?: DollarTrend };
  [key: string]: unknown;
};
export type GoldenNewsWindow = { eventId: string; title: string; knownAt: number; from: number; until: number };
export type GoldenNewsWatch = { title: string; from: number; until: number; recommendation: string };
export type GoldenDayMetrics = { totalSignals:number; closed:number; wins:number; losses:number; flat:number; takeProfits:number; stopLosses:number; cutLosses:number; earlyExits:number; cutProfits:number; breakEvenExits:number; winRate:number|null; netR:number; profitFactor:number|null; profitFactorUnbounded:boolean; pending:number; active:number; cancelled:number; expired:number; unresolved:number; observedAtLeast70:boolean; targetVerified:false };
export type GoldenDayGroup = { outcomes:GoldenDayMetrics; issued:GoldenDayMetrics; fills:number };
export type GoldenDailyReport = { timezone:string; asOf:number; today:string|null; yesterday:string|null; days:Record<string,GoldenDayGroup & {frames:Record<string,GoldenDayGroup>; methods:Record<string,GoldenDayGroup>}>; coverage:Record<string,unknown>; excluded:number; definition:string };
export type GoldenReport = {
  version: string; market: string; evaluatedAt: number; signals: GoldenSignal[];
  candidates: Record<string, unknown>[]; rejections: Record<string, unknown>[];
  newsWatch?: GoldenNewsWatch | null;
  metrics: Record<string, unknown>; daily?:GoldenDailyReport; coverage: Record<string, unknown>;
  diagnostics: Record<string, { evaluated: number; patterns: number; rejected: number; published: number; triggerEvaluated?: number; triggerPatterns?: number; methods?: Record<string, { patterns: number; publishedOnScan: number; rejected: number; rejectionReasons: Record<string, number>; outcomes: Record<string, number>; filled: number; totalRecords: number }> }>;
  limits: Record<string, unknown>; warnings: string[];
  [key: string]: unknown;
};
export type FundamentalEvent = {
  id: string; title: string; kind: string; currency: string; scheduledAt: number;
  observedAt: number; timePrecision: string; importance: number;
  actual: string | null; forecast: string | null; previous: string | null; projection: string | null;
  actualValue?: number | null; forecastValue?: number | null; previousValue?: number | null;
  source: string; sourceUrl?: string;
  [key: string]: unknown;
};
export type FundamentalSnapshot = {
  provider: string; status: string; observedAt: number; expiresAt: number;
  events: FundamentalEvent[]; reason: string; coverage: { from: number; to: number; complete: boolean };
  [key: string]: unknown;
};
export type GoldenFrameState = { bars: Bar[]; source: string; checkedAt: number; nextCheckAt: number; error?: string };
export type GoldenReplayCheckpoint = { startedAt: number; asOf: number; costKey: string; signals: GoldenSignal[] };
export type GoldenState = {
  key: string; market: Market; source: string; loading: boolean; refreshing: boolean;
  report: GoldenReport | null; replayReport?: GoldenReport | null; snapshot: FundamentalSnapshot | null;
  newsSchedule: GoldenNewsWindow[];
  frames: Record<string, GoldenFrameState>; observations: FundamentalSnapshot[]; dollarObservations: DollarTrend[];
  error: string; storageError: string; updatedAt: number; signals: GoldenSignal[];
  ledgerStartedAt: number; costKey: string; reviewRequired?: boolean; recoveryRaw?: string;
  replayCheckpoint?: GoldenReplayCheckpoint; replayStorageError?: string;
};
