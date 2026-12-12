import { limitOffset, offsetPendingLimit, limitExpired, plannedSide } from "./golden-limit-offset.mjs";
import { nonGoldProtectedMarket, nonGoldSourceObservation, cutNonGoldOnStructure } from "./golden-nongold-protection.mjs";
import { wibSessionBlocked, wibBeforeBar, wibAfterBar, wibPendingAtScan } from "./golden-wib-session.mjs";
import { goldDirectionIssue, goldDirectionPressure, goldRecoverySetups, GOLD_RECOVERY_RETEST } from "./golden-gold-direction-v443.mjs";
import { goldNewsWindows, goldNewsWatch, goldNewsCutoff } from "./golden-news-protection.mjs";
import { goldEntryConfirmationIssue } from "./golden-xau-entry-confirmation.mjs";
import { planGoldConflict } from "./golden-xau-conflict.mjs";
import { GOLD_AUCTION_METHODS, GOLD_STRATEGY_FRAMES, goldAuctionMethod, goldStrategySetups, goldStrategyMomentumIssue, goldStackingIssue } from "./golden-xau-strategy.mjs";
import { compareGoldOpportunities } from "./golden-xau-ranking.mjs";
import { goldenDailyReport } from "./golden-daily.mjs";
/**
 * Golden Moment. A causal, chart-independent signal evaluator, not an order router.
 * Inputs are capped at 400 crypto / 180 other candles PER SOURCE TIMEFRAME.
 * Scores measure rule confluence, never win probability. No performance guarantee.
 */
import { byId, frames as frameSeconds, validBar } from "./instruments.mjs";
import { goldPriceActionSetups, rejectionPattern } from "./gold-price-action.mjs";
import { RANGE_ROTATION, rangeRotationSetups } from "./golden-range-rotation.mjs";
import { verifyUntouchedSwingPath, freshSwingNewsClose } from "./golden-swing-confirmation.mjs";
import { confirmedStructureRetests, continuationQualityIssue } from "./golden-entry-quality.mjs";

import { marketProfile, marketSpecificSetups, rotationPressureIssue, separateRoute, rangeProfileRoute, GOLD_SWING_PULLBACK, GOLD_SWING_RANGE, GOLD_CHANNEL, FX_PULLBACK, FX_RANGE, CRYPTO_PULLBACK, CRYPTO_BREAK, GOLD_TREND, FX_TREND, CRYPTO_TREND, GOLD_CORRECTION, CRYPTO_RETEST } from "./golden-market-strategies.mjs";
import { FX_MICRO, CRYPTO_AUCTION, CRYPTO_LEG, CRYPTO_SWING_TRIGGER, CRYPTO_TRIGGER_FRAMES, GOLD_SWING, FX_BOX, GOLD_BOX, GOLD_SWING_TRIGGER, GOLD_TRIGGER_FRAMES, swingTriggerSetups, frequencyRange, frequencyRoute, frequencySetups } from "./golden-frequency-routes.mjs";
import { FOREX_MIN_NET_PIPS, forexPip, forexTargetPlan, FX_POSITION, forexPositionSetups, FX_HORIZON_RANGE, forexHorizonRangeSetups } from "./golden-forex-targets.mjs";
import { goldIntradayRiskIssue, goldLateEntryIssue } from "./golden-gold-intraday-risk.mjs";
import { GOLD_M5_MICRO, goldM5MicroSetups, goldM5MicroHTF, microPullbackEntryAllowed, heldMicroStructure } from "./golden-gold-m5-micro.mjs";
import { GOLD_M5_COMPACT, goldM5CompactSetups, goldM5CompactHTF } from "./golden-gold-m5-compact.mjs";
import {CRYPTO_COST_MODEL,cryptoRateCosts} from "./golden-crypto-costs.mjs";
import {mixedReplayPath} from "./golden-replay-path.mjs";
import {goldM5QualityIssue, canUseShallowGoldM5Entry} from "./golden-m5-quality.mjs";
import {signalCapacityIssue} from "./golden-signal-capacity.mjs";
import { pendingLimitVolatility } from "./golden-pending-volatility.mjs";
import { advanceSignal } from "./golden-signal-execution.mjs";
import { XAU_M5_MIN_NET_RR, XAU_M5_SWEEP_REWARD_R, xauQualityIssue } from "./golden-xau-quality.mjs";
import { xauBeforeValidity, xauPendingOpenInvalidation, correctLegacyXauOutcome } from "./golden-xau-execution.mjs";
import { REGIME_PULLBACK, REGIME_RECLAIM, regimeMethod, regimeSetups, regimeQualityIssue } from "./golden-regime-v428.mjs";
import { CRYPTO_METHODS, cryptoMethod, cryptoRangeMethod, cryptoSetups, cryptoHigherContext, cryptoPlan, cryptoRegime } from "./golden-crypto-regime.mjs";
import { goldFineReplayPath } from "./golden-xau-replay.mjs";
import { GOLD_M5_STRUCTURE, GOLD_M5_EDGE, goldM5StructureMethod, goldM5StructureSetups, goldM5StructureHTF, goldReentryIssue } from "./golden-gold-m5-structure.mjs";
import { goldLimitReach, goldLimitGeometry, goldM5ReofferIssue } from "./golden-xau-limit-quality.mjs";
import { GOLD_SNR_CONT, GOLD_SNR_BREAK, GOLD_SNR_FLIP, GOLD_SNR_RECLAIM, goldSNRMethod, goldSNRSetups, goldSNRHTF, goldSNRStillHeld } from "./golden-xau-snr.mjs";
import { GOLD_MULTI_METHODS, goldMultiMethod, goldMultiSetups, goldMultiHTF, goldMultiLocationIssue } from "./golden-xau-confluence.mjs";
const goldLocalMethod = method => goldSNRMethod(method) || goldMultiMethod(method) || goldAuctionMethod(method);
export const GOLDEN_VERSION = "4.6";
const LEDGER_VERSIONS = new Set(["3.0.0", "3.8.0", "3.9.0", "4.0.0", "4.1.0", "4.2.0", "4.3.0", "4.4.0", "4.5.0", "4.6.0", "4.7.0", "4.8.0", "4.9.0", "4.10.0", "4.11.0", "4.12.0", "4.12.1", "4.13.0", "4.14.0", "4.15.0", "4.16.0", "4.17.0", "4.18.0", "4.19.0", "4.20.0", "4.21.0", "4.22.0", "4.23.0", "4.24.0", "4.25.0", "4.26.0", "4.27.0", "4.28.0", "4.29.0", "4.30.0", "4.31.0", "4.32.0", "4.33.0", "4.34.0", "4.35.0", "4.36.0", "4.37.0", "4.38.0", "4.39.0", "4.40.0", "4.40.1", "4.41.0", "4.42.0", "4.43.0", "4.44.0", "4.45.0", "4.46.0", "4.47.0", "4.48.0", "4.49.0", GOLDEN_VERSION]);
export const GOLDEN_FRAMES = Object.freeze(["5m", "15m", "30m", "1h", "4h", "1d", "1w"]);
const LIVE_RECENT_CLOSES = 6;
const LIVE_RECENT_TRIGGERS = 3;
const GOLD_INTRADAY_FRAME = "15m";
const GOLD_RANGE_ROTATION_FRAMES = new Set(["5m", "15m", "30m"]);
const GOLD_SWING_FRAMES = new Set(["1h", "4h", "1d", "1w"]);
const GOLD_INTRADAY_METHOD = "gold-m15-sweep";
const GOLD_M30_SWEEP = "gold-m30-sweep";
const GOLD_SWEEP_METHODS = { "5m": "gold-m5-sweep", "15m": GOLD_INTRADAY_METHOD, "30m": GOLD_M30_SWEEP, "1h": "gold-h1-sweep", "4h": "gold-h4-sweep", "1d": "gold-d1-sweep", "1w": "gold-w1-sweep" };
const isGoldRangeSweep = method => Object.values(GOLD_SWEEP_METHODS).includes(method);
const isRegimeRoute = method => goldLocalMethod(method) || goldM5StructureMethod(method) || cryptoMethod(method) || regimeMethod(method) || method === GOLD_M5_COMPACT || method === GOLD_M5_MICRO || method === FX_HORIZON_RANGE || method === FX_POSITION || method === "trend-resume" || method === "range-edge-retest" || method === RANGE_ROTATION || separateRoute(method) || frequencyRoute(method);
const GOLD_STRATEGY_REVERSALS = new Set([GOLD_AUCTION_METHODS.range, GOLD_SNR_RECLAIM, GOLD_MULTI_METHODS[2], GOLD_MULTI_METHODS[3]]);
const goldZoneMethod = method => goldMultiMethod(method) || goldAuctionMethod(method);
const isRangeRoute = method => method === GOLD_M5_EDGE || cryptoRangeMethod(method) || method === REGIME_RECLAIM || method === GOLD_M5_COMPACT || method === FX_HORIZON_RANGE || isGoldRangeSweep(method) || method === "range-edge-retest" || method === RANGE_ROTATION || rangeProfileRoute(method) || frequencyRange(method);
const isDirectGoldMethod = (frame, method) => goldLocalMethod(method) || regimeMethod(method) || method === GOLD_SWING_TRIGGER || method === GOLD_BOX || method === GOLD_SWING || method === GOLD_CORRECTION || method === GOLD_TREND || method === GOLD_CHANNEL || method === GOLD_SWING_PULLBACK || method === GOLD_SWING_RANGE || method === RANGE_ROTATION || frame === "5m" || isGoldRangeSweep(method) || method === "trend-pullback" || method === "structure-retest" || method === "impulse-base-retest" || method === "trend-resume" || method === "range-edge-retest" || GOLD_SWING_FRAMES.has(frame);
const usesSourceReplay = (gold, frame, mode) => gold && GOLD_SWING_FRAMES.has(frame) && mode === "technical-replay";
const GOLD_SWEEP_REWARD_R = 1.1;
const GOLD_SWEEP_MIN_R = 1.005;
const GOLD_DEFAULT_MIN_SCORE = 78;
const GOLD_ADAPTIVE_FRAMES = new Set(["5m", "15m", "30m", "1h", "1w"]);
const GOLD_ADAPTIVE_MIN_SCORE = 75;
const GOLD_DIRECT_MIN_RR = 1.20;
const GOLD_SIGNAL_METHOD = "break-retest";
const GOLD_METHODS = [...GOLD_MULTI_METHODS,GOLD_SNR_CONT, GOLD_SNR_BREAK, GOLD_SNR_FLIP, GOLD_SNR_RECLAIM, REGIME_PULLBACK, REGIME_RECLAIM, GOLD_M5_COMPACT, GOLD_M5_MICRO, "trend-resume", "range-edge-retest", "structure-retest", "impulse-base-retest", ...Object.values(GOLD_SWEEP_METHODS), GOLD_SIGNAL_METHOD, "zone-rejection", "smc-sweep", "liquidity-sweep", "trend-pullback", RANGE_ROTATION, GOLD_SWING_PULLBACK, GOLD_SWING_RANGE, GOLD_CHANNEL, GOLD_TREND, GOLD_CORRECTION, GOLD_SWING, GOLD_BOX, GOLD_SWING_TRIGGER, GOLD_M5_STRUCTURE, GOLD_M5_EDGE];
const GOLD_MAX_RETEST_PENETRATION_ATR = .30;
const GOLD_CONFIRMATION_BARS = 11;
const GOLD_CONFIRMED_REWARD_R = 0.5;
const GOLD_CONFIRMED_MIN_R = 0.475;
const GOLD_M15_CONFIRMED_REWARD_R = 0.75;
const GOLD_M15_CONFIRMED_MIN_R = 0.725;
const GOLD_REPLAY_PUBLICATION_DELAY = 5;
const HIGHER = { "5m": ["15m", "1h"], "15m": ["1h", "4h"], "30m": ["1h", "4h"], "1h": ["4h", "1d"], "4h": ["1d", "1w"], "1d": ["1w"], "1w": [] };
const MIN_BARS = 55;
const OUTCOMES = new Set(["tp", "sl", "cut"]);
const TERMINAL = new Set([...OUTCOMES, "expired", "cancelled", "unresolved"]);
const sec = value => { const n = Number(value); return Number.isFinite(n) ? (n > 1e11 ? n / 1000 : n) : NaN; };
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const marketInfo = market => typeof market === "string" ? (byId[market] || { id: market, category: /USDT|USDC|BTC|ETH/.test(market) ? "Crypto" : "Forex", precision: 5 }) : market;
export function defaultForexTargetProfile(market) {
  const id = typeof market === "string" ? market : market?.id;
  return marketInfo(market)?.category === "Forex" || byId[id]?.category === "Forex" ? "balanced" : "extended";
}
export const candleLimit = market => marketInfo(market)?.category?.toLowerCase() === "crypto" ? 400 : 180;
const isCrypto = market => candleLimit(market) === 400;
const tickFor = market => 10 ** -(Number.isInteger(market?.precision) ? clamp(market.precision, 0, 10) : 5);
const round = (value, tick) => Math.round(value / tick) * tick;
const cleanNumber = number => Number.isFinite(number) ? Number(number.toFixed(8)) : null;

/** All values are price units per one unit of the instrument, round-trip except stop slippage. */
export function defaultCosts(market, referencePrice = 0) {
  const info = marketInfo(market);
  const price = Math.max(0, Number(referencePrice) || 0);
  if (isCrypto(info)) return { spread: price * 0.0002, commission: price * 0.0008, slippage: price * 0.0001, assumed: true, description: "Asumsi: spread 2 bps, komisi round-trip 8 bps, slippage stop 1 bps; sesuaikan dengan venue." };
  if (/^XAU/.test(info?.id || "")) return { spread: 0.30, commission: 0, slippage: 0.05, assumed: true, description: "Asumsi XAU: spread 0,30 dan slippage stop 0,05 dalam satuan harga; sesuaikan broker." };
  const tick = tickFor(info);
  return { spread: tick * 12, commission: 0, slippage: tick * 3, assumed: true, description: "Asumsi: spread 12 tick dan slippage stop 3 tick; sesuaikan broker." };
}
function costModel(market, price, input) {
  const fallback = defaultCosts(market, price);
  if (!input) return fallback;
  if(isCrypto(market)&&input.rateModel===CRYPTO_COST_MODEL){const rates=cryptoRateCosts(price,tickFor(market));if(rates)return {...rates,assumed:true,description:"Asumsi tarif persentase UI: spread 1,5 bps; komisi round-trip 20 bps; slippage 2 bps. Bukan tarif venue terverifikasi."};}
  return {
    spread: Number.isFinite(input.spread) && input.spread >= 0 ? input.spread : fallback.spread,
    commission: Number.isFinite(input.commission) && input.commission >= 0 ? input.commission : fallback.commission,
    slippage: Number.isFinite(input.slippage) && input.slippage >= 0 ? input.slippage : fallback.slippage,
    assumed: input.assumed !== false,
    description: input.description || "Biaya input pengguna, dalam satuan harga. Bukan verifikasi biaya broker.",
  };
}
function prepare(input, frame, maximum, asOf) {
  const items = Array.isArray(input) ? input : (Array.isArray(input?.bars) ? input.bars : []);
  const indexed = new Map();
  for (const item of items) {
    const { pendingVolatilityReference: _inputVolatility, goldDirectionPressure: _inputPressure, nonGoldObservation: _inputNonGold, ...ohlc } = item;
    const bar = { ...ohlc, time: sec(item.time), end: Number.isFinite(item.end) ? sec(item.end) : sec(item.time) + frameSeconds[frame] };
    if (bar.closed !== true || bar.end > asOf || bar.end <= bar.time || !validBar(bar) || bar.low <= 0) continue;
    indexed.set(bar.time, bar);
  }
  return [...indexed.values()].sort((a, b) => a.time - b.time).slice(-maximum);
}
function features(bars) {
  const result = [];
  let fast = 0, slow = 0, atr = 0;
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i];
    const previous = bars[i - 1]?.close ?? b.open;
    const tr = Math.max(b.high - b.low, Math.abs(b.high - previous), Math.abs(b.low - previous));
    fast = i ? fast + 2 / 21 * (b.close - fast) : b.close;
    slow = i ? slow + 2 / 51 * (b.close - slow) : b.close;
    atr = i ? atr + (tr - atr) / 14 : tr;
    let travel = 0, volume = 0, volumeCount = 0;
    for (let j = Math.max(1, i - 13); j <= i; j++) travel += Math.abs(bars[j].close - bars[j - 1].close);
    for (let j = Math.max(0, i - 20); j < i; j++) if (Number.isFinite(bars[j].volume) && bars[j].volume > 0) { volume += bars[j].volume; volumeCount++; }
    const efficiency = travel > 0 ? Math.abs(b.close - bars[Math.max(0, i - 14)].close) / travel : 0;
    const slope = i >= 3 ? fast - result[i - 3].fast : 0;
    const trend = i >= 49 && atr > 0 && efficiency >= 0.12
      ? (fast > slow && slope > atr * .03 && b.close > slow ? 1 : fast < slow && slope < -atr * .03 && b.close < slow ? -1 : 0) : 0;
    const previousATR = result[i - 1]?.atr || atr;
    const range = b.high - b.low;
    const prior = i >= 2 ? extrema(bars, i - 2, i - 1) : null;
    const structureSide = prior && range > 0 && previousATR > 0 && range <= previousATR * 2.8
      ? (b.close > prior.high + previousATR * .02 && b.close - b.open >= previousATR * .35 && b.close >= b.low + range * .65 ? 1 :
        b.close < prior.low - previousATR * .02 && b.open - b.close >= previousATR * .35 && b.close <= b.high - range * .65 ? -1 : 0) : 0;
    result.push({ fast, slow, atr, trend, efficiency, structureSide, averageVolume: volumeCount >= 10 ? volume / volumeCount : null });
  }
  return result;
}
function extrema(bars, start, end) {
  let high = -Infinity, low = Infinity;
  for (let i = Math.max(0, start); i <= Math.min(end, bars.length - 1); i++) { high = Math.max(high, bars[i].high); low = Math.min(low, bars[i].low); }
  return { high, low };
}
function atOrBefore(bars, time) {
  let left = 0, right = bars.length - 1, result = -1;
  while (left <= right) { const middle = (left + right) >> 1; if (bars[middle].end <= time) { result = middle; left = middle + 1; } else right = middle - 1; }
  return result;
}
function higherContext(all, frame, timestamp, side, own, method, gold = false, profile = "") {
  const requested = HIGHER[frame];
  // The crypto router derives its own trend/range/volatility context from
  // closed source and higher bars, instead of inheriting Gold/FX trend gates.
  if(cryptoMethod(method)){
    const contextAt=tf=>{
      const data=all[tf],i=data?atOrBefore(data.bars,timestamp):-1;
      const r=i>=54&&data.available!==false&&timestamp-data.bars[i].end<=frameSeconds[tf]*2?cryptoRegime(data.bars,data.features,i):null;
      return {timeframe:tf,trend:r?(r.state==="trend"?r.side:0):null,structureSide:r?data.features[i].structureSide:null,
        efficiency:r?.efficiency??null,state:r?.state??null,closedAt:r?data.bars[i].end:null,status:r?"confirmed":"unavailable"};
    };
    const ownContext=contextAt(frame);
    const checked=requested.length?requested.map((tf,j)=>{const x=contextAt(tf);return j>0&&x.status==="unavailable"?{...x,status:"optional-unavailable"}:x;}):[{...ownContext,status:ownContext.status==="confirmed"?"weekly trend":"unavailable"}];
    return cryptoHigherContext({checked,side,own:ownContext,method});
  }
  if (!requested.length) {
    const range = (gold || rangeProfileRoute(method)) && isRangeRoute(method) && own.trend === 0;
    const weeklyShift = gold && own.structureSide === side && ["liquidity-sweep", "break-retest", "structure-retest", GOLD_CHANNEL].includes(method);
    // W1 has no higher input. Its lower-frame trigger can confirm a source
    // pullback; do not misclassify the source pullback as an opposing HTF.
    const eligible = own.trend === side || range || weeklyShift || (method===GOLD_CORRECTION && own.structureSide===side);
    return { eligible, aligned: own.trend === side ? 1 : 0, range, emergingTrend: weeklyShift, checked: [{ timeframe: frame, trend: own.trend, structureSide: own.structureSide, status: "weekly trend" }], reason: eligible ? null : "Tren W1 belum terkonfirmasi." };
  }
  const checked = requested.map(tf => {
    const data = all[tf];
    const index = data ? atOrBefore(data.bars, timestamp) : -1;
    const row = index >= 49 ? data.features[index] : null;
    const fresh = data?.available !== false && index >= 0 && timestamp - data.bars[index].end <= frameSeconds[tf] * 2;
    const heldStructureSide=[GOLD_M5_MICRO,GOLD_M5_COMPACT].includes(method)&&row&&fresh?heldMicroStructure(data.bars,data.features,index):0;
    return { ...(goldLocalMethod(method)&&row&&fresh?{recentStructureSide: data.features.slice(index>0&&data.bars[index-1].end===data.bars[index].time?index-1:index,index+1).reverse().find(f=>f.structureSide)?.structureSide??0}:{}), ...([GOLD_M5_MICRO,GOLD_M5_COMPACT].includes(method)?{heldStructureSide}:{}), timeframe: tf, trend: row && fresh ? row.trend : null, structureSide: row && fresh ? row.structureSide : null, status: row && fresh ? "confirmed" : "unavailable", efficiency: row && fresh ? row.efficiency : null, closedAt: row && fresh ? data.bars[index].end : null };
  });
  if(gold && goldLocalMethod(method)){
    const eligible=goldZoneMethod(method)?goldMultiHTF(checked,side,own):goldSNRHTF(checked,side);
    return {eligible,aligned:checked.filter(h=>h.trend===side).length,range:false,localContinuation:eligible,checked,reason:eligible?null:"Gold SNR: konteks HTF belum lengkap atau ada break lawan yang kuat dan baru."};
  }
  const primary = checked[0];
  const opposition = checked.some(item => item.trend === -side);
  const aligned = checked.filter(item => item.trend === side).length;
  const missing = checked.some(item => item.trend === null);
  // Range reversal and trend continuation have different confirmation rules.
  // Neutral is observed data, never a substitute for a missing HTF.
  const range = gold && isRangeRoute(method) && checked.every(item => item.trend === 0);
  const emergingTrend = gold && (method === "trend-pullback" || (method === "break-retest" && GOLD_ADAPTIVE_FRAMES.has(frame) && own?.structureSide === side)) && own?.trend === side && own.efficiency >= .25 && checked.every(item => item.trend === 0);
  // A confirmed local continuation may follow the primary HTF during a broader correction.
  // This is a separate route; the primary must align, and missing data never qualifies.
  const localContinuation = gold && method === "structure-retest" && primary.trend === side && own?.trend === side && own?.structureSide === side && own.efficiency >= .25;
  // A sustained directional move does not need a new one-candle BOS on every close.
  // Primary opposing or missing HTF is still a veto for this route.
  const impulseContinuation = gold && method === "impulse-base-retest" && own?.trend === side && own.efficiency >= .35 &&
    (primary.trend === side || (primary.trend === 0 && !opposition));
  const resume = gold && method === "trend-resume" && own?.trend === side && own.efficiency >= .25 &&
    (primary.trend === side || (primary.trend === 0 && !opposition));
  const rotation = gold && method === RANGE_ROTATION && GOLD_RANGE_ROTATION_FRAMES.has(frame) && own.efficiency < .45 && primary.trend !== -side;
  const specificRange = rangeProfileRoute(method) && !missing && own.efficiency <= .32 && checked.every(item => item.trend === 0 || item.trend === side || item.efficiency < .22);
  const specificContinuation = separateRoute(method) && !rangeProfileRoute(method) && !missing && own.trend === side &&
    (primary.trend === side || (primary.trend === 0 && own.efficiency >= .25)) && !checked.some(item=>item.trend===-side&&item.efficiency>=.30);
  const goldSwingEligible = method === GOLD_SWING_PULLBACK && !missing && primary.trend===side && primary.efficiency>=.18 && !opposition && own.trend===side;
  const channelEligible = method===GOLD_CHANNEL && !missing && own.trend!==-side && !opposition && (aligned>0 || own.structureSide===side);
  const newTrend = [GOLD_TREND,FX_TREND,CRYPTO_TREND,CRYPTO_RETEST].includes(method) && !missing && (method!==FX_TREND || primary.trend===side || !opposition) && own.trend!==-side && primary.trend!==-side && (aligned>0 || own.trend===side && own.efficiency>=.25) && !checked.some(h=>h.trend===-side&&h.efficiency>=.30);
  const cryptoBreakEligible = method===CRYPTO_BREAK && !missing && primary.trend===side && !opposition && own.trend===side;
  const correction = method===GOLD_CORRECTION && !missing && own.efficiency>=.16 && own.structureSide===side && (primary.trend!==-side || (frame!=="5m" && primary.efficiency<.32 && own.trend!==-side));
  const frequencyEligible = frequencyRoute(method) && !missing && !checked.some(h=>h.trend===-side&&h.efficiency>=.30) && (frequencyRange(method) ? own.efficiency<=.42 && (method===CRYPTO_AUCTION ? (primary.trend!==-side || primary.efficiency<.2) : primary.trend!==-side) : own.trend!==-side && (primary.trend===side || (primary.trend===0 && (own.trend===side || own.structureSide===side))));
  // A neutral primary frame can lag a fresh break. The source must already
  // trend in the trigger direction, with support from a closed higher trend
  // or structural break and no opposing higher trend or structure.
  const cryptoTriggerSupport = primary.trend === side ||
    (primary.trend === 0 && checked.some(item => item.trend === side || item.structureSide === side));
  const cryptoTriggerEligible = method === CRYPTO_SWING_TRIGGER && !missing && cryptoTriggerSupport &&
    !opposition && own.trend === side && !checked.some(item => item.structureSide === -side);
  const triggerEligible=method===GOLD_SWING_TRIGGER&&!missing&&own.trend!==-side&&primary.trend!==-side&&!checked.some(h=>h.trend===-side&&h.efficiency>=.30);
  const positionEligible=method===FX_POSITION&&!missing&&own.trend!==-side&&primary.trend!==-side&&(aligned>0||own.trend===side&&own.efficiency>=.25)&&!checked.some(h=>h.trend===-side&&h.efficiency>=.30);
  const horizonEligible=method===FX_HORIZON_RANGE&&!missing&&own.trend!==-side&&primary.trend!==-side&&!checked.some(h=>h.trend===-side&&h.efficiency>=.30);
  const microEligible = gold && frame === "5m" && method===GOLD_M5_MICRO && goldM5MicroHTF({checked,side,own});
  const compactEligible = gold && frame === "5m" && method===GOLD_M5_COMPACT && goldM5CompactHTF({checked,side,own});
  const adaptiveEligible = !missing && (method===REGIME_RECLAIM
    ? own.efficiency<=.36 && primary.trend!==-side && !checked.some(h=>h.trend===-side&&h.efficiency>=.30 || h.structureSide===-side&&h.efficiency>=.25)
    : own.trend===side && (primary.trend===side || (primary.trend===0 && aligned>0)) && !checked.some(h=>h.structureSide===-side&&h.efficiency>=.25));
  const structureEligible=gold && frame==="5m" && goldM5StructureMethod(method) && goldM5StructureHTF({checked,side,own,method});
  const regimeEligible = goldM5StructureMethod(method) ? structureEligible : regimeMethod(method) ? adaptiveEligible : method===GOLD_M5_COMPACT ? compactEligible : method===GOLD_M5_MICRO ? microEligible : method===FX_HORIZON_RANGE ? horizonEligible : method===FX_POSITION ? positionEligible : method===CRYPTO_SWING_TRIGGER ? cryptoTriggerEligible : method===GOLD_SWING_TRIGGER ? triggerEligible : frequencyRoute(method) ? frequencyEligible : method===GOLD_CORRECTION ? correction : [GOLD_TREND,FX_TREND,CRYPTO_TREND,CRYPTO_RETEST].includes(method) ? newTrend : method===CRYPTO_BREAK ? cryptoBreakEligible : method===GOLD_CHANNEL ? channelEligible : method===GOLD_SWING_PULLBACK ? goldSwingEligible : separateRoute(method) ? (specificRange || specificContinuation) : gold ? !missing && (method === RANGE_ROTATION ? rotation : (resume || impulseContinuation || localContinuation || (!opposition && (range || emergingTrend || primary.trend === side || (aligned > 0 && own?.trend === side)))))
    : primary.trend === side && !opposition;
  // A lagging EMA must not override a newly closed opposing structural break.
  // This is a continuation gate; range reversals retain their own edge rules.
  const structureConflict = (gold || profile === "forex") && !isRangeRoute(method) && checked.some(item => item.structureSide === -side);
  const eligible = regimeEligible && !structureConflict;
  return { eligible, aligned, range: range || horizonEligible || specificRange || (frequencyRange(method) && frequencyEligible), emergingTrend, localContinuation: localContinuation || impulseContinuation || resume || rotation || specificContinuation || specificRange || channelEligible || newTrend || correction || frequencyEligible || triggerEligible || cryptoTriggerEligible || positionEligible || horizonEligible || microEligible || compactEligible || structureEligible, checked, reason: eligible ? null : structureConflict ? "Struktur terbaru timeframe atas berlawanan; tunggu retest searah." : opposition ? "Arah timeframe atas berlawanan." : primary.trend === null || (gold && missing) ? "Candle timeframe konfirmasi belum cukup atau kedaluwarsa." : "Tren timeframe atas belum searah." };
}
function macroContext(input, timestamp, market, mode, calendarOnly = false) {
  if (mode === "technical-replay") return { available: true, fresh: true, allowNewSignals: true, blocked: false, bias: "neutral", reason: "Replay teknikal: fundamental historis tidak diuji.", replay: true, knownAt: timestamp };
  let context;
  try { context = typeof input === "function" ? input(timestamp, market) : input; } catch { context = null; }
  if (!context || typeof context !== "object") return { available: false, fresh: false, allowNewSignals: false, blocked: true, bias: "neutral", reason: "Fundamental terverifikasi belum tersedia." };
  if (calendarOnly && context.calendarDecision) context = { ...context, ...context.calendarDecision };
  const knownAt = sec(context.knownAt ?? context.observedAt ?? context.capturedAt);
  const validUntil = sec(context.validUntil ?? context.expiresAt);
  const future = !Number.isFinite(knownAt) || knownAt > timestamp;
  const expired = Number.isFinite(validUntil) && validUntil < timestamp;
  const available = context.available === true && !future;
  const fresh = available && context.fresh === true && !expired;
  return { ...context, knownAt, validUntil, available, fresh, allowNewSignals: fresh && context.allowNewSignals === true && !context.blocked,
    blocked: !fresh || context.blocked === true || context.allowNewSignals !== true,
    reason: future ? "Snapshot fundamental belum diketahui pada waktu evaluasi." : expired ? "Snapshot fundamental kedaluwarsa." : context.reason || null,
    bias: ["bullish", "bearish", "neutral", "mixed"].includes(context.bias) ? context.bias : "mixed" };
}
function setups(bars, values, index, adaptiveGold = false) {
  const b = bars[index], p = bars[index - 1], f = values[index], atr = values[index - 1]?.atr;
  if (!(atr > 0) || index < MIN_BARS - 1) return [];
  const range = b.high - b.low;
  if (range > atr * 2.8 || range < atr * .30) return [];
  // A shock cannot be made harmless by including that same shock in its ATR denominator.
  for (let j = Math.max(1, index - 2); j < index; j++) if (bars[j].high - bars[j].low > values[j - 1].atr * 3.2) return [];
  const result = [];
  for (const direction of [1, -1]) {
    const bullish = direction === 1;
    const body = direction * (b.close - b.open);
    const closePosition = range > 0 ? (bullish ? b.close - b.low : b.high - b.close) / range : 0;
    if (body < atr * .24 || closePosition < .64) continue;
    const confirms = bullish ? b.close > p.high + atr * .02 : b.close < p.low - atr * .02;
    const reclaims = lookback => {
      const prior = extrema(bars, index - lookback, index - 1);
      return direction * (b.close - (bullish ? prior.high : prior.low)) > atr * .02;
    };
    // A liquidity sweep needs a reclaim AND a close through the prior micro swing.
    if (confirms) for (let sweepIndex = index; sweepIndex >= index - 2; sweepIndex--) {
      const sweep = bars[sweepIndex];
      const prior = extrema(bars, sweepIndex - 10, sweepIndex - 1);
      const level = bullish ? prior.low : prior.high;
      const swept = bullish ? sweep.low < level - atr * .04 && sweep.close > level + atr * .06 : sweep.high > level + atr * .04 && sweep.close < level - atr * .06;
      if (!swept) continue;
      const bottomTop = extrema(bars, sweepIndex, index);
      const entry = bullish ? Math.min(b.close - atr * .15, Math.max(level + atr * .05, b.open + body * .25)) : Math.max(b.close + atr * .15, Math.min(level - atr * .05, b.open - body * .25));
      result.push({ method: "liquidity-sweep", direction, entry, structure: bullish ? bottomTop.low : bottomTop.high, anchor: sweep.time, patternQuality: 5,
        confirmationIssue: reclaims(2) ? null : "Sweep belum ditutup melewati struktur dua candle sebelumnya.",
        reasons: ["Sweep likuiditas dan reclaim", "Close melewati struktur mikro"] });
      break;
    }
    // Breakout is never an immediate market entry: wait for a later retest candle.
    let retestSetup;
    for (let breakoutIndex = index - 1; breakoutIndex >= index - 6; breakoutIndex--) {
      const breakout = bars[breakoutIndex];
      const boundary = extrema(bars, breakoutIndex - 12, breakoutIndex - 1);
      const level = bullish ? boundary.high : boundary.low;
      const broke = bullish ? breakout.close > level + atr * .10 && breakout.open <= level + atr * .35 : breakout.close < level - atr * .10 && breakout.open >= level - atr * .35;
      if (!broke || direction * (breakout.close - breakout.open) < atr * .45) continue;
      const retest = bullish ? b.low <= level + atr * .20 && b.close > level + atr * .12 : b.high >= level - atr * .20 && b.close < level - atr * .12;
      if (!retest) continue;
      const retestRange = extrema(bars, breakoutIndex, index);
      if (bullish ? retestRange.low < level - atr * 1.1 : retestRange.high > level + atr * 1.1) continue;
      const held = bars.slice(breakoutIndex + 1, index).every(candle => direction * (candle.close - level) >= 0);
      const resumed = direction * (b.close - p.close) > atr * .02;
      const confirmationIssue = !held ? "Harga sudah ditutup kembali di dalam range sebelum retest." :
        !resumed ? "Retest belum menutup melewati close sebelumnya ke arah breakout." : null;
      const retestPenetration = direction * (level - (bullish ? b.low : b.high));
      const setup = { method: "break-retest", direction, entry: level + direction * atr * .06, structure: bullish ? Math.min(retestRange.low, level - atr * .55) : Math.max(retestRange.high, level + atr * .55), anchor: breakout.time, patternQuality: 4, confirmationIssue, retestPenetration, reasons: ["Break struktur terkonfirmasi", "Retest bertahan dan harga melanjutkan arah breakout"] };
      if (!retestSetup || !confirmationIssue) retestSetup = setup;
      if (!confirmationIssue) break;
    }
    if (retestSetup) result.push(retestSetup);
    // Pullback must follow a directional impulse and then reclaim structure; EMA touch alone cannot signal.
    if (f.trend === direction && f.efficiency >= .18 && confirms) {
      const previous = values[index - 1];
      const touched = bullish ? Math.min(b.low, p.low) <= Math.max(f.fast, previous.fast) + atr * .16 && b.close > f.fast : Math.max(b.high, p.high) >= Math.min(f.fast, previous.fast) - atr * .16 && b.close < f.fast;
      const pulled = bullish ? p.low < bars[index - 2].low || p.close < bars[index - 2].close : p.high > bars[index - 2].high || p.close > bars[index - 2].close;
      let impulse = false;
      for (let j = index - 2; j >= index - 8; j--) if (direction * (bars[j].close - bars[j].open) >= values[j - 1].atr * .55) impulse = true;
      if (touched && pulled && impulse) {
        const swing = extrema(bars, index - 5, index);
        result.push({ method: "trend-pullback", direction, entry: f.fast + direction * atr * .05, structure: bullish ? swing.low : swing.high, anchor: p.time, patternQuality: 3,
          confirmationIssue: reclaims(3) || (adaptiveGold && f.structureSide === direction) ? null : "Pullback belum ditutup melewati swing tiga candle sebelumnya.",
          reasons: ["Tren dan impuls searah", reclaims(3) ? "Pullback menembus swing tiga candle" : "Pullback dengan displacement menembus dua candle"] });
      }
    }
  }
  return result;
}
function goldSweepSetups(bars, values, index, method = GOLD_INTRADAY_METHOD, lookback = 12) {
  const b = bars[index], p = bars[index - 1], atr = values[index - 1].atr;
  if (!(atr > 0) || p.end !== b.time) return [];
  const zone = extrema(bars, index - lookback, index - 1);
  if (zone.high - zone.low < atr * 2.4 || zone.high - zone.low > atr * 8) return [];
  const results = [];
  for (const direction of [1, -1]) {
    const level = direction === 1 ? zone.low : zone.high;
    const extreme = direction === 1 ? b.low : b.high;
    const closeFromExtreme = direction * (b.close - extreme);
    const wick = direction * (b.open - extreme);
    const dip = direction * (level - extreme);
    const range = b.high - b.low;
    const body = direction * (b.close - b.open);
    if (dip < atr * .08 || dip > atr * .8 || wick < atr * .29 || range > atr * 2.2 ||
      closeFromExtreme < range * .70 || direction * (b.close - level) < atr * .20) continue;
    const pattern = rejectionPattern(bars, index, direction, atr);
    if (body < atr * .06 && !pattern) continue;
    const entry = level + direction * atr * .05;
    results.push({ method, direction, entry, structure: extreme, anchor: b.time,
      targetZoneEdge: direction === 1 ? zone.high : zone.low,
      priceAction: { sweep: level }, patternQuality: 8,
      reasons: [`Sweep batas range ${lookback} candle`, "Reclaim level dengan penolakan wick", ...(pattern ? [pattern] : [])] });
  }
  return results;
}

function adaptiveGoldSweeps(bars, values, index, frame) {
  const method = GOLD_SWEEP_METHODS[frame];
  const primary = goldSweepSetups(bars, values, index, method);
  if (!GOLD_ADAPTIVE_FRAMES.has(frame)) return primary;
  // Shorter local range is an additional setup, not a weaker wick or stop rule.
  const secondary = goldSweepSetups(bars, values, index, method, 8);
  return [...primary, ...secondary.filter(s => !primary.some(p => p.direction === s.direction))];
}

// Detect a sustained trend leg after a compact base, even if the last candle
// alone is not a sweep or a large BOS. All inputs are already closed.
function goldImpulseBaseRetests(bars, values, index) {
  const f = values[index], b = bars[index], atr = values[index-1]?.atr;
  if (!(atr > 0) || !f.trend || f.efficiency < .35 || index < MIN_BARS-1) return [];
  const side = f.trend, bullish = side === 1;
  if (side * (b.close-f.fast) <= 0) return [];
  for (let start=index-2; start>=index-4; start--) {
    const base=extrema(bars,start-4,start-1), level=bullish?base.high:base.low;
    const baseWidth=base.high-base.low;
    if (baseWidth>atr*1.8 || baseWidth<atr*.20) continue;
    const leg=bars.slice(start,index+1);
    if (bars.slice(start-4,index+1).some((c,i,a)=>i && c.time!==a[i-1].end)) continue;
    if (leg.some((c,i)=>c.high-c.low>values[start+i-1].atr*2.8)) continue;
    const advance=side*(b.close-bars[start-1].close);
    const directional=leg.filter((c,i)=>side*(c.close-bars[start+i-1].close)>0).length;
    const bodies=leg.map(c=>Math.max(0,side*(c.close-c.open)));
    const totalBody=bodies.reduce((a,b)=>a+b,0);
    // Require multiple genuinely directional bodies, not one breakout spike
    // with a handful of small candles appended to evade the old gate.
    if (bodies.filter(body=>body>=atr*.16).length<3 || Math.max(...bodies)>totalBody*.55) continue;
    const crossed=leg.findIndex(c=>side*(c.close-level)>=atr*.12);
    if (crossed<0 || advance<atr*1.10 || directional<Math.ceil(leg.length*.75)) continue;
    if (leg.slice(crossed).some(c=>side*(c.close-level)<0)) continue;
    const stretch=side*(b.close-level);
    if (stretch<atr*.20 || stretch>atr*1.9) continue;
    // Re-enter near the broken base, not at the current extended close.
    const entry=level+side*atr*.04;
    const structure=bullish?base.low:base.high;
    return [{method:"impulse-base-retest",direction:side,entry,structure,anchor:bars[start-1].time,patternQuality:9,
      reasons:["Impuls berkelanjutan beberapa candle", "Base kompak ditembus dengan close", "Limit pada retest base, bukan mengejar harga"]}];
  }
  return [];
}

// A fresh local trend resumption or repeated range-edge rejection. These are
// distinct routes, not a relaxation of a failed sweep. Require closed, contiguous
// candles, and use actual recent pullback extrema as the invalidation anchor.
function goldRegimeSetups(bars, values, index) {
  const b = bars[index], p = bars[index-1], f = values[index], atr = values[index-1]?.atr;
  if (!(atr > 0) || index < MIN_BARS-1) return [];
  const recent = bars.slice(index-8,index+1);
  if (recent.length !== 9 || recent.some((c,i)=>i && c.time !== recent[i-1].end) ||
      recent.some((c,i)=>c.high-c.low > values[index-9+i].atr*2.8)) return [];
  const results = [], range = b.high-b.low;
  if (range < atr*.22 || range > atr*2.0) return results;
  for (const side of [1,-1]) {
    const bull = side === 1, edge = bull ? b.low : b.high;
    const body = side*(b.close-b.open), quality = side*(b.close-edge)/range;
    if (body < atr*.12 || quality < .60 || side*(b.close-p.close) < atr*.06) continue;
    // One or more actual adverse closes, then two directional closes. A new
    // resumption can qualify even if the last candle has not broken a prior wick.
    const prior = bars[index-2];
    const retrace = bars.slice(index-5,index-1);
    const pulled = retrace.slice(1).some((c,j)=>side*(c.close-retrace[j].close) <= -atr*.10);
    const anchor = bull ? Math.min(...bars.slice(index-4,index+1).map(c=>c.low)) : Math.max(...bars.slice(index-4,index+1).map(c=>c.high));
    const twoCloses = side*(p.close-prior.close) >= atr*.06 && side*(b.close-prior.close) >= atr*.32;
    const priorMove = side*(bars[index-5].close-bars[index-12].close);
    if (f.trend===side && f.efficiency>=.25 && pulled && twoCloses && priorMove>=atr*.60 &&
        side*(b.close-f.fast)>=0 && side*(b.close-f.fast)<=atr*2.5 && side*(b.close-anchor)<=atr*2.2) {
      const entry = b.close-side*atr*.25;
      results.push({method:"trend-resume", direction:side, entry, structure:anchor, anchor:prior.time,
        patternQuality:9, reasons:["Tren lokal dan impuls sebelumnya terkonfirmasi", "Pullback diikuti dua close searah", "Limit retracement dangkal; stop di luar swing"]});
    }
    // In a range, a pair of separate tests of the same edge + rejection is a
    // valid alternative to demanding a penetration/sweep of the lowest wick.
    const zone=extrema(bars,index-16,index-1), width=zone.high-zone.low;
    const level=bull?zone.low:zone.high;
    if (f.trend!==0 || width<atr*2.8 || width>atr*7 || Math.abs(edge-level)>atr*.30 ||
        side*(b.close-level)<atr*.30 || side*(b.open-edge)<atr*.24 || quality<.68) continue;
    const hits=[];
    for(let j=index-16;j<index-1;j++) {
      const probe=bull?bars[j].low:bars[j].high;
      if(Math.abs(probe-level)<=atr*.20 && side*(bars[j].close-level)>=atr*.25 && (!hits.length||j-hits.at(-1)>=3)) hits.push(j);
    }
    if(hits.length<2) continue;
    results.push({method:"range-edge-retest",direction:side,entry:level+side*atr*.10,
      targetZoneEdge:bull?zone.high:zone.low,
      structure:bull?Math.min(level,edge):Math.max(level,edge),anchor:b.time,patternQuality:10,
      reasons:["Range terukur dengan dua tes batas terpisah", "Rejection terkonfirmasi di batas range", "Limit di dekat batas range"]});
  }
  return results;
}

function nearestBarrier(bars, index, entry, direction, atr, clearedAt = null) {
  const candidates = [];
  // Only pivots with both right-hand candles already closed are visible.
  for (let j = Math.max(2, index - 45); j <= index - 2; j++) {
    const b = bars[j];
    const highPivot = b.high > bars[j - 1].high && b.high >= bars[j - 2].high && b.high > bars[j + 1].high && b.high >= bars[j + 2].high;
    const lowPivot = b.low < bars[j - 1].low && b.low <= bars[j - 2].low && b.low < bars[j + 1].low && b.low <= bars[j + 2].low;
    if (direction === 1 && highPivot && b.high > entry + atr * .30 && (clearedAt === null || b.high >= clearedAt)) candidates.push(b.high - atr * .12);
    if (direction === -1 && lowPivot && b.low < entry - atr * .30 && (clearedAt === null || b.low <= clearedAt)) candidates.push(b.low + atr * .12);
  }
  return candidates.length ? (direction === 1 ? Math.min(...candidates) : Math.max(...candidates)) : null;
}
// For the independent continuation route use material swing pivots. Minor
// inside-channel wiggles do not define the outer target; the target is still
// bounded by a confirmed opposing swing or the measured auction boundary.
function materialBarrier(bars, index, entry, direction, atr, clearedAt) {
  const candidates=[];
  for(let j=Math.max(3,index-45);j<=index-3;j++) {
    const b=bars[j], left=bars.slice(j-3,j), right=bars.slice(j+1,j+4);
    const level=direction===1?b.high:-b.low;
    const edge=c=>direction===1?c.high:-c.low;
    const base=c=>direction===1?c.low:-c.high;
    if(level<=direction*clearedAt || level<=direction*entry+atr*.3 || left.some(c=>edge(c)>level)||right.some(c=>edge(c)>=level))continue;
    if(level-Math.max(Math.min(...left.map(base)),Math.min(...right.map(base)))<atr*.85)continue;
    candidates.push(direction*(level-atr*.12));
  }
  return candidates.length?(direction===1?Math.min(...candidates):Math.max(...candidates)):null;
}
// Keep the chosen entry and stop. A tight M5 zone can target the next
// observed level, but an uncleared range edge stays in the way.
function m5TargetExtension({ plan, setup, bars, index, all, htf, atr, tick }) {
  const side = setup.direction, bar = bars[index], close = side * bar.close;
  const zoneEdge = setup.rangeRoof ?? setup.targetZoneEdge;
  const areaEdge = Number.isFinite(zoneEdge) ? side * zoneEdge : null;
  const areaCleared = areaEdge !== null && close >= areaEdge + atr * .15 &&
    side * bars[index - 1].close >= areaEdge + atr * .05;
  const areaCap = areaEdge !== null && !areaCleared ? areaEdge - atr * .12 : Infinity;
  const localPivot = nearestBarrier(bars, index, plan.price, side, atr, bar.close);
  const localWall = localPivot === null ? Infinity : side * localPivot;
  let cap = Math.min(areaCap, localWall), targetFrame = "5m";
  const h1 = all["1h"], j = atOrBefore(h1.bars, bar.end), row = h1.features[j];
  const higherSupports = htf.eligible && h1.available && j >= 49 && bar.end - h1.bars[j].end <= frameSeconds["1h"] &&
    row?.trend === side && row.structureSide !== -side && row.atr > 0 &&
    htf.checked.every(h => h.status === "confirmed" && h.trend !== -side && h.structureSide !== -side);
  if (higherSupports && !Number.isFinite(areaCap)) {
    const observed = extrema(h1.bars, j - 23, j);
    const swing = (side === 1 ? observed.high : -observed.low) - row.atr * .10;
    const pivot = materialBarrier(h1.bars, j, plan.price, side, row.atr, bar.close);
    const higherCap = Math.min(swing, pivot === null ? Infinity : side * pivot);
    if (higherCap > Math.max(close + tick, side * plan.target) && higherCap <= cap) {
      cap = higherCap;
      targetFrame = "1h";
    }
  }
  if (!Number.isFinite(cap)) return null;
  const objective = Math.min(cap, side * plan.price + plan.riskWithCosts * 4 + plan.roundTrip);
  const target = side * (Math.floor(objective / tick + 1e-8) * tick);
  if (target <= 0 || side * target <= Math.max(close + tick, side * plan.target + tick * .5)) return null;
  const netRR = (side * (target - plan.price) - plan.roundTrip) / plan.riskWithCosts;
  if (!(netRR >= 1.5)) return null;
  return { target, netRR, targetFrame, basis: `TP mengikuti struktur ${targetFrame.toUpperCase()}. Entry dan SL mengikuti zona M5.` };
}

function buildCandidate(setup, context) {
  const { market, frame, bars, values, index, all, costs, minScore, mode, evaluatedAt, macroInput, coarseReplay = false, trigger = null, forexTargetProfile = "balanced", goldLiveExecutionFrame = "5m", goldM5ReplayM1 = false, goldStrategy = false, goldProfitProtection = false, goldAdaptiveDirection = false } = context;
  const minRR = market.id === "XAUUSD" && frame === "5m" && !goldLocalMethod(setup.method) ? Math.max(context.minRR, XAU_M5_MIN_NET_RR) : context.minRR;
  const b = trigger?.bar || bars[index], f = values[index], atr = setup.cryptoRegime?.atr ?? values[index - 1].atr, direction = setup.direction, tick = tickFor(market);
  const sourceClosedAt = bars[index].end;
  const decisionAt=trigger?.bar.end ?? sourceClosedAt;
  const intraday = isGoldRangeSweep(setup.method);
  const gold = market.id === "XAUUSD";
  const profile=marketProfile(market);
  const directGold = gold && isDirectGoldMethod(frame, setup.method);
  const sourceReplay = coarseReplay || usesSourceReplay(gold, frame, mode);
  const issuedAt = mode === "live" ? evaluatedAt : decisionAt + (directGold && !sourceReplay ? GOLD_REPLAY_PUBLICATION_DELAY : 0);
  const macro = macroContext(macroInput, issuedAt, market, mode);
  const htf = higherContext(all, frame, decisionAt, direction, f, setup.method, gold, profile);
  // Test the proposed entry and bounded deeper retracement alternatives before
  // publication. Keep the same structural stop anchor and confirmed target wall.
  // No later price/outcome is used to choose an entry. Never edit issued levels.
  const clearedPivot = goldLocalMethod(setup.method) || goldM5StructureMethod(setup.method) || regimeMethod(setup.method) || setup.method===GOLD_M5_COMPACT || setup.method===GOLD_M5_MICRO || (frequencyRoute(setup.method) && !frequencyRange(setup.method)) || (separateRoute(setup.method) && !rangeProfileRoute(setup.method)) || gold && (setup.method === "impulse-base-retest" || setup.method === "structure-retest" || setup.method === "trend-resume" || ((frame !== "5m" && setup.method === "trend-pullback") ||
    (GOLD_ADAPTIVE_FRAMES.has(frame) && f.structureSide === direction && setup.method === "trend-pullback")));
  const clearedAt = clearedPivot ? b.close - (setup.method === "impulse-base-retest" || setup.method === "trend-resume" ? direction * atr * .12 : 0) : null;
  const makePlan = proposedEntry => {
    const price = round(proposedEntry, tick), fee = costModel(market, price, costs);
    const roundTrip = fee.spread + fee.commission;
    const feeRatio = [CRYPTO_AUCTION,CRYPTO_LEG].includes(setup.method) || (profile === "crypto" && regimeMethod(setup.method)) ? .25 : .20;
    const minimumRisk = Math.max(atr * (profile === "crypto" && regimeMethod(setup.method) ? 1.25 : (goldLocalMethod(setup.method)||goldM5StructureMethod(setup.method)) ? .70 : setup.method===GOLD_M5_COMPACT ? .75 : trigger ? .5 : profile === "forex" && ["break-retest",FX_TREND].includes(setup.method) ? 1.25 : isCrypto(market) ? 1.0 : .85), roundTrip / feeRatio, tick * 8);
    const structuralStop = setup.structure - direction * Math.max(atr * (goldLocalMethod(setup.method) ? .30 : .24), fee.spread * 1.5, tick * 3);
    const rawStop=direction === 1 ? Math.min(structuralStop, price - minimumRisk) : Math.max(structuralStop, price + minimumRisk);
    const stop = (frequencyRoute(setup.method)||goldLocalMethod(setup.method)||goldM5StructureMethod(setup.method)||setup.method===GOLD_M5_COMPACT) ? (direction===1?Math.floor(rawStop/tick+1e-8):Math.ceil(rawStop/tick-1e-8))*tick : round(rawStop,tick);
    const risk = Math.abs(price - stop), riskWithCosts = risk + roundTrip + fee.slippage;
    const standardRewardR = goldLocalMethod(setup.method) ? 1.50 : goldM5StructureMethod(setup.method) ? 1.50 : regimeMethod(setup.method) ? 1.50 : gold && frame==="5m" && intraday ? XAU_M5_SWEEP_REWARD_R : gold && frame==="5m" && !intraday && setup.method!=="liquidity-sweep" ? 1.35 : setup.method===GOLD_M5_MICRO ? 1.5 : frequencyRoute(setup.method) ? 1.35 : rangeProfileRoute(setup.method) ? 1.5 : setup.method === GOLD_CORRECTION || setup.method === FX_TREND || setup.method === GOLD_TREND || (profile === "forex" && setup.method === "break-retest") ? 1.45 : [CRYPTO_TREND,CRYPTO_RETEST].includes(setup.method) ? 1.6 : setup.method === GOLD_CHANNEL || setup.method === GOLD_SWING_PULLBACK || setup.method === FX_PULLBACK ? 1.6 : setup.method === CRYPTO_PULLBACK || setup.method === CRYPTO_BREAK ? 1.8 : setup.method === RANGE_ROTATION ? 1.5 : intraday ? GOLD_SWEEP_REWARD_R : setup.method === "range-edge-retest" ? 1.5 : setup.method === "trend-resume" ? 1.6 : 2.0;
    // A BTC volume pullback or weekly breakout retest targets the initial
    // continuation. Keep net RR, fees and the opposing barrier as hard gates.
    const btcPullbackTarget = market.id === "BTCUSDT" && (setup.method === CRYPTO_PULLBACK || (frame === "1w" && setup.method === "break-retest"));
    const rewardR = btcPullbackTarget ? Math.min(standardRewardR, Math.max(minRR + .025, 1.40)) : standardRewardR;
    const desiredTarget = price + direction * (riskWithCosts * rewardR + roundTrip);
    let barrier = nearestBarrier(bars, index, price, direction, atr, (setup.method === RANGE_ROTATION || rangeProfileRoute(setup.method) || frequencyRange(setup.method)) ? b.close : clearedAt);
    if(frequencyRoute(setup.method)||regimeMethod(setup.method)||goldM5StructureMethod(setup.method)||goldLocalMethod(setup.method)) barrier=materialBarrier(bars,index,price,direction,atr,b.close);
    if (setup.method === GOLD_AUCTION_METHODS.range || setup.method === GOLD_M5_EDGE || setup.method === REGIME_RECLAIM || setup.method === RANGE_ROTATION || rangeProfileRoute(setup.method) || frequencyRange(setup.method) || (setup.method===GOLD_M5_COMPACT&&Number.isFinite(setup.rangeRoof))) {
      const rangeTarget = setup.rangeRoof - direction * atr * .12;
      barrier = barrier === null ? rangeTarget : direction === 1 ? Math.min(barrier, rangeTarget) : Math.max(barrier, rangeTarget);
    }
    if(goldMultiMethod(setup.method)&&Number.isFinite(setup.priceAction?.fib?.peak)){
      const fibCap=setup.priceAction.fib.peak-direction*atr*.12;
      barrier=barrier===null?fibCap:direction===1?Math.min(barrier,fibCap):Math.max(barrier,fibCap);
    }
    const baseTarget = round(barrier === null ? desiredTarget : direction === 1 ? Math.min(desiredTarget, barrier) : Math.max(desiredTarget, barrier), tick);
    const fxTarget = profile === "forex" ? forexTargetPlan({market,frame,all,bars,values,index,decisionAt,side:direction,entry:price,baseTarget,roundTrip,riskWithCosts,tick,positionRoute:setup.method===FX_POSITION,horizonRange:setup.method===FX_HORIZON_RANGE?setup:null,targetProfile:forexTargetProfile,requiredRR:minRR,isRange: isRangeRoute(setup.method) || setup.method === "liquidity-sweep" && f.trend!==direction}) : null;
    const target = fxTarget?.target ?? baseTarget;
    const netRR = (direction * (target - price) - roundTrip) / riskWithCosts;
    return {price,fee,roundTrip,stop,risk,riskWithCosts,barrier,target,netRR,rewardR,fxTarget};
  };
  const limitReach = gold && frame === "5m" ? goldLimitReach({bars,index,side:direction,atr}) : null;
  const independentCrypto = cryptoMethod(setup.method);
  const independentPlan = independentCrypto ? cryptoPlan({setup,bars,index,tick,costAt:price=>costModel(market,price,costs),minRR,barrierAt:(entry,a,close)=>materialBarrier(bars,index,entry,direction,a,close)}) : null;
  const expandedCrypto = [CRYPTO_AUCTION,CRYPTO_LEG].includes(setup.method) || (profile === "crypto" && regimeMethod(setup.method));
  const riskCap = independentPlan?.riskCap ?? (expandedCrypto ? 5 : [FX_POSITION,FX_HORIZON_RANGE].includes(setup.method) ? 4 : 3);
  const maximumFeeRatio = independentPlan?.feeRatio ?? (expandedCrypto ? .25 : .20);
  const goldPlanIssue = p => gold ? goldIntradayRiskIssue(frame,p.riskWithCosts,goldAdaptiveDirection) || (goldZoneMethod(setup.method)?goldMultiLocationIssue({entry:p.price,level:setup.priceAction?.level,close:b.close,side:direction,atr}):setup.method===GOLD_M5_MICRO && microPullbackEntryAllowed({bars,index,side:direction,entry:p.price,atr,priceAction:setup.priceAction}) ? null : goldLateEntryIssue({frame,bars,index,side:direction,entry:p.price,atr})) : null;
  // A structurally supported M5 target extension can satisfy the higher RR
  // floor without moving a valid entry or widening its original stop.
  const validPlan = p => {
    const extension = gold && frame === "5m" && !setup.confirmationIssue &&
      (isRangeRoute(setup.method) || setup.method === GOLD_M5_MICRO || Number.isFinite(setup.rangeRoof))
      ? m5TargetExtension({plan:p,setup,bars,index,all,htf,atr,tick}) : null;
    const rr = extension?.netRR ?? p.netRR, target = extension?.target ?? p.target;
    return !goldPlanIssue(p) && (!p.fxTarget || p.fxTarget.netPips+1e-6>=p.fxTarget.minPips) && Number.isFinite(rr) && rr >= minRR && p.risk <= atr*riskCap && p.risk>0 &&
      p.roundTrip<=p.risk*maximumFeeRatio+tick*1e-6 && direction*(b.close-p.price)>=Math.max(atr*.10,tick*2) &&
      direction*(target-b.close)>0 && direction*(p.price-setup.structure)>=atr*.10;
  };
  let plan = independentPlan ?? makePlan(setup.entry);
  const initialRR = plan.netRR;
  // For multi-strategy setups, test the near edge of the confirmed retest
  // before issuing. Prefer an accessible limit only if it stays in the
  // structural zone, preserves or tightens the stop, and meets the same
  // after-cost RR and cap. Do not move a published order or use future bars.
  if(goldZoneMethod(setup.method)){
    const level=setup.priceAction?.level;
    for(const depth of [.18,.28,.40,.55]){
      const next=direction*Math.min(direction*b.close-depth*atr,direction*level+.60*atr);
      if(direction*(next-plan.price)<=tick*.5)continue;
      const candidate=makePlan(next);
      if(direction*(candidate.stop-plan.stop)<-tick*.5||!validPlan(candidate))continue;
      plan=candidate;break;
    }
  }
  // If the new recovery route is blocked by the first opposing pivot,
  // try a deeper limit in the same confirmed base, not an extended target.
  // This improves opportunity coverage without reducing the RR floor.
  if (goldAdaptiveDirection && setup.method === GOLD_RECOVERY_RETEST && !validPlan(plan)) {
    const level = setup.priceAction.level;
    for (const depth of [.12,.24,.35]) {
      const entry = level - direction*atr*depth;
      if (direction*(entry-setup.structure)<.12*atr || direction*(b.close-entry)>1.0*atr) continue;
      const candidate=makePlan(entry);
      if (validPlan(candidate)) {plan=candidate;break;}
    }
  }
  // Prefer a shallower structural retracement only when it passes all the
  // same risk, fee, opposing-pivot, and anti-chase checks. Before publication.
  if(gold && frame==="5m" && !goldLocalMethod(setup.method) && !goldM5StructureMethod(setup.method) && canUseShallowGoldM5Entry(setup.method) && !setup.confirmationIssue && direction*(b.close-plan.price)>atr*.40){
    for(const depth of [.25,.40,.55]){
      const entry=b.close-direction*atr*depth;
      if(direction*(entry-plan.price)<=0||direction*(entry-setup.structure)>atr*1.15)continue;
      const candidate=makePlan(entry);
      if(validPlan(candidate)){plan=candidate;break;}
    }
  }
  // An independently confirmed forex retest may recover an otherwise
  // rejected plan with a closer limit. Keep the same stop anchor and all
  // pip, RR, volatility and fee checks. Never replace a passing old plan.
  if(profile==='forex'&&['5m','15m','30m'].includes(frame)&&!validPlan(plan)&&!setup.confirmationIssue&&[FX_POSITION,FX_MICRO,FX_TREND].includes(setup.method)&&direction*(b.close-plan.price)>atr*.25){
    for(const depth of [.15,.25,.35]){
      const entry=b.close-direction*atr*depth;
      if(direction*(entry-plan.price)<=0||direction*(entry-setup.structure)>atr*riskCap)continue;
      const candidate=makePlan(entry);
      if(validPlan(candidate)){plan=candidate;break;}
    }
  }
  // Preserve all previously passing plans. Try a deeper, still local, entry
  // only for qualified routes when the initial plan has inadequate RR.
  // The maximum extra depth is 0.45 ATR, and total distance is <=1.6 ATR.
  if (!independentCrypto && !goldLocalMethod(setup.method) && !goldM5StructureMethod(setup.method) && (gold || separateRoute(setup.method) || frequencyRoute(setup.method) || [FX_POSITION,FX_HORIZON_RANGE].includes(setup.method)) && !setup.confirmationIssue && (isRegimeRoute(setup.method) || (!validPlan(plan) && (goldPlanIssue(plan) || plan.netRR < minRR || (plan.fxTarget && plan.fxTarget.netPips+1e-6<plan.fxTarget.minPips))))) {
    for(const depth of [.15,.30,.45]) {
      if(validPlan(plan)) break;
      const candidate=makePlan(setup.entry-direction*atr*depth);
      if(direction*(b.close-candidate.price)>atr*1.6 || !validPlan(candidate)) continue;
      plan=candidate; break;
    }
  }
  // For a confirmed continuation, try a limit within the observed decision
  // candle and the ordinary retracement distribution before freezing levels.
  // Range sweeps keep their actual edge. No future fill data is inspected.
  if(limitReach && !goldLocalMethod(setup.method) && !isRangeRoute(setup.method) && !setup.confirmationIssue && f.trend===direction && validPlan(plan) && direction*(b.close-plan.price)>atr*limitReach.preferredDepth){
    const original=plan;
    const depthOptions=[.15,limitReach.preferredDepth,.35,.50,.65,limitReach.maxDepth].sort((a,b)=>a-b);
    for(const depth of depthOptions){
      const price=b.close-direction*atr*depth;
      if(direction*(price-original.price)<=tick||price<b.low||price>b.high||direction*(price-setup.structure)>1.35*atr)continue;
      const candidate=makePlan(price);
      if(direction*(candidate.stop-original.stop)<-tick||!validPlan(candidate))continue;
      if(goldLimitGeometry({close:b.close,entry:candidate.price,target:candidate.target,side:direction,atr,reach:limitReach}))continue;
      plan=candidate;break;
    }
  }
  const zoneM5 = frame === "5m" && (gold || profile === "forex") &&
    (isRangeRoute(setup.method) || setup.method === GOLD_M5_MICRO || Number.isFinite(setup.rangeRoof));
  const originalTarget = plan.target;
  const targetExtension = zoneM5 && !setup.confirmationIssue && !plan.fxTarget?.extended
    ? m5TargetExtension({ plan, setup, bars, index, all, htf, atr, tick }) : null;
  if (targetExtension) {
    const { target, netRR, targetFrame, basis } = targetExtension;
    const fxTarget = plan.fxTarget && { ...plan.fxTarget, target, targetFrame, basis,
      netPips: plan.fxTarget.netPips + direction * (target - originalTarget) / forexPip(market),
      extended: targetFrame !== frame };
    plan = { ...plan, target, netRR, fxTarget };
  }
  const {price,fee,roundTrip,stop,risk,riskWithCosts,barrier,target,netRR,rewardR,fxTarget}=plan;
  const volumeRatio = !trigger && f.averageVolume && Number.isFinite(b.volume) ? b.volume / f.averageVolume : null;
  const displacement = Math.abs(b.close - b.open) / atr;
  const macroAligned = direction === 1 ? macro.bias === "bullish" : macro.bias === "bearish";
  const score = Math.round(clamp((isRegimeRoute(setup.method) ? 66 : 61) + htf.aligned * 6 + (htf.range ? (frame === "1w" ? 10 : 8) : 0) + (htf.emergingTrend ? 6 : 0) + (htf.localContinuation ? 3 : 0) + (f.trend === direction ? 4 : 0) + setup.patternQuality + Math.min(5, displacement * 5) + Math.min(5, Math.max(0, netRR - 1) * 5) + (volumeRatio !== null && volumeRatio >= 1.1 ? 3 : 0) + (macroAligned ? 4 : 0), 0, 100));
  const reasons = setup.confirmationIssue ? [setup.confirmationIssue] : [];
  if(independentCrypto && independentPlan.qualityIssue) reasons.push(independentPlan.qualityIssue);
  if(independentCrypto && direction*(target-b.close)<=tick*2) reasons.push("Crypto: target terlalu dekat atau sudah tercapai saat close.");
  if(independentCrypto && roundTrip+fee.slippage>risk*maximumFeeRatio+tick*1e-6) reasons.push("Crypto: biaya termasuk slippage melampaui batas risiko struktur aktual.");
  if (regimeMethod(setup.method)) { const issue = regimeQualityIssue({bars,values,index,side:direction,rangeRoute:isRangeRoute(setup.method),htf:htf.checked,profile}); if(issue) reasons.push(issue); }
  if (gold) { const planIssue=goldPlanIssue(plan); if(planIssue) reasons.push(planIssue); }
  if (goldStrategy) {
    const issue = goldStrategyMomentumIssue({bars, values, index, side:direction, htf:htf.checked,
      range:isRangeRoute(setup.method)||GOLD_STRATEGY_REVERSALS.has(setup.method), level:goldLocalMethod(setup.method)?setup.priceAction?.level:null, method:setup.method, entry:price, target});
    if (issue) reasons.push(issue);
    const geometry = goldLimitGeometry({close:b.close,entry:price,target,side:direction,atr,reach:limitReach});
    if (geometry) reasons.push(geometry);
  }

  if (gold && frame==='5m') {const issue=goldM5QualityIssue({bars,values,index,side:direction,method:setup.method,htf:htf.checked,rangeRoute:isRangeRoute(setup.method)});if(issue)reasons.push(issue);}
  if (gold) {
    const issue = xauQualityIssue({frame, bars, index, side: direction, atr, method: setup.method, rangeRoute: isRangeRoute(setup.method) || goldStrategy && GOLD_STRATEGY_REVERSALS.has(setup.method), htf: htf.checked});
    if (issue) reasons.push(issue);
  }
  if (gold) { const qualityIssue = continuationQualityIssue({bars,values,index,side:direction,method:setup.method}); if (qualityIssue) reasons.push(qualityIssue); }
  if (profile === "forex" && setup.method === "break-retest" && (f.trend!==direction || direction*(b.close-bars[index-1].close)<atr*.10 || setup.retestPenetration>atr*.45 || direction*(b.close-(direction===1?bars[index-1].high:bars[index-1].low))<atr*.02)) reasons.push("Forex: retest belum cukup bertahan di luar struktur.");
  if (setup.method === CRYPTO_BREAK && risk>atr*2.4) reasons.push("Crypto: breakout terlalu lebar terhadap volatilitas; tunggu retest.");
  if (setup.method === RANGE_ROTATION || frequencyRange(setup.method)) { const issue=rotationPressureIssue(bars,values,index,setup); if(issue) reasons.push(issue); }
  if ((regimeMethod(setup.method)||separateRoute(setup.method)||frequencyRoute(setup.method)) && direction*(target-b.close)<=0) reasons.push("Harga sudah mencapai target pada close setup.");
  if (market.id === "XAUUSD" && setup.retestPenetration > atr * GOLD_MAX_RETEST_PENETRATION_ATR) {
    reasons.push("Retest XAUUSD masuk terlalu jauh kembali ke range breakout.");
  }
  if (gold && setup.method !== GOLD_SIGNAL_METHOD && mode === "live" &&
    macro.dollarTrend?.direction && macro.dollarTrend.direction !== -direction) {
    reasons.push("Arah DXY berlawanan dengan setup sweep atau zona.");
  }
  if (!htf.eligible) reasons.push(htf.reason);
  if (direction * (b.close - price) < Math.max(atr * .10, tick * 2)) reasons.push("Entry bukan limit retracement yang cukup jauh dari close.");
  if (risk > atr * riskCap) reasons.push("SL struktural terlalu jauh dibanding ATR.");
  if (risk <= 0 || direction * (price - stop) <= 0 || direction * (target - price) <= 0) reasons.push("Urutan entry, SL, dan TP tidak valid.");
  if (!Number.isFinite(netRR) || netRR < minRR) reasons.push("Ruang ke zona lawan tidak memenuhi RR bersih minimum.");
  if (fxTarget && fxTarget.netPips+1e-6<fxTarget.minPips) reasons.push(`Forex: ruang target belum mencapai ${fxTarget.minPips} pip bersih.`);
  if (fxTarget && direction*(target-b.close)<=0 && !reasons.includes("Harga sudah mencapai target pada close setup.")) reasons.push("Harga sudah mencapai target pada close setup.");
  if (market.id === "XAUUSD" && direction * (target - b.close) <= 0) reasons.push("Harga sudah mencapai target pada close setup.");
  if (expandedCrypto && direction*(price-setup.structure)<roundTrip/maximumFeeRatio-atr*.24) reasons.push("Crypto auction: biaya tidak tercakup oleh risiko struktur aktual.");
  if (roundTrip > risk * maximumFeeRatio + tick * 1e-6) reasons.push("Biaya terlalu besar terhadap risiko setup.");
  if (volumeRatio !== null && isCrypto(market) && volumeRatio < .55) reasons.push("Partisipasi volume crypto terlalu rendah.");
  if (mode === "live") {
    if (!macro.allowNewSignals) reasons.push(macro.reason || "Fundamental tidak mengizinkan sinyal baru.");
    else if (macro.bias === "mixed") reasons.push("Rilis fundamental saling bertentangan; tunggu kepastian reaksi.");
    else if ((macro.bias === "bearish" && direction === 1) || (macro.bias === "bullish" && direction === -1)) reasons.push("Arah teknikal berlawanan dengan bias fundamental.");
  }
  let postNewsClosedAt = null;
  if (mode === "live" && Number.isFinite(macro.priceConfirmationAfter) && (trigger ? trigger.bar.time : sourceClosedAt) <= macro.priceConfirmationAfter) {
    if (GOLD_SWING_FRAMES.has(frame) && macro.allowNewSignals) postNewsClosedAt=freshSwingNewsClose(all["5m"].bars,all["5m"].features,macro.priceConfirmationAfter,direction,evaluatedAt);
    if (postNewsClosedAt===null) reasons.push("Menunggu close teknikal setelah periode reaksi news; candle sebelum rilis tidak menjadi konfirmasi.");
  }
  // Gold uses the regime-specific HTF policy above; missing HTF is never a live confirmation.
  if (mode === "live" && htf.checked.some(item => item.status === "unavailable")) reasons.push("Konfirmasi multi-timeframe belum lengkap.");
  const scoreFloor = minScore;
  if (score < scoreFloor) reasons.push("Konfluensi teknikal belum memenuhi ambang kualitas.");
  const cryptoSwing = profile === "crypto" && isRegimeRoute(setup.method) && ["30m", "1h", "4h"].includes(frame);
  const expiryBars = goldLocalMethod(setup.method) ? (goldStrategy && frame !== "5m" ? 3 : 5) : goldM5StructureMethod(setup.method) ? 6 : independentCrypto ? (frame === "5m" || frame === "15m" ? 4 : 3) : regimeMethod(setup.method) ? (frame === "5m" || frame === "15m" ? 4 : 3) : setup.method === GOLD_M5_COMPACT || cryptoSwing ? 4
    : fxTarget?.extended ? (frame === "5m" ? 6 : ["15m", "30m", "1h"].includes(frame) ? 4 : 3)
    : isRegimeRoute(setup.method) ? (["5m", "15m"].includes(frame) ? 3 : 2)
    : frame === "1w" ? 3 : frame === "1d" ? 4 : 6;
  const executionTimeframe = mode === "live" ? (gold ? goldLiveExecutionFrame : "5m") : (gold && !sourceReplay) ? (frame==="5m"&&goldM5ReplayM1?"1m":"5m") : trigger?.frame || frame;
  // Source OHLC SIM starts at the next source candle, never on the setup candle.
  // Do not round weekly/daily broker timestamps to an arbitrary UTC boundary.
  const validFrom = mode === "live" || (directGold && !sourceReplay) ? Math.ceil(issuedAt / frameSeconds[executionTimeframe]) * frameSeconds[executionTimeframe] : decisionAt;
  const width = Math.min(atr * .08, risk * .08);
  const signal = {
    id: `${mode === "technical-replay" ? "gm3-sim" : "gm3"}:${market.id}:${frame}:${decisionAt}:${direction === 1 ? "buy" : "sell"}:${setup.method}`,
    setupKey: `${frame}:${setup.method}:${direction}:${setup.anchor}`,
    version: GOLDEN_VERSION, market: market.id, timeframe: frame, executionTimeframe, side: direction === 1 ? "buy" : "sell", method: setup.method,
    mode, tier: mode === "live" ? "GOLDEN" : "TECHNICAL REPLAY", score, scoreMeaning: "Skor konfluensi aturan, bukan probabilitas win.",
    ...(goldProfitProtection ? { profitProtection: true } : {}),
    ...(setup.priceAction ? { priceAction: setup.priceAction } : {}),
    ...(independentCrypto ? {cryptoRegime:setup.cryptoRegime, strategyGeneration:"crypto-v429"} : {}),
    ...(macro.preferredSide ? { dollarPreferenceAligned: macro.preferredSide === (direction === 1 ? "buy" : "sell") } : {}),
    sourceClosedAt, issuedAt, createdAt: issuedAt,
    validFrom,
    expiresAt: Math.min(validFrom + expiryBars * frameSeconds[frame], decisionAt + expiryBars * frameSeconds[frame]),
    entry: cleanNumber(price), entryLow: cleanNumber(price - width), entryHigh: cleanNumber(price + width), sl: cleanNumber(stop), tp: cleanNumber(target),
    risk: cleanNumber(risk), riskWithCosts: cleanNumber(riskWithCosts), netRR: cleanNumber(netRR), atr: cleanNumber(atr), tick,
    costs: fee, ...(fxTarget ? { targetTimeframe:fxTarget.targetFrame, minNetTargetPips:fxTarget.minPips, plannedNetPips:cleanNumber(fxTarget.netPips), extendedForexTarget:fxTarget.extended, forexTargetProfile: fxTarget.profile } : {}), targetBasis: independentCrypto ? `Crypto adaptive structural plan; target up to ${rewardR.toFixed(2)}R net, bounded by confirmed opposite swing/range edge.` : targetExtension?.basis ?? (fxTarget ? fxTarget.basis : market.id === "BTCUSDT" ? `Proyeksi hingga ${rewardR.toFixed(2)}R bersih sebelum pivot lawan.` : gold && frame==="5m" && !intraday && setup.method!=="liquidity-sweep" ? `Proyeksi maksimum ${rewardR}R bersih, dibatasi pivot lawan yang belum ditembus${Number.isFinite(setup.rangeRoof)?" dan batas range":""}.` : setup.method === RANGE_ROTATION ? "Proyeksi hingga 1,5R bersih, dibatasi pivot lawan di depan close dan batas range." : isRegimeRoute(setup.method) ? `Proyeksi ${rewardR}R bersih, dibatasi pivot lawan yang belum ditembus.` : intraday ? `Maksimum ${rewardR.toFixed(2)}R bersih sebelum pivot lawan pada setup sweep range.` : barrier === null ? (clearedPivot ? "2R net projection; no unbroken opposing pivot beyond confirmation close in supplied window" : "2R net projection; no confirmed opposing pivot in supplied window") : "Before nearest confirmed opposing pivot; capped at 2R net"),
    ...(targetExtension ? { targetTimeframe: targetExtension.targetFrame, originalTarget: cleanNumber(originalTarget) } : {}),
    ...(directGold || trigger ? { confirmationClosedAt: decisionAt } : {}),
    ...(trigger ? { triggerTimeframe: trigger.frame, triggerClosedAt: decisionAt, replayResolution: mode==="technical-replay" ? "lower-timeframe trigger OHLC; source swing structure" : `${executionTimeframe.toUpperCase()} live execution` } : {}),
    ...(!gold && !trigger && mode === "technical-replay" && frame!=="5m" ? { replayResolution:"Source OHLC; contiguous M5 where fully covered, including observed tail" } : {}),
    ...(coarseReplay ? { replayResolution: `${frame} source OHLC before M5 coverage; conservative fill model` } : {}),
    ...(postNewsClosedAt!==null ? {postNewsClosedAt} : {}),
    htf: htf.checked, fundamental: { bias: macro.bias, knownAt: cleanNumber(macro.knownAt), reason: macro.reason, eventIds: macro.eventIds || [], replay: mode === "technical-replay",
      ...(macro.dollarTrend ? { dollarTrend: macro.dollarTrend } : {}) },
    reasons: [...setup.reasons, ...(Math.abs(price-round(setup.entry,tick))>tick*.5 ? [`Entry alternatif dipilih sebelum publikasi; RR awal ${initialRR.toFixed(2)}`] : []), "HTF terkonfirmasi", "SL di luar invalidasi struktur + buffer", "TP dan RR setelah biaya"],
    status: "pending", lastEvaluatedAt: issuedAt, filledAt: null, resolvedAt: null, exit: null, r: null, ambiguous: false,
  };
  return { signal, reasons, minimumNetRR: minRR, maximumFeeRatio, technicalEligible: reasons.length === 0 || reasons.every(reason => /fundamental|Snapshot|rilis|Rilis/.test(reason)) };
}

function confirmGoldRetest(proposal, executionBars, bars, index, asOf, mode, minRR) {
  if (proposal.reasons.length) return proposal;
  const { signal, reasons } = proposal;
  const direction = signal.side === "buy" ? 1 : -1;
  const period = frameSeconds["5m"];
  const { atr, tick } = signal;
  const waitUntil = signal.sourceClosedAt + GOLD_CONFIRMATION_BARS * period;
  let cursor = signal.sourceClosedAt;
  let rejectedLevels = false;
  for (const [executionIndex, candle] of executionBars.entries()) {
    if (candle.end <= signal.sourceClosedAt) continue;
    if (candle.end > Math.min(waitUntil, asOf)) break;
    if (candle.time !== cursor) {
      reasons.push("Candle M5 untuk konfirmasi retest tidak berurutan.");
      return proposal;
    }
    cursor = candle.end;
    const probe = direction === 1 ? candle.low : candle.high;
    const favorable = direction === 1 ? candle.high : candle.low;
    if (direction * (probe - signal.sl) <= 0 || direction * (favorable - signal.tp) >= 0) {
      reasons.push("Harga sudah melewati batas setup sebelum retest M5 terkonfirmasi.");
      return proposal;
    }
    const range = candle.high - candle.low;
    const candlePattern = rejectionPattern(executionBars, executionIndex, direction, atr * .45);
    if (range <= 0 || direction * (probe - signal.entry) > atr * .45 ||
      direction * (candle.close - signal.entry) < atr * .05 ||
      (direction * (candle.close - candle.open) < atr * .06 && (signal.method === GOLD_SIGNAL_METHOD || !candlePattern)) ||
      direction * (candle.close - probe) < range * .60) continue;

    if (signal.method !== GOLD_SIGNAL_METHOD) {
      if (!candlePattern && !signal.reasons.includes("Retest area FVG")) continue;
      const earlier = executionBars.slice(Math.max(0, executionIndex - 2), executionIndex);
      if (earlier.length !== 2 || earlier[1].end !== candle.time || earlier[0].end !== earlier[1].time) continue;
      const micro = direction === 1 ? Math.max(...earlier.map(bar => bar.high)) : Math.min(...earlier.map(bar => bar.low));
      if (direction * (candle.close - micro) < atr * .015) continue;
    }

    const entry = round((signal.entry + probe) / 2, tick);
    const risk = direction * (entry - signal.sl);
    const fees = signal.costs.spread + signal.costs.commission;
    const riskWithCosts = risk + fees + signal.costs.slippage;
    const intraday = signal.timeframe === GOLD_INTRADAY_FRAME;
    const rewardR = intraday ? GOLD_M15_CONFIRMED_REWARD_R : GOLD_CONFIRMED_REWARD_R;
    const projected = entry + direction * (riskWithCosts * rewardR + fees);
    const barrier = nearestBarrier(bars, index, entry, direction, atr);
    const tp = round(barrier === null ? projected : direction === 1 ? Math.min(projected, barrier) : Math.max(projected, barrier), tick);
    const netRR = (direction * (tp - entry) - fees) / riskWithCosts;
    if (goldIntradayRiskIssue(signal.timeframe,riskWithCosts) || goldLateEntryIssue({frame:signal.timeframe,bars,index,side:direction,entry,atr}) ||
      risk < Math.max(atr * .45, fees * 5, tick * 8) || risk > atr * 3 ||
      !Number.isFinite(netRR) || netRR < minRR ||
      direction * (candle.close - entry) < Math.max(tick * 2, atr * .05) ||
      direction * (tp - candle.close) <= 0) {
      rejectedLevels = true;
      continue;
    }
    const issuedAt = mode === "live" ? asOf : asOf + GOLD_REPLAY_PUBLICATION_DELAY;
    const width = Math.min(atr * .08, risk * .08);
    return { ...proposal, minimumNetRR: minRR, signal: { ...signal,
      confirmationClosedAt: candle.end, issuedAt, createdAt: issuedAt,
      lastEvaluatedAt: issuedAt, validFrom: Math.ceil(issuedAt / frameSeconds[signal.executionTimeframe]) * frameSeconds[signal.executionTimeframe],
      entry: cleanNumber(entry), entryLow: cleanNumber(entry - width), entryHigh: cleanNumber(entry + width),
      risk: cleanNumber(risk), riskWithCosts: cleanNumber(riskWithCosts), netRR: cleanNumber(netRR), tp: cleanNumber(tp),
      targetBasis: `Maksimum sekitar ${intraday ? "0,75" : "0,5"}R bersih sebelum pivot lawan setelah konfirmasi M5.`,
      reasons: [...signal.reasons, "Retest dikonfirmasi oleh penolakan harga pada close M5",
        ...(signal.method !== GOLD_SIGNAL_METHOD ? ["Close M5 menembus struktur mikro"] : []),
        ...(candlePattern ? [`M5 ${candlePattern}`] : [])],
    } };
  }
  reasons.push(rejectedLevels ? "Ruang entry dan TP setelah konfirmasi M5 tidak memenuhi batas risiko." :
    "Menunggu candle M5 yang mengonfirmasi penolakan harga di area retest.");
  return proposal;
}

/** The same pure virtual execution model is shared by live and replay. */
export function advanceGoldenSignal(original, bar) {
  if (validBar(bar)) {
    const session = wibBeforeBar(original, bar);
    if (session) return session;
  }
  const result = advanceSignal(original, bar, { frameSeconds, validBar, ledgerVersions: LEDGER_VERSIONS });
  const session = validBar(bar) ? wibAfterBar(result, bar) : result;
  // Only cancel still-unfilled limits AFTER consuming an observed candle.
  // Never cancel a known fill retroactively or replace a TP/SL result.
  if (session.goldAdaptiveDirection && session.status === "pending" && bar.closed === true &&
      session.lastEvaluatedAt === bar.end && bar.goldDirectionPressure === (session.side === "buy" ? -1 : 1)) {
    return {...session,status:"cancelled",resolvedAt:bar.end,cancelledAt:bar.end,
      resolution:"Gold: arah struktur M5 berubah sebelum limit terisi; CANCEL, bukan SL."};
  }
  if (!validBar(bar) || bar.closed !== true || bar.end <= original.lastEvaluatedAt || session.lastEvaluatedAt !== bar.end) return session;
  return cutNonGoldOnStructure(session, bar, bar.time, bar.end, bar.nonGoldObservation);
}

function macroAgainst(context, side) {
  return !context.allowNewSignals || context.bias === "mixed" || (side === "buy" && context.bias === "bearish") || (side === "sell" && context.bias === "bullish");
}
const UTC_DAY = 86400;
// Use only the core weekend. Friday close and the actual Sunday reopening
// vary by venue and daylight saving time; gaps there remain unobserved.
function scheduledWeekendClosure(from, to, observedIntraday) {
  if (!Number.isFinite(from) || !(to > from)) return false;
  const day = Math.floor(from / UTC_DAY);
  const weekday = (day + 4) % 7;
  if (weekday !== 6 && weekday !== 0) return false;
  const saturday = (day - (weekday === 0 ? 1 : 0)) * UTC_DAY;
  if (to > saturday + UTC_DAY + 20 * 3600) return false;
  return !observedIntraday.some(bars => {
    const bar = bars[atOrBefore(bars, from) + 1];
    return bar?.time < to;
  });
}
function cancelForGoldNews(prior, cutoff, at, ambiguous) {
  return { ...prior, status: ambiguous ? "unresolved" : "cancelled", resolvedAt: cutoff.at,
    ...(ambiguous ? {} : { cancelledAt: cutoff.at }), lastEvaluatedAt: at,
    resolution: ambiguous ? `NEWS WATCH · ${cutoff.title}. Interval sebelum pembatalan belum memastikan fill.`
      : `NEWS WATCH · ${cutoff.title}. Limit pending dibatalkan sebelum fill.` };
}

function advanceWithMacro(prior, bar, contextInput, market, mode, canSkipClosure, newsWindows = []) {
  if (TERMINAL.has(prior.status) || bar.end <= prior.lastEvaluatedAt) return prior;
  const session = validBar(bar) ? wibBeforeBar(prior, bar) : null;
  if (session) return session;
  if (prior.status === "pending" && newsWindows.length) {
    if (prior.reverseAtActivation) {
      const watch = goldNewsWatch(newsWindows, bar.end);
      if (watch) return cancelForGoldNews(prior, { at: Math.max(prior.createdAt, watch.from), title: watch.title }, bar.end, false);
    }
    const cutoff = goldNewsCutoff(newsWindows, Math.max(prior.createdAt, prior.lastEvaluatedAt), bar.end);
    const validFrom = prior.validFrom ?? prior.createdAt;
    if (cutoff && cutoff.at < prior.expiresAt) {
      if (cutoff.at <= validFrom) return cancelForGoldNews(prior, cutoff, bar.end, false);
      if (cutoff.at <= bar.time) {
        return cancelForGoldNews(prior, cutoff, bar.end, cutoff.at > Math.max(validFrom, prior.lastEvaluatedAt));
      }
      if (bar.time <= Math.max(validFrom, prior.lastEvaluatedAt)) {
        const buy = prior.side === "buy";
        const tick = prior.limitOffset ? 0 : prior.tick || 0;
        if (bar.time >= validFrom && (buy ? bar.open <= prior.entry - tick : bar.open >= prior.entry + tick)) {
          return advanceGoldenSignal(prior, bar);
        }
        const couldFill = validFrom < cutoff.at && (buy ? bar.low <= prior.entry - tick : bar.high >= prior.entry + tick);
        return cancelForGoldNews(prior, cutoff, bar.end, couldFill);
      }
    }
  }
  if (bar.time < Math.max(prior.createdAt, prior.validFrom ?? prior.createdAt)) {
    return xauBeforeValidity(prior, bar, bar.end) ?? prior;
  }
  const cursor = Math.max(prior.lastEvaluatedAt, prior.validFrom ?? prior.createdAt);
  if (canSkipClosure?.(cursor, bar.time)) {
    prior = { ...prior, lastEvaluatedAt: bar.time, replayWeekendGaps: (prior.replayWeekendGaps ?? 0) + 1 };
  }
  // Check continuity BEFORE a news cancellation, so a missing interval cannot hide a loss.
  if (bar.time > Math.max(prior.lastEvaluatedAt, prior.validFrom ?? prior.createdAt)) return advanceGoldenSignal(prior, bar);
  if (prior.status !== "pending" || mode !== "live") return advanceGoldenSignal(prior, bar);
  const atOpen = macroContext(contextInput, bar.time, market, mode, true);
  if (macroAgainst(atOpen, prior.side)) return { ...prior, status: Number.isFinite(atOpen.knownAt) ? "cancelled" : "unresolved", resolvedAt: bar.time, lastEvaluatedAt: bar.end, resolution: atOpen.reason || "Fundamental tidak mengizinkan limit sebelum candle ini dibuka." };
  const atEnd = macroContext(contextInput, bar.end, market, mode, true);
  const windows = [...(atOpen.entryBlackouts || []), ...(atEnd.entryBlackouts || [])];
  const starts = windows.filter(window => Number.isFinite(window.from) && Number.isFinite(window.knownAt) && window.knownAt <= window.from && window.from > bar.time && window.from < bar.end).map(window => window.from);
  if (macroAgainst(atEnd, prior.side)) starts.push(Number.isFinite(atEnd.blackout?.from) ? Math.max(bar.time, atEnd.blackout.from) : bar.end);
  if (!starts.length) return advanceGoldenSignal(prior, bar);
  const cutoff = Math.min(...starts);
  if (prior.reverseAtActivation) {
    return { ...prior, status: "cancelled", resolvedAt: cutoff, lastEvaluatedAt: bar.end,
      resolution: "Aktivasi market virtual ditahan oleh penghentian fundamental." };
  }
  const direction = prior.side === "buy" ? 1 : -1, tick = prior.limitOffset ? 0 : prior.tick || 0;
  const filledAtOpen = direction === 1 ? bar.open <= prior.entry - tick : bar.open >= prior.entry + tick;
  if (filledAtOpen) return advanceGoldenSignal(prior, bar); // Position existed before the cutoff: fixed SL/TP still apply.
  const couldFill = direction === 1 ? bar.low <= prior.entry - tick : bar.high >= prior.entry + tick;
  return { ...prior, status: couldFill ? "unresolved" : "cancelled", resolvedAt: cutoff, lastEvaluatedAt: bar.end,
    resolution: couldFill ? "Candle melintasi penghentian limit/news dan harga entry. Urutan fill/cancel tidak diketahui; hasil tidak dihitung WIN/LOSS." : "Limit dibatalkan pada penghentian fundamental; candle tidak menyentuh entry." };
}

// A larger same-feed candle can resolve a position already filled on M5
// when it starts at the first unobserved instant. The live pending/news path
// still needs M5 to time the fill. The broker can have finer executions.
function advanceLivePosition(prior, fine, gapFrames, contextInput, market, newsWindows, observe = (_,bar) => bar) {
  let position = prior, index = atOrBefore(fine, prior.lastEvaluatedAt) + 1;
  while (!TERMINAL.has(position.status)) {
    const cursor = Math.max(position.lastEvaluatedAt, position.createdAt, position.validFrom ?? position.createdAt);
    const next = fine[index];
    if (next?.time < cursor) {
      position = xauBeforeValidity(position, next, next.end) ?? position;
      index++;
      continue;
    }
    if (position.status === "active" && next?.time !== cursor) {
      const fallback = gapFrames.find(({ bars }) => bars.has(cursor));
      if (fallback) {
        const bar = fallback.bars.get(cursor);
        // A coarse response with inconsistent overlapping M5 prices is
        // unusable. Never throw away evidence of a finer price crossing.
        const last = atOrBefore(fine, bar.end) + 1;
        if (fine.slice(index, last).every(item => item.high <= bar.high && item.low >= bar.low)) {
          position = advanceGoldenSignal(position, bar);
          if (OUTCOMES.has(position.status)) {
            return { ...position, outcomeTimeframe: fallback.frame };
          }
          index = last;
          continue;
        }
      }
    }
    if (!next) break;
    position = advanceWithMacro(position, observe(position,next), contextInput, market, "live", undefined, newsWindows);
    index++;
  }
  return position;
}

export function summarizeGoldenSignals(signals, mode = "live") {
  signals = signals.filter(signal => !signal.reverseAtActivation);
  const closed = signals.filter(s => OUTCOMES.has(s.status) && Number.isFinite(s.r)).sort((a, b) => a.resolvedAt - b.resolvedAt || a.id.localeCompare(b.id));
  const wins = closed.filter(s => s.r > 0).length, losses = closed.filter(s => s.r < 0).length;
  const total = closed.length, profit = closed.reduce((sum, s) => sum + Math.max(0, s.r), 0), loss = -closed.reduce((sum, s) => sum + Math.min(0, s.r), 0);
  let equity = 0, peak = 0, drawdown = 0;
  for (const s of closed) { equity += s.r; peak = Math.max(peak, equity); drawdown = Math.max(drawdown, peak - equity); }
  const p = total ? wins / total : 0, z = 1.959963984540054, divisor = 1 + z * z / Math.max(total, 1);
  const centre = (p + z * z / (2 * Math.max(total, 1))) / divisor;
  const margin = z * Math.sqrt(p * (1 - p) / Math.max(total, 1) + z * z / (4 * Math.max(total, 1) ** 2)) / divisor;
  return {
    totalSignals: signals.length, closed: total, wins, losses, flat: total - wins - losses,
    takeProfits: closed.filter(s => s.status === "tp").length,
    stopLosses: closed.filter(s => s.status === "sl").length,
    cutLosses: closed.filter(s => s.status === "cut" && s.r < 0).length,
    earlyExits: closed.filter(s => s.status === "cut" && s.r >= 0).length,
    cutProfits: closed.filter(s => s.status === "cut" && s.r > 0).length,
    breakEvenExits: closed.filter(s => s.status === "cut" && s.r === 0).length,
    pending: signals.filter(s => s.status === "pending").length, active: signals.filter(s => s.status === "active").length,
    expired: signals.filter(s => s.status === "expired").length, cancelled: signals.filter(s => s.status === "cancelled").length, unresolved: signals.filter(s => s.status === "unresolved").length,
    winRate: total ? cleanNumber(100 * p) : null, winRateCI95: total ? [cleanNumber(100 * Math.max(0, centre - margin)), cleanNumber(100 * Math.min(1, centre + margin))] : null,
    netR: cleanNumber(equity), expectancyR: total ? cleanNumber(equity / total) : null, profitFactor: loss > 0 ? cleanNumber(profit / loss) : null, profitFactorUnbounded: total > 0 && loss === 0 && profit > 0,
    maxDrawdownR: cleanNumber(drawdown), ambiguousBars: closed.filter(s => s.ambiguous).length,
    targetWinRate: 80, targetWinRateRange: [70, 80], observedAtLeast70: total > 0 && p >= .7, observedAtLeast80: total > 0 && p >= .8, targetVerified: false,
    validationStatus: total < 100 ? "insufficient-sample" : "requires-independent-out-of-sample-and-forward-validation",
    mode, statisticalNote: "CI Wilson bersifat deskriptif; sinyal antar-timeframe berkorelasi, sehingga asumsi sampel independen tidak terpenuhi.",
    equityModel: "1R per sinyal; drawdown ini bukan drawdown akun/portofolio dengan posisi bertumpuk.",
    sampleStart: signals.length ? Math.min(...signals.map(s => s.createdAt)) : null, sampleEnd: closed.length ? closed.at(-1).resolvedAt : null,
  };
}
function validSeed(signal, market, mode) {
  return signal && LEDGER_VERSIONS.has(signal.version) && signal.market === market.id && signal.mode === mode && GOLDEN_FRAMES.includes(signal.timeframe)
    && typeof signal.id === "string" && [signal.entry, signal.sl, signal.tp, signal.createdAt, signal.lastEvaluatedAt, signal.expiresAt].every(Number.isFinite)
    && ["buy", "sell"].includes(signal.side) && ["pending", "active", ...TERMINAL].includes(signal.status)
    && (signal.side === "buy" ? signal.sl < signal.entry && signal.tp > signal.entry : signal.sl > signal.entry && signal.tp < signal.entry);
}

/**
 * Canonical frames only: chart timeframe is intentionally absent from the API.
 * Live mode rechecks recent closed-source setups at NOW, never backfills.
 * previousSignals is the immutable issued ledger; retaining it across polls is
 * necessary for outcomes beyond a sliding data window. Nothing executes orders.
 */
export function evaluateGoldenSignals({ market: rawMarket, frames: inputFrames = {}, asOf = Date.now() / 1000, fundamental = null, macroAt, mode = "live", costs, previousSignals = [], frameAvailability = {}, options = {} } = {}) {
  const market = marketInfo(rawMarket);
  if (!market?.id) throw new Error("Market wajib memiliki id.");
  const evaluatedAt = sec(asOf);
  if (!Number.isFinite(evaluatedAt) || evaluatedAt < 0) throw new Error("asOf harus timestamp yang valid.");
  if (!["live", "technical-replay"].includes(mode)) throw new Error("Mode engine tidak dikenal.");
  const profile = marketProfile(market);
  // Legacy option is retained only for deterministic comparison/regression.
  const newCrypto = profile === "crypto" && options.cryptoStrategy !== "legacy-v428";
  const forexTargetProfile = ["balanced", "extended", "intraday"].includes(options.forexTargetProfile)
    ? options.forexTargetProfile : defaultForexTargetProfile(market);
  const gold = profile === "gold";
  const replayFrom = gold && mode === "technical-replay" && Number.isFinite(options.replayFrom)
    ? Math.min(evaluatedAt, options.replayFrom) : -Infinity;
  const goldStrategy = gold && options.goldStrategy !== "legacy-v434";
  // Explicit production policy; legacy replay callers can still reproduce v4.48 rules.
  const shiftedLimitPolicy = Boolean(limitOffset(market.id)) && options.shiftedLimitPolicy === true;
  const goldM5ReverseOnActivation = !shiftedLimitPolicy && gold && options.goldM5ReverseOnActivation === true;
  const goldM15ReverseOnActivation = market.id === "XAUUSD" && options.goldM15ReverseOnActivation === true;
  const goldM30ReverseOnActivation = market.id === "XAUUSD" && options.goldM30ReverseOnActivation === true;
  const goldH1ReverseOnActivation = market.id === "XAUUSD" && options.goldH1ReverseOnActivation === true;
  const reverseEnabledFor = frame => ({"5m":goldM5ReverseOnActivation,"15m":goldM15ReverseOnActivation,"30m":goldM30ReverseOnActivation,"1h":goldH1ReverseOnActivation})[frame] === true;
  const nonGoldProtection = nonGoldProtectedMarket(market) && options.nonGoldProtection === true;
  const wibSessionPolicy = options.wibSessionPolicy === true;
  const goldAdaptiveDirection = gold && options.goldAdaptiveDirection === true && !goldM5ReverseOnActivation;
  const goldEntryConfirmation = goldStrategy && options.goldEntryConfirmation !== false;
  const goldProfitProtection = goldStrategy && options.goldProfitProtection !== false;
  const goldStructureGuard = goldStrategy && options.goldStructureGuard !== false;
  const goldRiskSelection = goldStrategy && options.goldRiskSelection !== false;
  const useGoldNews = goldStrategy && options.goldNewsProtection !== false;
  const goldConflictPolicy = goldStrategy && options.goldConflictPolicy !== false;
  const limit = candleLimit(market), all = {}, coverage = {};
  for (const frame of GOLDEN_FRAMES) {
    const bars = prepare(inputFrames[frame], frame, limit, evaluatedAt).filter(bar=>!gold || frame!=="5m" || bar.end-bar.time===300);
    all[frame] = { bars, features: features(bars), available: frameAvailability[frame]?.available !== false };
    const availability = frameAvailability[frame];
    coverage[frame] = { bars: bars.length, cap: limit, sufficient: bars.length >= MIN_BARS, first: bars[0]?.time ?? null, lastClosedAt: bars.at(-1)?.end ?? null, status: availability?.available === false ? "unavailable" : bars.length < MIN_BARS ? "insufficient" : evaluatedAt - bars.at(-1).end > frameSeconds[frame] ? "stale" : "ready", reason: availability?.reason || null, checkedAt: availability?.checkedAt ?? null };
  }
  // Use the latest closed source bar at each execution timestamp, not the
  // latest bar of the full dataset (would leak future information in replay).
  const sourceObservations = new Map();
  const observeNonGold = (position, bar) => {
    if (!nonGoldProtection || !position.nonGoldProtection || !bar.closed) return bar;
    const data = all[position.timeframe];
    const i = data?.available ? atOrBefore(data.bars,bar.end) : -1;
    if (i < 0 || bar.end-data.bars[i].end > frameSeconds[position.timeframe]) return bar;
    const key = `${position.timeframe}:${i}`;
    if (!sourceObservations.has(key)) sourceObservations.set(key,nonGoldSourceObservation(data,i,position.timeframe,market.id));
    return {...bar,nonGoldObservation:sourceObservations.get(key)};
  };
  const m5Data = all["5m"];
  if (goldAdaptiveDirection) for (let i=7;i<m5Data.bars.length;i++) {
    const side = goldDirectionPressure(m5Data.bars,m5Data.features,i);
    m5Data.bars[i].goldDirectionPressure = side;
  }
  for (let i = 14; i < m5Data.bars.length; i++) {
    const bar = m5Data.bars[i], previous = m5Data.bars[i - 1];
    if (bar.time === previous.end && bar.end - bar.time === frameSeconds["5m"] &&
        previous.end - previous.time === frameSeconds["5m"]) {
      bar.pendingVolatilityReference = { atr: m5Data.features[i - 1].atr, previousClose: previous.close };
    }
  }
  const checkedM5At = frameAvailability["5m"]?.checkedAt;
  const rawM5 = Array.isArray(inputFrames["5m"]) ? inputFrames["5m"] : inputFrames["5m"]?.bars;
  const latestClosedM5 = m5Data.bars.at(-1);
  const rawForming = mode === "live" && m5Data.available && m5Data.bars.length >= 14 &&
      Number.isFinite(checkedM5At) && evaluatedAt - checkedM5At >= 0 && evaluatedAt - checkedM5At <= 90
    ? rawM5?.findLast(bar => bar.closed === false && sec(bar.time) === latestClosedM5?.end &&
      sec(bar.time) <= checkedM5At && evaluatedAt < sec(bar.time) + frameSeconds["5m"]) : null;
  const formingM5 = rawForming ? { ...rawForming, time: sec(rawForming.time),
    pendingVolatilityReference: { atr: m5Data.features.at(-1).atr, previousClose: latestClosedM5.close } } : null;
  // Optional same-feed M1 is an execution-only input. It never generates
  // M1 signals or expands the 180-bar cap on any strategy timeframe.
  const m1 = gold ? prepare(inputFrames["1m"], "1m", limit, evaluatedAt).filter(b=>b.end-b.time===60) : [];
  const m1Available=gold && frameAvailability["1m"]?.available!==false && m1.length>0;
  if (goldAdaptiveDirection) for (const b of m1) {
    const i=atOrBefore(m5Data.bars,b.end);
    if (i>=7 && b.end-m5Data.bars[i].end<=300) b.goldDirectionPressure=m5Data.bars[i].goldDirectionPressure;
  }
  const m1Features=features(m1), m1Latest=m1.at(-1), m1CheckedAt=frameAvailability["1m"]?.checkedAt;
  const m1Recent=m1.slice(-15);
  const m1Ready=mode==="live" && m1Available && m1Recent.length===15 && m1Recent.every((b,i)=>!i||b.time===m1Recent[i-1].end) &&
    Number.isFinite(m1CheckedAt) && m1CheckedAt>=m1Latest.end && evaluatedAt-m1CheckedAt>=0 && evaluatedAt-m1CheckedAt<=60 &&
    evaluatedAt-m1Latest.end>=0 && evaluatedAt-m1Latest.end<=75 && m1Latest.end>=(latestClosedM5?.end??Infinity);
  for(let i=14;i<m1.length;i++)if(m1[i].time===m1[i-1].end) m1[i].pendingVolatilityReference={atr:m1Features[i-1].atr,previousClose:m1[i-1].close};
  if(gold && inputFrames["1m"]) {
    all["1m"]={bars:m1,features:m1Features,available:m1Available};
    coverage["1m"]={bars:m1.length,cap:limit,sufficient:m1Recent.length===15,first:m1[0]?.time??null,lastClosedAt:m1Latest?.end??null,status:m1Ready||(mode==="technical-replay"&&m1Available&&m1Recent.length===15)?"ready":m1Available?"stale":"unavailable",reason:"Execution only; M5 fallback for new signals if M1 unavailable",checkedAt:m1CheckedAt??null};
  }
  const rawM1=Array.isArray(inputFrames["1m"])?inputFrames["1m"]:inputFrames["1m"]?.bars;
  const rawFormingM1=m1Ready ? rawM1?.findLast(b=>b.closed===false&&sec(b.time)===m1Latest.end&&sec(b.time)<=m1CheckedAt&&evaluatedAt<sec(b.time)+60) : null;
  const formingM1=rawFormingM1?{...rawFormingM1,time:sec(rawFormingM1.time),pendingVolatilityReference:{atr:m1Features.at(-1).atr,previousClose:m1Latest.close}}:null;
  const goldLiveExecutionFrame=m1Ready?"1m":"5m";
  // Replay can use only the actual fine history in the diagnostic. Do not
  // infer one-minute candles from M5 OHLC or decide eligibility from future bars.
  const m1ReplayBars=gold && mode==="technical-replay" && m1Available ? m1.slice(m1.findIndex(b=>b.time%300===0)<0?m1.length:m1.findIndex(b=>b.time%300===0)) : [];
  const m1ReplayReady=clock=>{
    const j=atOrBefore(m1ReplayBars,clock); if(j<14||m1ReplayBars[j].end!==clock)return false;
    return m1ReplayBars.slice(j-14,j+1).every((b,i,a)=>!i||b.time===a[i-1].end);
  };
  const observedIntraday = GOLDEN_FRAMES.filter(frame => frameSeconds[frame] <= frameSeconds["1h"]).map(frame => all[frame].bars);
  const canSkipClosure = mode === "technical-replay" && (gold || profile === "forex")
    ? (from, to) => scheduledWeekendClosure(from, to, observedIntraday) : undefined;
  const gapFrames = mode === "live" ? ["15m", "30m", "1h"]
    .filter(frame => all[frame].available)
    .map(frame => ({ frame, bars: new Map(all[frame].bars
      .filter(bar => bar.end - bar.time === frameSeconds[frame])
      .map(bar => [bar.time, bar])) })) : [];
  const contextInput = macroAt || fundamental;
  const minScore = clamp(Number(options.minScore) || (gold ? GOLD_DEFAULT_MIN_SCORE : 82), 75, 100);
  const minRR = clamp(Number(options.minRR) || 1.45, 1.25, 4);
  const requestedMinRR = Number(options.minRR) || 0;
  const goldConfirmationMinRR = Math.max(GOLD_CONFIRMED_MIN_R, requestedMinRR);
  const goldSweepMinRR = Math.max(GOLD_SWEEP_MIN_R, requestedMinRR);
  const seeded = new Map();
  const m5ByTime = new Map(m5Data.bars.map(bar => [bar.time, bar]));
  for (const item of previousSignals) if (validSeed(item, market, mode)) {
    const record = gold && m5Data.available ? correctLegacyXauOutcome(item, m5ByTime) : item;
    // Terminal history remains immutable. Retire only an unfilled hidden reverse trigger.
    let retained = {...record, reasons:[...(record.reasons || [])]};
    if (!TERMINAL.has(retained.status)) {
      if (wibSessionPolicy) retained.wibSessionPolicy = true;
      if (goldAdaptiveDirection && ["5m","15m"].includes(retained.timeframe)) retained.goldAdaptiveDirection = true;
      if (!shiftedLimitPolicy && goldAdaptiveDirection && retained.timeframe === "5m" && retained.status === "pending" && retained.reverseAtActivation) {
        retained = {...retained, status:"cancelled", resolvedAt:evaluatedAt, cancelledAt:evaluatedAt,
          lastEvaluatedAt:evaluatedAt, resolution:"Upgrade: pemicu market reverse lama yang belum terisi dihentikan."};
      }
    }
    seeded.set(item.id, retained);
  }
  const warnings = [], rejections = [], candidates = [], signals = [], diagnostics = {};
  const snapshot = macroContext(contextInput, evaluatedAt, market, mode);
  const newsWindows = useGoldNews ? goldNewsWindows([
    ...(Array.isArray(options.newsSchedule) ? options.newsSchedule : []),
    ...(snapshot.entryBlackouts ?? []),
  ], evaluatedAt) : [];
  const newsWatch = goldNewsWatch(newsWindows, evaluatedAt);
  const pendingContext = snapshot.calendarDecision ? macroContext(contextInput, evaluatedAt, market, mode, true) : snapshot;
  const seen = new Set(seeded.keys()), setupKeys = new Set([...seeded.values()].map(s => s.setupKey));
  const conflictBook = [];
  const scheduled = [];
  const finalize = [];
  function observedConflictPrice(prior, at) {
    const cursor = prior.lastEvaluatedAt;
    const tf = prior.executionTimeframe;
    if (mode === "live") {
      const minute = tf === "1m";
      const forming = minute ? formingM1 : formingM5;
      const checkedAt = minute ? m1CheckedAt : checkedM5At;
      if (forming?.time === cursor && checkedAt <= at && checkedAt - cursor >= 0 && at - checkedAt <= 30) {
        return { bar: forming, at: checkedAt, frame: minute ? "1m" : "5m" };
      }
      // Without an intrabar snapshot, a pending limit may already have filled.
      if (prior.status === "pending" && at !== cursor) return null;
    }
    if (at - cursor < 0 || at - cursor > (mode === "live" ? 5 : GOLD_REPLAY_PUBLICATION_DELAY)) return null;
    for (const frame of [...new Set([...(tf === "1m" ? ["1m"] : []), "5m", ...(mode === "live" ? [] : [tf])])]) {
      const data = all[frame];
      if (!data?.available) continue;
      const bar = data.bars[atOrBefore(data.bars, cursor)];
      if (bar?.end === cursor) return { bar, at: cursor, frame };
    }
    return null;
  }
  const openSignals = () => conflictBook.flatMap(book => book.signals).filter(s => ["pending", "active"].includes(s.status));
  function directionRank(signal, at) {
    const side = plannedSide(signal) === "buy" ? 1 : -1;
    const structure = frame => {
      const data = all[frame];
      const i = data?.available ? atOrBefore(data.bars, at) : -1;
      return i >= 0 && at-data.bars[i].end <= frameSeconds[frame] ? (data.features[i]?.structureSide || 0) : 0;
    };
    return (Number(signal.score) || 0) + 8 * side * structure(signal.timeframe) + 4 * side * structure("5m");
  }
  function applyConflictChanges(changes) {
    for (const change of changes) {
      const book = conflictBook.find(item => item.signals.some(row => row.id === change.id));
      if (book) book.signals[book.signals.findIndex(row => row.id === change.id)] = change;
    }
  }
  function migrateOldPending(at) {
    // Only amend still-unfilled old orders after consuming all available candles.
    // A forming-bar touch or missing price evidence must not become a fake cancellation.
    for (const prior of openSignals()) {
      if (prior.status !== "pending" || prior.limitOffset || prior.createdAt > at || Number.isFinite(prior.filledAt)) continue;
      const observation = observedConflictPrice(prior, at);
      if (!observation || !validBar(observation.bar)) continue;
      const side = prior.side === "buy" ? 1 : -1;
      if (!observation.bar.closed && at > (prior.validFrom ?? prior.createdAt) &&
          (side === 1 ? observation.bar.low <= prior.entry : observation.bar.high >= prior.entry)) continue;
      const shifted = offsetPendingLimit(prior, costModel(market, prior.entry - side * limitOffset(market.id), costs ?? prior.costs), reverseEnabledFor(prior.timeframe));
      const validFrom = Math.ceil(at / frameSeconds[prior.executionTimeframe || prior.timeframe]) * frameSeconds[prior.executionTimeframe || prior.timeframe];
      if (!shifted || validFrom >= prior.expiresAt || side * (observation.bar.close - shifted.entry) <= 0 || side * (shifted.tp - observation.bar.close) <= 0) {
        applyConflictChanges([{ ...prior, reverseAtActivation: undefined, status: "cancelled", cancelledAt: at, resolvedAt: at, lastEvaluatedAt: at,
          resolution: "Upgrade offset: limit lama belum terisi; level baru tidak lagi valid atau waktu habis." }]);
      } else {
        applyConflictChanges([{ ...shifted, version: GOLDEN_VERSION, createdAt: at, issuedAt: at, validFrom, lastEvaluatedAt: at,
          limitOffset: {...shifted.limitOffset, amendedAt: at, previousCreatedAt: prior.createdAt},
          resolution: "Upgrade offset: limit lama terverifikasi belum terisi; level baru berlaku prospektif." }]);
      }
    }
  }
  function resolveExistingDirections(at) {
    const open = openSignals().filter(s => s.createdAt <= at).sort((a,b) => directionRank(b,at)-directionRank(a,at) || a.createdAt-b.createdAt || a.id.localeCompare(b.id));
    const winner = open[0];
    if (!winner || !open.some(s => plannedSide(s) !== plannedSide(winner))) return;
    const conflict = planGoldConflict({ signal: {...winner, createdAt: at}, existing: open, allFrames: true, force: true,
      priorStructure: () => 0, quote: prior => observedConflictPrice(prior, at) });
    if (!conflict.reason) applyConflictChanges(conflict.changes);
    else if (at === evaluatedAt) warnings.push(`Konflik lama: ${conflict.reason} Tidak mengarang fill atau harga exit.`);
  }
  for (const frame of GOLDEN_FRAMES) {
    const { bars, features: values } = all[frame];
    const diagnostic = diagnostics[frame] = { evaluated: 0, patterns: 0, rejected: 0, published: 0 };
    const newGoldFrame = goldStrategy && GOLD_STRATEGY_FRAMES.includes(frame);
    const coordinated = shiftedLimitPolicy || goldConflictPolicy && newGoldFrame;
    const allowsGoldStacking = newGoldFrame && (frame === "5m" || frame === "15m");
    const routeStats=gold&&(newGoldFrame||["5m","15m"].includes(frame))?Object.create(null):null;
    const routeRow=method=>routeStats[method]??=( { patterns:0, publishedOnScan:0, rejected:0, rejectionReasons:{}, outcomes:{}, filled:0, totalRecords:0 });
    if(routeStats&&options.goldMultiStrategy!==false)for(const method of GOLD_MULTI_METHODS)routeRow(method);
    if (newGoldFrame) for (const method of Object.values(GOLD_AUCTION_METHODS)) routeRow(method);
    const frameSignals = [...seeded.values()].filter(s => s.timeframe === frame);
    const sourceReplay = usesSourceReplay(gold, frame, mode);
    const m5=all["5m"].bars;
    const triggerFrame=gold?GOLD_TRIGGER_FRAMES[frame]:profile==="crypto"?CRYPTO_TRIGGER_FRAMES[frame]:null;
    const triggerData=triggerFrame?all[triggerFrame]:null;
    const triggerBars=triggerData?.available!==false ? triggerData?.bars||[] : [];
    const triggerSteps=triggerBars.map((b,j)=>({source:atOrBefore(bars,b.end),clock:b.end,triggerIndex:j})).filter(x=>x.source>=MIN_BARS-1 && x.triggerIndex>=MIN_BARS-1);
    const canTrigger=!newCrypto && triggerSteps.length>0;
    // M15 patterns confirmed on their source bar can replay before M5 starts.
    // M30 keeps its existing source-only route eligibility. All patterns that
    // need M5 confirmation still use observed M5.
    const firstM5 = all["5m"].available ? m5[0]?.time : undefined;
    const replayGoldIntraday = gold && mode === "technical-replay" && ["15m", "30m"].includes(frame);
    const coarseBoundary = replayGoldIntraday
      ? (firstM5 === undefined ? (frame === "15m" ? Infinity : undefined)
          : bars.find(bar => bar.time >= firstM5)?.time)
      : undefined;
    const coarseBars = coarseBoundary === undefined ? [] : bars.filter(bar => bar.end <= coarseBoundary);
    const fineBars = coarseBars.length ? m5.filter(bar => bar.time >= coarseBoundary) : m5;
    const mixedNonGold = !gold && mode === "technical-replay" && frame!=="5m" && all["5m"].available;
    const executionBars = gold && frame==="5m" && mode==="technical-replay" && m1ReplayBars.length ? goldFineReplayPath(m5,m1ReplayBars) : sourceReplay && all["5m"].available ? goldFineReplayPath(bars,m5) : coarseBars.length ? [...coarseBars,...fineBars] : mode === "live" || (gold && !sourceReplay) ? m5 : mixedNonGold ? mixedReplayPath(bars,m5) : bars;
    const intraday = gold && frame === GOLD_INTRADAY_FRAME;
    const confirmedMinRR = intraday ? Math.max(goldConfirmationMinRR, GOLD_M15_CONFIRMED_MIN_R) : goldConfirmationMinRR;
    if (mode === "technical-replay" && replayFrom < evaluatedAt) for (let s = 0; s < frameSignals.length; s++) {
      const previous = frameSignals[s];
      if (TERMINAL.has(previous.status) || !executionBars.length) continue;
      const minutePending = gold && previous.status === "pending" && previous.executionTimeframe === "1m";
      const path = minutePending ? m1ReplayBars : previous.executionTimeframe === triggerFrame ? triggerBars
        : coarseBars.length && previous.executionTimeframe === "5m" ? fineBars : executionBars;
      const cursor = Math.max(previous.lastEvaluatedAt, previous.validFrom ?? previous.createdAt);
      const first = path[0]?.time ?? (minutePending && evaluatedAt - cursor < limit * 60 ? cursor : Infinity);
      if (first > cursor && !canSkipClosure?.(cursor, first)) {
        frameSignals[s] = { ...previous, status: "unresolved", resolvedAt: evaluatedAt, lastEvaluatedAt: evaluatedAt, resolution: "Candle sejak evaluasi sebelumnya tidak lagi tercakup. Hasil tidak diasumsikan WIN/LOSS." };
      }
    }
    if (mode === "live") {
      for (let s = 0; s < frameSignals.length; s++) {
        const prior=frameSignals[s];
        if(gold && prior.executionTimeframe==="1m") {
          // Never use a larger candle to create a pending M1 fill. Active
          // positions may use a full M5 interval beginning at their cursor.
          if(m1Available)frameSignals[s]=advanceLivePosition(prior,m1,[{frame:"5m",bars:m5ByTime},...gapFrames],contextInput,market,newsWindows);
        } else frameSignals[s] = advanceLivePosition(prior, m5, gapFrames, contextInput, market, newsWindows, observeNonGold);
        const position = frameSignals[s];
        if (nonGoldProtection && position.nonGoldProtection !== true &&
            (position.status === "pending" || position.status === "active" && Number.isFinite(position.fillObservedAt))) {
          frameSignals[s] = {...position,nonGoldProtection:true,nonGoldProtectionFrom:evaluatedAt};
        }
        if (newGoldFrame && goldProfitProtection && position.profitProtection === undefined &&
            (position.status === "pending" || position.status === "active" && Number.isFinite(position.fillObservedAt))) {
          // Adopt ongoing older signals prospectively, after resolving all
          // candles already observed using the rules in force at the time.
          frameSignals[s] = { ...position, profitProtection: true, profitProtectionFrom: evaluatedAt };
        }
      }
    }
    const taggedReplay = mode === "technical-replay" && Boolean(triggerFrame);
    const triggerExecutionBars = taggedReplay && gold && all["5m"].available ? goldFineReplayPath(triggerBars,m5) : taggedReplay && profile === "crypto" && all["5m"].available
      ? mixedReplayPath(triggerBars, m5) : triggerBars;
    const replayEvents = taggedReplay ? [
      ...executionBars.map(bar => ({ bar, tf: frame })),
      ...triggerExecutionBars.map(bar => ({ bar, tf: triggerFrame })),
    ].sort((a, b) => a.bar.end - b.bar.end) : coarseBars.length ? [
      ...coarseBars.map(bar => ({ bar, tf: frame })),
      ...fineBars.map(bar => ({ bar, tf: null })),
    ] : executionBars.map(bar => ({ bar, tf: null }));
    const advanceEvent = ({ bar, tf }) => {
      for (let s = 0; s < frameSignals.length; s++) {
        const prior = frameSignals[s];
        if ((!tf || prior.executionTimeframe === tf) &&
            !(gold && prior.status === "pending" && prior.executionTimeframe === "1m" && bar.end - bar.time !== 60)) {
          frameSignals[s] = advanceWithMacro(prior, observeNonGold(prior,bar), contextInput, market, mode, canSkipClosure, newsWindows);
        }
      }
    };
    let executionIndex = 0;
    const advanceTo = at => {
      if (mode !== "live" && replayFrom < evaluatedAt) while (replayEvents[executionIndex]?.bar.end <= at) advanceEvent(replayEvents[executionIndex++]);
    };
    if (coordinated) conflictBook.push({ signals: frameSignals, advanceTo });
    const goldPatterns = new Map();
    const rejectedProposals = new Map();
    const goldReplay = gold && frame !== "5m" && !sourceReplay && mode === "technical-replay";
    let steps = goldReplay ? [...coarseBars.filter(b => b.end < coarseBoundary || frame === "15m").map(b=>({source:atOrBefore(bars,b.end),clock:b.end,coarseReplay:true})), ...fineBars.flatMap(execution => {
      if (execution.end + GOLD_REPLAY_PUBLICATION_DELAY > evaluatedAt) return [];
      const index = atOrBefore(bars, execution.end);
      const recentSources = intraday ? [index, index - 1, index - 2] : [index, index - 1];
      return recentSources.map(source => ({ source, clock: execution.end }));
    })] : bars.map((bar, step) => ({ source: mode === "live" ? bars.length - 1 - step : step, clock: bar.end }));
    if(canTrigger){
      if(mode==="technical-replay")steps=[...steps,...triggerSteps].sort((a,b)=>a.clock-b.clock||Number(a.triggerIndex!==undefined)-Number(b.triggerIndex!==undefined));
      else if (coverage[triggerFrame].status === "ready") {
        // A delayed refresh can skip a trigger close. Consider recent closed
        // triggers newest first and run the same current-price, news and
        // untouched-path checks before publishing at the actual scan time.
        const lifetime = LIVE_RECENT_TRIGGERS * frameSeconds[triggerFrame];
        const recent = triggerSteps.slice(-LIVE_RECENT_TRIGGERS).reverse()
          .filter(step => evaluatedAt - step.clock < lifetime);
        steps.push(...recent);
      }
    }
    for (const { source: index, clock, coarseReplay = false, triggerIndex } of steps) {
      const bar = bars[index];
      if (!coordinated) advanceTo(clock);
      if (clock + GOLD_REPLAY_PUBLICATION_DELAY <= replayFrom) continue;
      // Live considers up to six recent closes, newest first. No historical fills.
      if (index < MIN_BARS - 1 || frameAvailability[frame]?.available === false || (mode === "live" && (bars.length - 1 - index >= LIVE_RECENT_CLOSES || evaluatedAt - bar.end > Math.min(frameSeconds[frame] * LIVE_RECENT_CLOSES, Math.max(frameSeconds[frame], 3 * 3600)) || coverage[frame].status !== "ready" || coverage["5m"].status !== "ready"))) continue;
      if (gold && ((goldReplay && clock - bar.end > GOLD_CONFIRMATION_BARS * frameSeconds["5m"]) || (frame === "5m" && mode === "technical-replay" && bar.end + GOLD_REPLAY_PUBLICATION_DELAY > evaluatedAt))) continue;
      const trigger=triggerIndex===undefined?null:{bar:triggerBars[triggerIndex],frame:triggerFrame};
      let patterns = trigger?null:goldPatterns.get(index);
      if(trigger){
        if(clock-bar.end>frameSeconds[frame])continue;
        diagnostic.triggerEvaluated=(diagnostic.triggerEvaluated||0)+1;
        patterns=swingTriggerSetups(bars,values,index,triggerBars,triggerData.features,triggerIndex,profile);
        diagnostic.triggerPatterns=(diagnostic.triggerPatterns||0)+patterns.length;
        if (routeStats) for (const setup of patterns) routeRow(setup.method).patterns++;
      } else if (!patterns && newCrypto) {
        diagnostic.evaluated++;
        const regime=cryptoRegime(bars,values,index);
        diagnostic.regimes ??= {trend:0,range:0,extreme:0,missing:0,noVolume:0};
        diagnostic.regimes[regime?.state ?? "missing"]++;
        if(regime && (regime.volRatio===null||regime.volRatio<.60)) diagnostic.regimes.noVolume++;
        patterns=cryptoSetups(bars,values,index);
        goldPatterns.set(index,patterns);
        diagnostic.patterns+=patterns.length;
      } else if (!patterns) {
        diagnostic.evaluated++;
        const detected = setups(bars, values, index, gold && GOLD_ADAPTIVE_FRAMES.has(frame));
        patterns = gold && frame === "5m" ? [...detected, ...adaptiveGoldSweeps(bars, values, index, frame)] : gold && GOLD_SWING_FRAMES.has(frame) ? [
          ...adaptiveGoldSweeps(bars, values, index, frame),
          ...detected,
        ] : gold ? [
          ...adaptiveGoldSweeps(bars, values, index, frame),
          ...detected.filter(setup => setup.method === "trend-pullback" && !setup.confirmationIssue),
          ...detected.filter(setup => setup.method === GOLD_SIGNAL_METHOD).map(setup => {
            const candlePattern = rejectionPattern(bars, index, setup.direction, values[index - 1].atr);
            return { ...setup, reasons: [...setup.reasons,
              setup.direction === 1 ? "SNR resistance menjadi support" : "SNR support menjadi resistance",
              ...(candlePattern ? [candlePattern] : [])] };
          }),
          ...goldPriceActionSetups(bars, index, values[index - 1].atr),
        ] : detected;
        if (gold) patterns = [...patterns, ...confirmedStructureRetests(bars, values, index), ...goldImpulseBaseRetests(bars, values, index), ...goldRegimeSetups(bars, values, index), ...(GOLD_RANGE_ROTATION_FRAMES.has(frame) ? rangeRotationSetups(bars, values, index) : [])];
        const specialized = marketSpecificSetups(profile,frame,bars,values,index,frameSeconds[frame]);
        patterns = [...patterns, ...specialized.filter(setup => !gold || ![GOLD_CORRECTION,GOLD_TREND].includes(setup.method) || !detected.some(old=>old.direction===setup.direction && old.method===GOLD_SIGNAL_METHOD))];
        patterns = [...patterns, ...frequencySetups(profile,frame,bars,values,index), ...(profile==="forex"?[...forexPositionSetups(frame,bars,values,index),...forexHorizonRangeSetups(market,frame,bars,values,index,all)]:[])];
        if (profile !== "other" || market.category === "Metals") patterns=[...patterns,...regimeSetups(profile,frame,bars,values,index)];
        if(gold && frame==="5m") patterns=[...patterns,...goldM5MicroSetups(bars,values,index),...goldM5CompactSetups(bars,values,index),...goldM5StructureSetups(bars,values,index)];
        if(gold && !newGoldFrame && frame==="5m") patterns=[...patterns,...goldSNRSetups(frame,bars,values,index)];
        if(gold && !newGoldFrame && ["5m","15m"].includes(frame) && options.goldMultiStrategy!==false) patterns=[...patterns,...goldMultiSetups(frame,bars,values,index)];
        if (newGoldFrame) patterns.push(...goldStrategySetups(frame, bars, values, index, options.goldMultiStrategy !== false));
        if (newGoldFrame && goldAdaptiveDirection) patterns.push(...goldRecoverySetups(frame,bars,values,index));
        goldPatterns.set(index, patterns);
        diagnostic.patterns += patterns.length;
        if(routeStats)for(const setup of patterns)routeRow(setup.method).patterns++;
      }
      const proposals = patterns.filter(setup => {
        if(trigger)return true;
        if (coarseReplay) return isDirectGoldMethod(frame, setup.method) && (frame === "15m" || newGoldFrame && goldLocalMethod(setup.method) || frequencyRoute(setup.method) || regimeMethod(setup.method));
        // A recent setup may still be untouched when a poll or HTF refresh arrives late.
        // The unchanged live path, latest HTF, news, price and expiry checks below
        // still decide eligibility. Never backfill or move the source timestamp.
        if (mode === "live" && isRegimeRoute(setup.method) && bars.length-1-index>=3) return false;
        if (!gold || !isDirectGoldMethod(frame, setup.method) || frame === "5m" || sourceReplay) return true;
        const confirmationIndex = atOrBefore(executionBars, bar.end);
        return mode === "live" || (executionBars[confirmationIndex]?.end === bar.end && (!goldReplay || clock === bar.end));
      }).map(setup => buildCandidate(setup, { market, frame, bars, values, index, all, costs,
        minScore: cryptoMethod(setup.method) && !Number(options.minScore) ? 78 : regimeMethod(setup.method) && !Number(options.minScore) ? 78 : [FX_POSITION,FX_HORIZON_RANGE].includes(setup.method) && !Number(options.minScore) ? 78 : frequencyRoute(setup.method) && !Number(options.minScore) ? (profile === "crypto" ? 78 : 75) : separateRoute(setup.method) && !Number(options.minScore) ? (profile === "crypto" ? 78 : 75) : gold && GOLD_ADAPTIVE_FRAMES.has(frame) && !Number(options.minScore) ? GOLD_ADAPTIVE_MIN_SCORE : minScore,
        minRR: goldLocalMethod(setup.method) ? Math.max(1.15,requestedMinRR) : cryptoMethod(setup.method) ? Math.max(1.25,requestedMinRR) : regimeMethod(setup.method) ? Math.max(1.25,requestedMinRR) : [FX_POSITION,FX_HORIZON_RANGE].includes(setup.method) ? Math.max(1.45,requestedMinRR) : frequencyRoute(setup.method) ? Math.max(1.20,requestedMinRR) : profile === "forex" && setup.method === "break-retest" ? Math.max(1.2,requestedMinRR) : separateRoute(setup.method) ? Math.max(profile === "crypto" ? 1.35 : 1.2, requestedMinRR) : setup.method === RANGE_ROTATION ? Math.max(1.2, requestedMinRR) : isGoldRangeSweep(setup.method) ? goldSweepMinRR : gold && GOLD_ADAPTIVE_FRAMES.has(frame) && isDirectGoldMethod(frame, setup.method) && !requestedMinRR ? GOLD_DIRECT_MIN_RR : minRR, mode, evaluatedAt, macroInput: contextInput, coarseReplay, trigger, forexTargetProfile, goldLiveExecutionFrame, goldStrategy: newGoldFrame, goldAdaptiveDirection, goldProfitProtection: newGoldFrame && goldProfitProtection, goldM5ReplayM1: gold && frame==="5m" && mode==="technical-replay" && m1ReplayReady(clock) }))
        .map(proposal => gold && !isDirectGoldMethod(frame, proposal.signal.method) ? confirmGoldRetest(proposal, fineBars, bars, index, goldReplay ? clock : evaluatedAt, mode, confirmedMinRR) : proposal)
        .sort((a, b) => newGoldFrame ? compareGoldOpportunities(a,b,trigger?.bar.close ?? bar.close) :
          (gold && ["5m","15m"].includes(frame) && options.goldOpportunityRanking===true ? compareGoldOpportunities(a,b,bar.close) : 0) || Number(goldMultiMethod(a.signal.method))-Number(goldMultiMethod(b.signal.method)) || Number(goldLocalMethod(a.signal.method))-Number(goldLocalMethod(b.signal.method)) || Number(goldM5StructureMethod(a.signal.method))-Number(goldM5StructureMethod(b.signal.method)) || Number(regimeMethod(a.signal.method))-Number(regimeMethod(b.signal.method)) || Number(a.signal.method===GOLD_M5_COMPACT)-Number(b.signal.method===GOLD_M5_COMPACT) || Number(a.signal.method===GOLD_M5_MICRO)-Number(b.signal.method===GOLD_M5_MICRO) || Number([FX_POSITION,FX_HORIZON_RANGE].includes(a.signal.method))-Number([FX_POSITION,FX_HORIZON_RANGE].includes(b.signal.method)) || Number(frequencyRoute(a.signal.method))-Number(frequencyRoute(b.signal.method)) || (separateRoute(a.signal.method) ? 4 : a.signal.method === RANGE_ROTATION ? 3 : isRegimeRoute(a.signal.method) ? 2 : Number(a.signal.method === "impulse-base-retest")) - (separateRoute(b.signal.method) ? 4 : b.signal.method === RANGE_ROTATION ? 3 : isRegimeRoute(b.signal.method) ? 2 : Number(b.signal.method === "impulse-base-retest")) || b.signal.score + (b.signal.dollarPreferenceAligned ? 2 : 0) -
          a.signal.score - (a.signal.dollarPreferenceAligned ? 2 : 0) || b.signal.netRR - a.signal.netRR);
      let published = false;
      for (const proposal of proposals) {
        const { signal, reasons } = proposal;
        if ((goldM5ReverseOnActivation && frame === "5m") || (goldM15ReverseOnActivation && frame === "15m") || (goldM30ReverseOnActivation && frame === "30m") || (goldH1ReverseOnActivation && frame === "1h")) signal.reverseAtActivation = true;
        if (nonGoldProtection) signal.nonGoldProtection = true;
        if (goldM15ReverseOnActivation && frame === "15m") signal.m15WideRisk = true;
        if (wibSessionPolicy) {
          signal.wibSessionPolicy = true;
          if (wibSessionBlocked(signal.createdAt) || wibSessionBlocked(signal.validFrom)) reasons.push("Jeda WIB 00:00-07:00: sinyal baru tidak diterbitkan.");
        }
        if (goldAdaptiveDirection && ["5m","15m"].includes(frame)) signal.goldAdaptiveDirection = true;
        if (goldAdaptiveDirection && ["5m","15m","30m","1h"].includes(frame)) {
          const decision = mode === "live" ? evaluatedAt : signal.createdAt;
          const fast = all["5m"];
          const j = atOrBefore(fast.bars,decision);
          if (fast.available && j >= 7 && decision-fast.bars[j].end<=300) {
            const issue = goldDirectionIssue({bars:fast.bars,values:fast.features,index:j,side:signal.side==="buy"?1:-1});
            if (issue) reasons.push(issue);
          }
        }
        if (signal.createdAt <= replayFrom) continue;
        let entryHtf = signal.htf;
        if (seen.has(signal.id) || setupKeys.has(signal.setupKey)) continue;
        if (mode === "live" || (goldReplay && !coarseReplay && signal.confirmationClosedAt)) {
          const direction = signal.side === "buy" ? 1 : -1;
          const latestM5 = goldReplay ? executionBars[atOrBefore(executionBars, clock)] : executionBars.at(-1);
          const latestSourceIndex = goldReplay ? atOrBefore(bars,clock) : bars.length-1;
          const latestSource = values[latestSourceIndex];
          if(gold && latestSourceIndex>=1){
            const issue=goldZoneMethod(signal.method)?goldMultiLocationIssue({entry:signal.entry,level:signal.priceAction?.level,close:bars[latestSourceIndex].close,side:direction,atr:signal.atr}):goldLateEntryIssue({frame,bars,index:latestSourceIndex,side:direction,entry:signal.entry,atr:values[latestSourceIndex-1].atr});
            if(issue && !(signal.method===GOLD_M5_MICRO && microPullbackEntryAllowed({bars,index:latestSourceIndex,side:direction,entry:signal.entry,atr:values[latestSourceIndex-1].atr,priceAction:signal.priceAction}))) reasons.push(issue);
          }
          const currentHTF = higherContext(all, frame, goldReplay ? clock : evaluatedAt, direction, latestSource, signal.method, gold, profile);
          entryHtf = currentHTF.checked;
          if (gold && latestSourceIndex >= 3) {
            const issue = xauQualityIssue({frame, bars, index: latestSourceIndex, side: direction,
              atr: values[latestSourceIndex-1].atr, method: signal.method, rangeRoute: isRangeRoute(signal.method) || newGoldFrame && GOLD_STRATEGY_REVERSALS.has(signal.method), htf: currentHTF.checked});
            if (issue) reasons.push(issue);
          }
          if(gold&&frame==='5m') {const issue=goldM5QualityIssue({bars,values,index:latestSourceIndex,side:direction,method:signal.method,htf:currentHTF.checked,rangeRoute:isRangeRoute(signal.method)});if(issue)reasons.push(issue);}
          if(regimeMethod(signal.method)) { const issue=regimeQualityIssue({bars,values,index:latestSourceIndex,side:direction,rangeRoute:isRangeRoute(signal.method),htf:currentHTF.checked,profile}); if(issue)reasons.push(issue); }
          if (!currentHTF.eligible || currentHTF.checked.some(item => item.status === "unavailable")) reasons.push(`Konfirmasi HTF terbaru tidak valid: ${currentHTF.reason || "data HTF tidak tersedia"}`);
          if(profile==="forex"&&signal.extendedForexTarget){
            const tf=signal.targetTimeframe,data=all[tf],j=data?atOrBefore(data.bars,evaluatedAt):-1;
            if(data?.available===false||j<49||evaluatedAt-data.bars[j].end>frameSeconds[tf]*2||(data.features[j].trend===-direction || data.features[j].structureSide===-direction)) reasons.push("Forex: timeframe target terbaru tidak valid atau sudah berbalik.");
          }
          if (cryptoMethod(signal.method) && latestSourceIndex >= 54) {
            const current=cryptoRegime(bars,values,latestSourceIndex);
            if (!current || current.shock) reasons.push("Crypto: kondisi terbaru tidak stabil; tunggu close normal.");
          }
          if (goldLocalMethod(signal.method) && !goldSNRStillHeld(signal,bars,latestSourceIndex)) reasons.push("Gold SNR: level retest tidak lagi bertahan.");
          if (newGoldFrame) {
            const issue = goldStrategyMomentumIssue({bars, values, index:latestSourceIndex, side:direction,
              htf:currentHTF.checked, range:isRangeRoute(signal.method)||GOLD_STRATEGY_REVERSALS.has(signal.method), level:goldLocalMethod(signal.method)?signal.priceAction?.level:null, method:signal.method, entry:signal.entry, target:signal.tp});
            if (issue) reasons.push(issue);
          }
          if (!cryptoMethod(signal.method) && !goldLocalMethod(signal.method) && !isRangeRoute(signal.method) && latestSource.trend === -direction && !(gold && frame === "1w" && currentHTF.emergingTrend)) reasons.push("Tren sumber sudah berbalik setelah setup.");
          // Never publish a delayed limit that has already been touched, invalidated,
          // or achieved its target before the actual publication time.
          const reference = signal.confirmationClosedAt ?? signal.sourceClosedAt;
          if (mode === "live" && GOLD_SWING_FRAMES.has(frame) && latestM5) {
            const path=verifyUntouchedSwingPath({frames:all,periods:frameSeconds,sourceFrame:frame,from:reference,to:latestM5.end,side:direction,entry:signal.entry,tp:signal.tp});
            if(!path.ok) reasons.push(path.reason);else signal.prePublicationPathFrames=path.frames;
          } else {
          if (mode === "live" && !executionBars.some(c => c.end === reference)) reasons.push("Titik awal setup tidak tercakup dalam M5 tertutup.");
          const after = executionBars.filter(b => b.end > reference && (!goldReplay || b.end <= clock));
          let cursor = reference, pathRejected = false;
          for (const candle of after) {
            if (candle.time !== cursor) { reasons.push("Riwayat M5 setelah setup tidak lengkap."); pathRejected = true; break; }
            cursor = candle.end;
            if (direction === 1 ? candle.low <= signal.entry || candle.high >= signal.tp : candle.high >= signal.entry || candle.low <= signal.tp) {
              reasons.push("Setup lama sudah menyentuh entry atau TP sebelum publikasi."); pathRejected = true; break;
            }
          }
          if (!pathRejected && latestM5 && latestM5.end > reference && cursor !== latestM5.end) reasons.push("Jalur M5 setelah setup belum terverifikasi.");
          }
          if (!latestM5 || direction * (latestM5.close - signal.entry) < signal.tick * 2 || direction * (signal.tp - latestM5.close) <= 0) reasons.push("Harga terakhir tidak lagi berada di sisi limit yang valid.");
          if (signal.validFrom >= signal.expiresAt) reasons.push("Masa berlaku setup sudah habis.");
        }
        if(gold && mode === "live" && signal.executionTimeframe==="1m") {
          // Validate all observed M1 candles after the last verified M5.
          // A limit already reached before publication is never backfilled.
          const direction=signal.side==="buy"?1:-1;
          const start=latestClosedM5?.end;
          const tail=m1.filter(b=>b.end>start);
          let cursor=start;
          for(const b of tail){
            if(b.time!==cursor){reasons.push("Gold: interval M1 sebelum publikasi tidak lengkap.");break;}
            cursor=b.end;
            if(direction===1?b.low<=signal.entry||b.high>=signal.tp:b.high>=signal.entry||b.low<=signal.tp){reasons.push("Gold: M1 telah menyentuh entry atau TP sebelum publikasi.");break;}
          }
          if(cursor!==m1Latest.end) reasons.push("Gold: jalur M1 terakhir belum terverifikasi.");
          const last=formingM1&&validBar(formingM1)?formingM1:m1Latest;
          if(direction*(last.close-signal.entry)<signal.tick*2||direction*(signal.tp-last.close)<=0) reasons.push("Gold: harga M1 terbaru tidak berada di sisi limit yang valid.");
        }
        if (newGoldFrame && goldEntryConfirmation) {
          const source = trigger ? triggerData : all[frame];
          const latest = atOrBefore(source.bars, mode === "live" ? evaluatedAt : clock);
          const issue = goldEntryConfirmationIssue({
            bars: source.bars, index: latest, side: signal.side === "buy" ? 1 : -1,
            atr: source.features[latest - 1]?.atr, entry: signal.entry, target: signal.tp,
            method: signal.method, frame: trigger?.frame ?? frame, primaryTrend: entryHtf[0]?.trend,
            htf: goldRiskSelection ? entryHtf : [],
            recentStructure: goldStructureGuard ? source.features.slice(Math.max(0, latest - 3), latest).map(item => item.structureSide) : [],
            priceAction: signal.priceAction,
            range: signal.method === GOLD_BOX || isRangeRoute(signal.method) || GOLD_STRATEGY_REVERSALS.has(signal.method),
          });
          if (issue) reasons.push(issue);
        }
        const watch = goldNewsWatch(newsWindows, signal.createdAt);
        if (watch) reasons.push(`NEWS WATCH · ${watch.title}. ${watch.recommendation}`);
        else if (newsWindows.length) {
          const preparation = newGoldFrame ? Math.max(30 * 60, 3 * frameSeconds[frame]) : 0;
          const earliestClose = Math.max(signal.validFrom, signal.createdAt + preparation);
          const executionCutoff = goldNewsCutoff(newsWindows.filter(win => win.knownAt <= signal.createdAt),
            signal.createdAt, earliestClose + 1e-6);
          if (executionCutoff) {
            reasons.push(`NEWS WATCH · ${executionCutoff.title}. Jarak ke blackout terlalu pendek untuk setup ini.`);
          }
          const settledAt = Math.max(-Infinity, ...newsWindows.filter(win => win.knownAt <= signal.createdAt &&
            win.until <= signal.createdAt && signal.createdAt - win.until <= 12 * 3600).map(win => win.until));
          if (Number.isFinite(settledAt) && (trigger?.bar.time ?? bar.time) < settledAt &&
              !(GOLD_SWING_FRAMES.has(frame) &&
                freshSwingNewsClose(all["5m"].bars, all["5m"].features, settledAt, signal.side === "buy" ? 1 : -1, signal.createdAt))) {
            reasons.push("NEWS WATCH · Tunggu konfirmasi harga yang terbentuk setelah blackout.");
          }
        }
        function publishIfEligible() {
          if (seen.has(signal.id) || setupKeys.has(signal.setupKey)) return false;
          if(gold){const issue=goldReentryIssue(frameSignals,signal,values[index],frameSeconds[frame]);if(issue)reasons.push(issue);}
          if(gold && frame==='5m') {const issue=goldM5ReofferIssue(frameSignals,signal);if(issue)reasons.push(issue);}
          if(gold && mode === "live" && formingM5 && validBar(formingM5)) {
            const side=signal.side==="buy"?1:-1;
            if(side*(formingM5.close-signal.entry)<signal.tick*2 || side*(signal.tp-formingM5.close)<=0) reasons.push("Gold: harga M5 terbaru sudah menyentuh/melewati entry atau TP sebelum publikasi.");
          }
          if (shiftedLimitPolicy && !reasons.length && !signal.limitOffset) {
            const side = signal.side === "buy" ? 1 : -1;
            const shifted = offsetPendingLimit(signal, costModel(market, signal.entry - side * limitOffset(market.id), costs), reverseEnabledFor(frame));
            if (!shifted || shifted.netRR + 1e-7 < proposal.minimumNetRR || shifted.costs.spread + shifted.costs.commission > shifted.risk * proposal.maximumFeeRatio + signal.tick * 1e-6) reasons.push("Offset limit: level atau RR setelah biaya tidak valid.");
            else {
              Object.assign(signal, shifted);
              const at = signal.createdAt;
              const fast = all["5m"].bars[atOrBefore(all["5m"].bars, at)];
              const source = bars[atOrBefore(bars, at)];
              const latest = mode === "live" ? (signal.executionTimeframe === "1m" ? formingM1 ?? m1Latest : formingM5 ?? fast)
                : fast && (!source || fast.end >= source.end) ? fast : source;
              if (!latest || side * (latest.close - signal.entry) <= 0 || side * (signal.tp - latest.close) <= 0)
                reasons.push("Offset limit: harga saat publikasi sudah melewati entry/TP baru.");
              if (signal.validFrom >= signal.expiresAt) reasons.push("Offset limit: masa berlaku setup sudah habis.");
            }
          }
          // Opposite orders are dealt with atomically by the direction arbiter,
          // so same-timeframe capacity cannot veto an otherwise valid switch.
          const capacityBook = shiftedLimitPolicy ? frameSignals.filter(s => plannedSide(s) === plannedSide(signal)) : frameSignals;
          const reverseSharesActive = shiftedLimitPolicy && signal.reverseAtActivation && capacityBook.some(s => s.status === "active");
          const capacityIssue = reverseSharesActive ? "Gold: tunggu posisi searah selesai sebelum pemicu MARKET tambahan." : profile === "crypto" || allowsGoldStacking
            ? signalCapacityIssue(capacityBook, signal, signal.atr)
            : capacityBook.some(s => s.status === "pending" || s.status === "active")
              ? "Masih ada limit/posisi dari timeframe yang sama; menunggu selesai." : null;
          if (capacityIssue) reasons.push(capacityIssue);
          else if (allowsGoldStacking) {
            const currentIndex = mode === "live" ? bars.length - 1 : atOrBefore(bars, clock);
            const issue = goldStackingIssue(capacityBook, signal, bars[currentIndex].close);
            if (issue) reasons.push(issue);
          }
          let conflictChanges = [];
          if (coordinated && !reasons.length && (shiftedLimitPolicy || !signal.reverseAtActivation)) {
            const priorStructure = prior => {
              const data = all[prior.timeframe];
              const i = atOrBefore(data.bars, signal.createdAt);
              if (!data.available || i < 0 || data.bars[i].end <= prior.createdAt ||
                  signal.createdAt - data.bars[i].end > frameSeconds[prior.timeframe]) return 0;
              return data.features[i].structureSide;
            };
            const evidenceAt = signal.confirmationClosedAt ?? signal.sourceClosedAt;
            const side = signal.side === "buy" ? 1 : -1;
            const structure = clock === evidenceAt && (
              values[index].structureSide === side ||
              (trigger && triggerData.features[triggerIndex].structureSide === side) ||
              signal.priceAction?.breakClosedAt === clock ||
              Number.isFinite(signal.priceAction?.bos)
            );
            const conflict = planGoldConflict({ signal, existing: conflictBook.flatMap(item => item.signals)
              .filter(item => shiftedLimitPolicy || !item.reverseAtActivation && !item.activationSource),
              structure, priorStructure, allFrames: shiftedLimitPolicy, rank: item => directionRank(item, signal.createdAt),
              requireRoom: !shiftedLimitPolicy && goldRiskSelection, quote: prior => observedConflictPrice(prior, signal.createdAt) });
            if (conflict.reason) reasons.push(conflict.reason);
            conflictChanges = conflict.changes;
          }
          if (reasons.length) {
            rejectedProposals.set(signal.id, { signal, reasons: [...new Set(reasons)], recent: mode === "live" || index >= bars.length - 12 });
            return false;
          }
          applyConflictChanges(conflictChanges);
          diagnostic.published++;
          if (routeStats) routeRow(signal.method).publishedOnScan++;
          frameSignals.push(signal);
          seen.add(signal.id);
          setupKeys.add(signal.setupKey);
          rejectedProposals.delete(signal.id);
          return true;
        }

        if (!coordinated) {
          if (publishIfEligible()) break;
        } else if (signal.createdAt <= evaluatedAt) {
          // Preserve per-close candidate ordering within a timeframe.
          scheduled.push({ at: signal.createdAt, frame, signal, run: () => {
            if (!published) published = publishIfEligible();
          } });
        }
      }
    }
    const finish = () => {
      const rejectionCounts = new Map();
      for (const { signal, reasons, recent } of rejectedProposals.values()) {
        diagnostic.rejected++;
        if(routeStats){const row=routeRow(signal.method);row.rejected++;for(const reason of reasons)row.rejectionReasons[reason]=(row.rejectionReasons[reason]??0)+1;}
        if (recent && !signal.reverseAtActivation) candidates.push({ ...signal, status: "watch", tier: reasons.some(reason => reason.startsWith("NEWS WATCH")) ? "NEWS WATCH" : "WATCH", rejectionReasons: reasons });
        for (const reason of reasons) rejectionCounts.set(reason, (rejectionCounts.get(reason) ?? 0) + 1);
      }
      for (const [reason, count] of rejectionCounts) rejections.push({ timeframe: frame, reason, count });
      advanceTo(evaluatedAt);
      for (let s = 0; s < frameSignals.length; s++) {
        let pending = wibPendingAtScan(frameSignals[s], evaluatedAt);
        frameSignals[s] = pending;
        const observation=gold&&pending.executionTimeframe==="1m"?formingM1:formingM5;
        const checkedAt=gold&&pending.executionTimeframe==="1m"?m1CheckedAt:checkedM5At;
        if (observation && validBar(observation) && pending.status === "pending" && evaluatedAt < pending.expiresAt) {
          pending = xauBeforeValidity(pending, observation, checkedAt) ?? pending;
          if (pending.status === "pending" && observation.time === Math.max(pending.lastEvaluatedAt, pending.validFrom ?? pending.createdAt)) {
            pending = xauPendingOpenInvalidation(pending, observation, checkedAt) ??
              pendingLimitVolatility(pending, observation, gold && pending.executionTimeframe==="1m" ? checkedAt : evaluatedAt) ?? pending;
          }
          frameSignals[s] = pending;
        }
        if (mode === "live" && pending.status === "pending" && newsWindows.length) {
          const cutoff = goldNewsCutoff(newsWindows, Math.max(pending.createdAt, pending.lastEvaluatedAt), evaluatedAt + 1e-6);
          if (cutoff && cutoff.at < pending.expiresAt) {
            pending = cancelForGoldNews(pending, cutoff, evaluatedAt,
              cutoff.at > Math.max(pending.validFrom ?? pending.createdAt, pending.lastEvaluatedAt));
            frameSignals[s] = pending;
          }
        }
        if (mode === "live" && pending.status === "pending" && macroAgainst(pendingContext, pending.side)) {
          const unobservedExposure = evaluatedAt > Math.max(pending.validFrom ?? pending.createdAt, pending.lastEvaluatedAt);
          frameSignals[s] = { ...pending, status: unobservedExposure ? "unresolved" : "cancelled", cancelledAt: evaluatedAt, resolvedAt: evaluatedAt,
            resolution: unobservedExposure ? "Limit dihentikan sekarang oleh fundamental. Interval terakhir belum memiliki OHLC penuh; kemungkinan fill sebelum pembatalan tidak diasumsikan nihil." : pendingContext.reason || "Limit dibatalkan sebelum berlaku karena fundamental." };
        }
        // Wall-clock time alone cannot prove that an unobserved order never filled.
        if (frameSignals[s].status === "pending" && frameSignals[s].lastEvaluatedAt >= frameSignals[s].expiresAt) frameSignals[s] = limitExpired(frameSignals[s], frameSignals[s].lastEvaluatedAt);
      }
      if(routeStats){
        for(const signal of frameSignals){const row=routeRow(signal.method);row.totalRecords++;row.outcomes[signal.status]=(row.outcomes[signal.status]??0)+1;if(Number.isFinite(signal.filledAt))row.filled++;}
        diagnostic.methods=routeStats;
      }
      signals.push(...frameSignals);
    };
    if (coordinated) finalize.push(finish);
    else finish();
  }
  if (goldConflictPolicy || shiftedLimitPolicy) {
    // Advance all relevant timelines before each decision. Same-time closes
    // favor the higher source timeframe, independent of chart selection.
    scheduled.sort((a, b) => a.at - b.at || (shiftedLimitPolicy ? directionRank(b.signal,b.at)-directionRank(a.signal,a.at) : 0) || frameSeconds[b.frame] - frameSeconds[a.frame]);
    let processedAt;
    for (const decision of scheduled) {
      if (decision.at !== processedAt) {
        for (const book of conflictBook) book.advanceTo(decision.at);
        if (shiftedLimitPolicy) { migrateOldPending(decision.at); resolveExistingDirections(decision.at); }
        processedAt = decision.at;
      }
      decision.run();
    }
    if (shiftedLimitPolicy) {
      for (const book of conflictBook) book.advanceTo(evaluatedAt);
      if (processedAt !== evaluatedAt) { migrateOldPending(evaluatedAt); resolveExistingDirections(evaluatedAt); }
      warnings.push(`${market.id}: satu arah lintas M5-W1; skor dan struktur tertutup memilih arah. Posisi lawan CUT dari harga teramati, pending lawan CANCEL jika belum fill. Offset ${limitOffset(market.id)} satuan harga; Gold M15/M30/H1 reverse MARKET mengikuti opsi aktif dan baru dipicu setelah limit baru tersentuh.`);
      if (openSignals().some(s => s.status === "pending" && !s.limitOffset)) warnings.push("Limit lama belum dapat diamend karena bukti harga/fill tidak lengkap. Menunggu feed terverifikasi.");
    }
    for (const finish of finalize) finish();
    if (!shiftedLimitPolicy) warnings.push("XAUUSD M5–H1: sinyal lawan ditahan sampai struktur mendukung perubahan arah. Cut loss virtual dihitung dari harga teramati dan biaya.");
  }
  warnings.push("v4.28: dua jalur regime intraday memakai retracement/reclaim tertutup; profil Forex baru default Balanced. Target 70–80% belum tervalidasi per pair.");
  warnings.push(`Pending: lonjakan ${gold ? "M1/M5" : "M5"} membatalkan limit jika belum terisi. Urutan lonjakan dan fill dalam satu candle yang tidak teramati diberi status belum pasti.`);
  if (isCrypto(market) && !newCrypto) for (const frame of GOLDEN_FRAMES) {
    const latest=all[frame].bars.at(-1),atr=all[frame].features.at(-1)?.atr;
    if(!latest||!(atr>0))continue;
    const fee=costModel(market,latest.close,costs),floor=(fee.spread+fee.commission)*5;
    if(floor>atr*3) warnings.push(`${frame.toUpperCase()}: jalur reguler membutuhkan risiko minimal ${floor.toFixed(2)}, di atas batas 3 ATR (${(atr*3).toFixed(2)}). Periksa biaya venue; jangan ubah hanya untuk memperbanyak sinyal.`);
    if(["5m","15m"].includes(frame)) {
      const auctionFloor=(fee.spread+fee.commission)*4;
      if(auctionFloor>atr*5)warnings.push(`${frame.toUpperCase()}: jalur auction/leg juga tidak ekonomis; batas risiko aktual 5 ATR (${(atr*5).toFixed(2)}) di bawah minimum biaya ${auctionFloor.toFixed(2)}.`);
    }
  }
  if (!snapshot.allowNewSignals && mode === "live") warnings.push(snapshot.reason || "Fundamental belum siap: sinyal GOLDEN baru ditahan.");
  if (mode === "live" && coverage["5m"].status !== "ready") warnings.push("M5 sebagai sumber pemantauan limit/TP/SL belum siap atau tidak segar; seluruh sinyal Golden baru ditahan.");
  if (Object.values(coverage).some(item => item.status !== "ready")) warnings.push("Sebagian timeframe tidak memiliki candle terkonfirmasi yang cukup/segar; tidak diisi dengan data buatan.");
  if (mode === "technical-replay") warnings.push(useGoldNews ? "SIM memakai jadwal news yang sudah diketahui. Actual, consensus dan DXY historis tidak direkonstruksi." : "Replay teknikal ini tidak menguji fundamental historis dan bukan bukti winrate live.");
  if (gold && mode === "live") warnings.push(m1Ready ? "Gold LIVE: M1 segar untuk limit baru; fill hanya dari OHLC M1 tertutup setelah validFrom." : "Gold LIVE: M1 belum siap; limit baru memakai M5. Limit M1 lama tetap menunggu data M1.");
  if (goldEntryConfirmation) warnings.push("XAUUSD M5–H1: entry continuation menunggu tembus batas dekat. Reversal menunggu close yang mematahkan tekanan lawan.");
  if (wibSessionPolicy) warnings.push("Jeda WIB 00:00–07:00: tidak ada sinyal baru; pending dibatalkan jika belum terisi. M5/M15 aktif cut berdasarkan harga teramati; M30–W1 tetap dipantau.");
  if (goldAdaptiveDirection) warnings.push("XAUUSD: arah asli setup dinilai; momentum close M5 dan break/retest lokal menilai perubahan arah tanpa membalik secara paksa.");
  if (goldM15ReverseOnActivation) warnings.push("XAUUSD M15 REVERSE: pemicu BUY menjadi SELL dan SELL menjadi BUY saat aktivasi teramati. Posisi baru: SL 100–130 pip, TP 120–200 pip (jarak harga sebelum biaya), adaptif ATR dan wick teramati. Filter setup asal tetap berlaku.");
  if (goldM30ReverseOnActivation) warnings.push("XAUUSD M30 REVERSE: pemicu BUY menjadi SELL dan SELL menjadi BUY saat aktivasi teramati; jarak SL/TP diukur ulang dari close market virtual. Filter setup asal tetap berlaku.");
  if (goldH1ReverseOnActivation) warnings.push("XAUUSD H1 REVERSE: BUY menjadi SELL dan SELL menjadi BUY saat aktivasi teramati; jarak SL/TP dihitung ulang dari close market virtual. H1 aktif tetap hold saat jeda WIB.");
  if (nonGoldProtection) warnings.push("Non-Gold: CUT LOSS pada dua close struktur lawan yang terkonfirmasi setelah fill; trailing profit adaptif ATR per pair/timeframe. SL/TP asli dipantau lebih dulu; filter entry tetap.");
  if (goldM5ReverseOnActivation) warnings.push("XAUUSD M5: arah dibalik saat aktivasi teramati. Entry market virtual pada close observasi M1 atau M5.");
  if (goldProfitProtection) warnings.push("XAUUSD M5–H1: trailing SL virtual mulai pada 70% jarak menuju TP, lalu mengetat pada 80%, 90%, dan 95%.");
  if (goldStrategy) warnings.push("XAUUSD M5–H1: SNR, SND, Fibonacci, candlestick, SMC/FVG dan Trend/Range dinilai dari close, struktur, momentum dan RR bersih.");
  if (gold && options.goldOpportunityRanking===true) warnings.push("v4.34: M5/M15 menilai kandidat dari konfluensi, RR dan keterjangkauan limit; bukan prioritas nama metode. Target harian belum terverifikasi.");
  if (gold && !goldStrategy) warnings.push("v4.33: SND, Fibonacci, SNR candlestick dan liquidity sweep sebagai alternatif Gold M5/M15; konfirmasi lokal dan RR bersih tetap diperlukan.");
  if (gold) warnings.push("v4.32: SNR lokal M5 dengan retest atau reclaim terkonfirmasi, tanpa veto EMA HTF yang tertinggal; break lawan terbaru, biaya, SL, RR dan fundamental tetap diperiksa.");
  if (gold) warnings.push("v4.31: Gold M5 mencoba limit lebih dekat hanya pada continuation yang sudah valid, berdasarkan retracement tertutup dan SL struktur; setup lama yang batal tidak diterbitkan kembali tanpa konfirmasi baru.");
  if (gold) warnings.push("v4.30: Gold swing SIM menggunakan M5 sejak cakupan fine; candle sumber hanya sebelum cakupan M5. Aktivasi virtual membutuhkan bukti harga. M5: jalur retest struktur dan batas range; aturan re-entry setelah SL.");
  if (gold) warnings.push("Swing trigger H1/H4/D1/W1: source tertutup; pemicu M15/H1/H4/D1. LIVE M1 jika siap, fallback M5; SIM memakai OHLC timeframe pemicu sebelum cakupan M5, lalu M5. Tidak menyalin sinyal scalping.");
  if (gold && mode === "technical-replay") warnings.push("M30: metode swing-structure/rotation dapat memakai OHLC M30 sebelum cakupan M5; executionTimeframe dan replayResolution menandai estimasi. Retest yang membutuhkan M5 tetap tidak direka. Live selalu M5.");
  if (gold) warnings.push("XAU v4.27: pending virtual yang invalid sebelum aktivasi dibatalkan; gap setelah awal masa berlaku tanpa bukti fill tidak diklaim SL. M5 legacy RR bersih minimal 1,30 (jalur SNR/multi baru 1,15); target sweep 1,65R maksimum sebelum zona lawan; filter reclaim dan candle ekstrem memakai data tertutup.");
  if (gold) warnings.push("XAUUSD memindai M5, M15, M30, H1, H4, D1 dan W1. Range Rotation M5-M30 dengan filter tekanan tren; pullback, range dan channel Gold independen M15-W1 termasuk koreksi channel dan retest arah. Rotasi range menolak arah HTF utama berlawanan atau impuls enam candle. LIVE dipantau pada M1 jika siap atau M5; SIM M5 memakai M1 jika ada cakupan terverifikasi, selain itu M5; M15/M30 dapat memakai OHLC sumber untuk metode yang sudah terkonfirmasi pada timeframe asal sebelum cakupan M5; SIM H1–W1 memakai OHLC sumber sebelum cakupan M5, lalu M5 tertutup (estimasi, bukan hasil broker). Batas 180 candle per timeframe tetap.");
  if (canSkipClosure) warnings.push("Replay Gold dan Forex dapat meneruskan posisi melewati bagian inti akhir pekan jika riwayat intraday tidak menunjukkan perdagangan. Gap di luar jam tersebut tetap dianggap data yang hilang.");
  if (profile === "crypto" && !newCrypto) warnings.push("Swing M30/H1/H4/D1: butuh struktur dan kenaikan volume pada timeframe pemicu M5/M15/H1/H4. Limit struktur M30–H4 berlaku sampai empat candle timeframe asal dan tetap tunduk pada pembatalan serta berita.");
  if (profile === "crypto" && costs?.rateModel===CRYPTO_COST_MODEL) warnings.push("Biaya crypto memakai tarif persentase default UI pada harga setiap entry; tidak mengubah biaya ledger lama. Verifikasi tarif venue sebenarnya.");
  if (profile === "crypto" && !newCrypto) warnings.push("Crypto: volume pullback, VWAP, retest breakout terkonfirmasi dan compression breakout; jalur auction/leg M5–H1 dibatasi struktur aktual, maksimum 5 ATR dan biaya 25% risiko (jalur reguler tetap 3 ATR/20%). SIM memakai OHLC sumber, M5 jika interval lengkap, dan ekor M5 teramati.");
  if(newCrypto) for(const frame of GOLDEN_FRAMES){
    const latest=all[frame].bars.at(-1),r=cryptoRegime(all[frame].bars,all[frame].features,all[frame].bars.length-1);
    if(!latest||!r)continue;
    const fee=costModel(market,latest.close,costs),cost=fee.spread+fee.commission+fee.slippage;
    if(cost>r.atr*1.0)warnings.push(`${frame.toUpperCase()}: biaya total ${cost.toFixed(market.precision??2)} lebih besar daripada ATR adaptif ${r.atr.toFixed(market.precision??2)}; setup harus punya ruang struktural nyata. Tarif belum tentu tarif venue akun.`);
  }
  if (newCrypto) warnings.push("Crypto v4.29: engine khusus, trend continuation, range rejection, breakout retest setelah close terpisah, sweep reclaim. ATR, median true range, volume dan biaya per pair/timeframe; stop berdasarkan struktur aktual. Primary HTF wajib, secondary HTF konteks opsional. SIM bukan hasil live; target 70-80% belum tervalidasi.");
  if (profile === "forex" && forexTargetProfile==="intraday") warnings.push("Forex: profil intraday opt-in. Metode lokal M5/M15/M30 minimum 8/12/18 pip bersih; jalur posisi/swing tetap memakai target panjang. Ini bukan jaminan TP.");
  if (profile === "crypto") warnings.push("Crypto: maksimal dua setup searah yang berbeda per timeframe, hanya satu pending. Jarak entry minimum mengikuti ATR dan risiko; sinyal berkorelasi dan bukan alokasi risiko akun.");
  if (profile === "forex" && forexTargetProfile==="extended") warnings.push("Forex profil extended: minimum target bersih M5 30, M15 40, M30 60, H1 100, H4 150, D1 250, W1 400 pip. Position Retest dan Horizon Range memakai swing HTF tertutup, range teruji dan ruang volatilitas; range kecil tidak dipaksa breakout. Posisi aktif tidak punya batas durasi otomatis. Fundamental hanya mencakup saluran USD; bukan kalender semua mata uang. SIM memakai OHLC sumber, M5 jika interval lengkap, dan ekor M5 teramati. Ledger versi lama tetap dipertahankan.");
  if (profile === "forex" && forexTargetProfile === "balanced") warnings.push("Forex Balanced: target lokal atau target awal dalam range HTF M5/M15/M30/H1, minimum 8/12/18/24 pip bersih. Position Retest H1 dapat memakai target lokal jika pip bersih dan RR terpenuhi. Mode swing memakai target Extended.");
  warnings.push("Model fill berbasis OHLC konservatif; bukan konfirmasi eksekusi broker. Sinyal baru tidak otomatis mengeksekusi order.");
  const sortedSignals = signals.sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
  return { version: GOLDEN_VERSION, market: market.id, evaluatedAt, mode, newsWatch, signals: sortedSignals, candidates, rejections, metrics: summarizeGoldenSignals(sortedSignals, mode), daily: goldenDailyReport(sortedSignals, evaluatedAt, summarizeGoldenSignals, mode, GOLDEN_FRAMES, coverage), coverage, diagnostics,
    limits: { perTimeframe: limit, crypto: 400, forexAndGold: 180, minWarmup: MIN_BARS, liveExecutionTimeframe: gold && mode==="live" ? goldLiveExecutionFrame : "5m" }, assumptions: costModel(market, all["5m"].bars.at(-1)?.close || Object.values(all).find(data => data.bars.length)?.bars.at(-1)?.close || 0, costs),
    profile, methods: gold ? (goldStrategy ? [...Object.values(GOLD_AUCTION_METHODS), ...GOLD_METHODS] : GOLD_METHODS) : newCrypto ? [...CRYPTO_METHODS] : [REGIME_PULLBACK, REGIME_RECLAIM, "liquidity-sweep", "break-retest", "trend-pullback", ...(profile === "forex" ? [FX_PULLBACK, FX_RANGE, FX_TREND, FX_MICRO, FX_BOX, FX_POSITION, FX_HORIZON_RANGE] : profile === "crypto" ? [CRYPTO_PULLBACK, CRYPTO_BREAK, CRYPTO_TREND, CRYPTO_RETEST, CRYPTO_AUCTION, CRYPTO_LEG, CRYPTO_SWING_TRIGGER] : [])],
    config: { shiftedLimitPolicy, ...(gold?{goldMultiStrategy:options.goldMultiStrategy!==false,goldMultiFrames:goldStrategy?GOLD_STRATEGY_FRAMES:["5m","15m"],goldStrategy:goldStrategy?"xau-v435":"legacy-v434",goldOpportunityRanking:goldStrategy||options.goldOpportunityRanking===true,goldConflictPolicy,goldProfitProtection,goldEntryConfirmation,goldNewsProtection:useGoldNews,goldRiskSelection,goldStructureGuard,goldM5ReverseOnActivation,goldM15ReverseOnActivation,goldM30ReverseOnActivation,goldH1ReverseOnActivation,goldAdaptiveDirection,goldMultiMinNetRR:Math.max(1.15,requestedMinRR)}:{}), ...(profile === "crypto" ? {cryptoStrategy:newCrypto?"crypto-v429":"legacy-v428",cryptoMinNetRR:newCrypto?Math.max(1.25,requestedMinRR):minRR,cryptoMinScore:newCrypto?(Number(options.minScore)?minScore:78):minScore}:{}), ...(profile === "forex" ? {forexMinNetPips:FOREX_MIN_NET_PIPS}:{}), nonGoldProtection, wibSessionPolicy, minScore, minRR, goldAdaptiveMinScore: GOLD_ADAPTIVE_MIN_SCORE, goldDirectMinRR: GOLD_DIRECT_MIN_RR, goldAdaptiveFrames: [...GOLD_ADAPTIVE_FRAMES], liveRecentCloses: LIVE_RECENT_CLOSES, targetWinRate: 80, targetWinRateRange: [70, 80], closedStructureVeto: profile === "gold" || profile === "forex" }, fundamental: snapshot, warnings };
}
