# AzusaTrade v4.6.2 - BTC Flexible Golden Moment

Base: AzusaTrade-v4.6.1-Full-Source.zip. BTCUSDT strategy only; Gold settings and other asset strategies are retained. No broker orders are executed. Version label follows the requested v4.6 family. Existing ledger versions including 4.6.1 remain supported.

## Changes

- Four alternative BTC routes, available on all seven frames: local pullback/reclaim, tested range rejection, local breakout/retest, wider confirmed swing pullback. The wider swing route is restricted to ATR <= 200 USDT, when the fixed offset is at least one ATR. A true observed swing must justify the risk; no artificial widening just to cover fees.
- New routes plan the final price with mandatory 200 USDT offset already included. The pre-offset reference is derived from the final valid plan, not an issued order. After-cost minimum RR remains 1.25, risk fee cap remains 40%, and risk is capped at 4 ATR for the new routes. No target beyond the observed opposing structural wall. Older compatible routes retain their existing translated-price planner; new BTC breakout proposals must also remain on the reclaimed side of the pre-breakout range after offset. Both sides supported.
- Breakout alternatives require at least one aligned higher context; neutral primary context remains acceptable for qualified local pullbacks. Missing primary context, extreme volatility and sufficiently strong opposition still veto. Volume, fundamental, scheduled news, WIB session and actual-fill guards remain. New routes use 6 source bars of pending validity on M5/M15 and 4 on other frames, subject to earlier invalidation, news or session cancellation. No double offset. Existing issued/terminal signals are not repriced. No fabricated outcomes for incomplete OHLC coverage.
- Gold 30 pips, Gold reverse MARKET M15/M30/H1, and BTC 20 configured pips (200 USDT) unchanged. Both LIVE and SIM enable BTC flex. No trade count quota; 70-80% is a target, not a guarantee.

## Same-input technical replay

Diagnostic `Golden-Diagnostic-BTCUSDT-1797039628.json`, 12 Dec 2026 WIB. The comparison with the new BTC routes OFF reproduces the original 31 records and 4 closed results. Costs, session rules and candle history are identical. Each TF has 399 closed source candles; different TF windows span different lengths. M5 covers only about 33 hours. All results are simulations; several exploratory variants were assessed using this same diagnostic, so it is not an independent holdout. Full historical fundamental context and actual execution are not tested.

| Metric | v4.6.1 baseline | v4.6.2 revised |
|---|---:|---:|
| Issued SIM records | 31 | 61 |
| Closed wins | 2 | 7 |
| Closed losses | 2 | 3 |
| TP | 1 | 7 |
| SL | 2 | 2 |
| CUT PROFIT | 1 | 0 |
| CUT LOSS | 0 | 1 |
| Win rate | 50% | 70% |
| Net R | -0.13369654 | +6.94701645 |
| Cancelled | 7 | 12 |
| Unresolved | 19 | 39 |
| Active | 1 | 0 |

Publication by timeframe: M5 1 -> 1, M15 2 -> 3, M30 4 -> 6, H1 3 -> 5, H4 5 -> 11, D1 4 -> 12, W1 12 -> 23. M5 candidate patterns 24 -> 95 but only one qualifies; its revised replay outcome is TP. Frequency has not been demonstrated to increase on M5. D1/W1 are all unresolved due to unavailable historical intraday paths around the WIB boundary; these are not completed wins. In the calendar dates Dec 10-12 WIB (outcome date), baseline 1 win/1 loss (50%), revised 4 TP/1 SL (80%). Dec 10 2/2, Dec 11 2/3 (66.67%), Dec 12 no closed outcomes at snapshot. No guarantee of daily 70%. At the diagnostic timestamp, both revised LIVE candidates on M30 fail higher-frame confirmation; no new LIVE signals published. No live performance verification.

## Verification

Node 22.16.0: 18/18 new tests pass. Full suite 572 pass, six fail due to missing runtime dependencies (acorn, PineTS, quickjs-emscripten). Gold diagnostic comparison from original full source vs revision: all 54 signal records identical except release version. Production typecheck/build, Windows CMD execution, GitHub push and Vercel deployment are not tested here. Project expects Node 24.x. CMD runs npm ci, tests, typecheck, build and then pushes only if successful; no force push. Review diff before accepting full-source replacement; any intervening remote edits could be overwritten by the mirror. Git backup branch is local.

Reproduce comparison: `node scripts/audit-btc-v462.mjs "Golden-Diagnostic-BTCUSDT-1797039628.json" btc-v462-audit.json`. Summary JSON supplied separately; source ZIP contains no new raw user diagnostic.
