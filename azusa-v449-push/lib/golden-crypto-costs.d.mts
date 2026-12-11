import type { GoldenCosts } from './golden-types';
export const CRYPTO_COST_MODEL: 'crypto-default-rate-v1';
export const CRYPTO_COST_RATES: Readonly<{spread:number;commission:number;slippage:number}>;
export function cryptoRateCosts(price:number,tick?:number): Omit<GoldenCosts,'rateModel'> | null;
export function looksLikeLegacyCryptoDefault(costs: GoldenCosts | null): boolean;
export function toCryptoRateModel(costs: GoldenCosts): GoldenCosts;
export function fixedCryptoCostsAt(costs: GoldenCosts,price:number,tick?:number): GoldenCosts;
