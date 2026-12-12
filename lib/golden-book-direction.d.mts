import type {GoldenSignal,GoldenFrameState} from './golden-types';
export function goldBookConflictFrames(live?:GoldenSignal[],replay?:GoldenSignal[]):string[];
export function goldBookVisible(signals:GoldenSignal[],blockedFrames?:string[]):GoldenSignal[];
export function goldBookDominance(feeds:Record<string,GoldenFrameState>,tf:string,at:number):{side:'buy'|'sell';at:number;timeframe:string}|null;
export function reconcileGoldBooks(input:{live:GoldenSignal[];replay:GoldenSignal[];feeds:Record<string,GoldenFrameState>;at:number;ready:boolean}):{live:GoldenSignal[];replay:GoldenSignal[];blockedFrames:string[];decisions:{timeframe:string;side:string;rawDominance:string;winnerId:string;losers:string[]}[]};
