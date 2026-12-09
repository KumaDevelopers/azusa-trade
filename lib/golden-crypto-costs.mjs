/** The existing UI defaults are percentage assumptions, not verified venue fees.
 * Model is explicit: manual absolute price-unit costs are never rescaled. */
export const CRYPTO_COST_MODEL='crypto-default-rate-v1';
export const CRYPTO_COST_RATES=Object.freeze({spread:.00015,commission:.002,slippage:.0002});
export function cryptoRateCosts(price,tick=0){
 if(!Number.isFinite(price)||price<=0)return null;
 return Object.fromEntries(Object.entries(CRYPTO_COST_RATES).map(([k,r])=>[k,Math.max(tick,price*r)]));
}
export function looksLikeLegacyCryptoDefault(costs){
 if(!costs||costs.rateModel||!Object.keys(CRYPTO_COST_RATES).every(k=>Number.isFinite(costs[k])&&costs[k]>0))return false;
 const price=costs.commission/CRYPTO_COST_RATES.commission;
 return Object.entries(CRYPTO_COST_RATES).every(([k,r])=>Math.abs(costs[k]-price*r)<=Math.max(1e-10,price*r*1e-9));
}
export function toCryptoRateModel(costs){return {...costs,rateModel:CRYPTO_COST_MODEL};}
export function fixedCryptoCostsAt(costs,price,tick=0){
 if(costs?.rateModel!==CRYPTO_COST_MODEL)return costs;
 return cryptoRateCosts(price,tick)||{spread:costs.spread,commission:costs.commission,slippage:costs.slippage};
}
