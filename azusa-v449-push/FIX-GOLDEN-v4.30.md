# Golden Moment v4.30 - XAUUSD execution evidence and M5 structures

Base: v4.29. This is a test candidate, not a verified production trading strategy.

## Changes
- Gold limit publication uses fresh, contiguous M1 from the same feed when available; otherwise new limits use M5. M1 is execution-only, not another signal timeframe. 180-bar cap remains. An existing M1 limit cannot be filled using M5 or a higher-timeframe wick. Existing M5 orders retain their original execution timeframe.
- A closed full eligible execution candle must penetrate the limit by at least one tick; the engine records the observed OHLC interval and time. This is a virtual fill, not an exchange/broker fill. A candle before validity or an incomplete candle cannot trigger a new fill. Forming candles can still invalidate an unfilled setup; ambiguous sequences remain unresolved. Gold replay uses available M5 after coverage begins instead of overlapping source candles; historical coarse OHLC before coverage is an approximation. Gaps are not backfilled with invented ticks.
- Gold M5 adds confirmed structural pullback/retest and range-edge setups, closer structural limits, and 30-minute expiry for new routes. Net RR >=1.30 on the new routes. Existing risk caps, costs and macro gates remain. M15/M30/H1 get opposing-pressure protection. Same-side reentry after a recent realized SL requires fresh confirmation; after two recent losses a fresh structural break is required. Legitimate recorded LIVE losses are not deleted.
- The chart distinguishes LIVE and SIM and reports the observation time of virtual fills when evidence exists. Original signal creation time remains separately visible.
- No change to v4.29 crypto strategy or Forex strategy. BTCUSDT and EURUSD diagnostic replay signal parity verified, ignoring only the engine version field.

## Validation
295 dependency-free Golden/fundamental tests passed (9 new focused regressions). PineTS tests, TypeScript/Next.js build and real-feed M1 integration were not run: dependencies and Node 24 runtime are unavailable here. Run npm ci, npm run test:golden and npm run build locally before preview deployment. Use Node 24.

The historical XAUUSD diagnostic `Golden-Diagnostic-XAUUSD-1796803679(2).json` predates the screenshot and contains no M1 data. Same candles and costs, technical replay: v4.29 13 TP / 5 SL (72.22%, +12.42R); v4.30 13 TP / 4 SL (76.47%, +13.42R). M5: 6 signals before vs 7 after, zero closed in both; 5 cancel and 2 expiry after. M15: 4 TP/2 SL before, 4 TP/1 SL after. M30 and H1 closed counts unchanged. This sample was also used for development and is not an independent holdout. The aggregate win rate is descriptive, not a guarantee. No new LIVE performance can be measured from it. The exact latest chart's fill cannot be reconstructed without a fresh diagnostic. M1 synthetic tests verify execution rules, not strategy performance.

After preview deployment: export a new Golden Diagnostic; verify engineVersion 4.30.0, XAUUSD frames.1m/coverage.1m, and each new fillEvidence/validFrom. Do not reset the LIVE ledger or modify past outcomes manually. Run `node scripts/replay-golden-diagnostic.mjs "<diagnostic.json>"` for reproducible replay. Collect fresh independent samples per timeframe including M5 before assessing profitability.
