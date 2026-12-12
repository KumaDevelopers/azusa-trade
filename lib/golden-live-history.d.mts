import type { GoldenSignal } from './golden-types';
type Identity = { market: string; source: string };
export function isRecoverableLiveOutcome(signal: unknown, market: string, asOf: number): boolean;
export function readLiveHistory(raw: unknown, identity: Identity, asOf: number): GoldenSignal[];
export function mergeLiveHistory(current: GoldenSignal[], archived: GoldenSignal[], identity: Identity, asOf: number): { signals: GoldenSignal[]; added: number };
export function liveHistorySnapshot(signals: GoldenSignal[], identity: Identity, asOf: number): { version: string; market: string; source: string; updatedAt: number; startedAt: number; signals: GoldenSignal[] };
