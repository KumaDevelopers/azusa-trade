import type { Bar, Market, PineVisuals, Script } from "./types";
import type { GoldenCosts, GoldenSignal } from "./golden-types";
export const GOLDEN_VERSION: string;
export const GOLDEN_LABELS: Record<string, string>;
export const GOLDEN_STATUS: Record<string, string>;
export function isGoldenOutcome(signal: { status: string }): boolean;
export function isOpenGoldenSignal(signal: { status: string }): boolean;
export const GOLDEN_GREY_RETENTION_SECONDS: number;
export function visibleGoldenSignals<T extends { status?: string; createdAt: number; resolvedAt?: number | null }>(signals: T[], asOf?: number): T[];
export function liveGoldenCounterparts(live: readonly GoldenSignal[], replay: readonly GoldenSignal[]): Map<string, GoldenSignal>;
export function isLegacyGoldGuard(script?: Script): boolean;
export function initialGoldenCosts(market: Market, lastPrice?: number): GoldenCosts;
export function validateCosts(costs: unknown): costs is GoldenCosts;
export function goldenLabelTime(signal: GoldenSignal, bars: Bar[], period: number): number | null;
export function signalVisuals(signals: GoldenSignal[], options: { bars: Bar[]; period: number; selectedId?: string; enabled?: boolean; asOf?: number }): PineVisuals;
export function readGoldenLedger(raw: unknown, identity: { market: string; source: string }): { signals: GoldenSignal[]; startedAt: number; updatedAt: number } | null;

export function goldenWatchVisuals(candidates: Record<string, unknown>[], bars: Bar[], period: number): PineVisuals["labels"];
export function pineGoldenDiagnostics(visuals: PineVisuals): string;
