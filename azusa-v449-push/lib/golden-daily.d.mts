import type { GoldenSignal, GoldenDailyReport } from './golden-types';
export function goldenWibDay(seconds:number):string|null;
export function goldenDailyReport(signals:GoldenSignal[],asOf:number,summarize:(signals:GoldenSignal[],mode?:string)=>Record<string,unknown>,mode?:string,frames?:readonly string[],coverage?:Record<string,unknown>):GoldenDailyReport;
