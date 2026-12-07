import type { Indicator, Script } from './types';
export function normalizeGoldenConfigs(configs: Indicator[], scripts: Script[]): Indicator[];
export function activateScriptConfig(configs: Indicator[], next: Indicator, maxActive: number): { accepted: boolean; uid: string; configs: Indicator[] };
