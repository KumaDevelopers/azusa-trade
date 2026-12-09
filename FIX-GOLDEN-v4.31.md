# Golden Moment v4.31 - Gold M5 limit accessibility and 3-hour visual retention

Base: complete v4.30 source. This is a test candidate, not a verified trading strategy.

## Changes
- CANCEL, EXP and unresolved grey records are hidden from the chart and list 10,800 seconds (three hours) after their original publication (`createdAt`), not resolution. Applies to all pairs and timeframes, LIVE/SIM. A pending or active signal, TP, and SL is not removed by this timer. The full underlying ledger and diagnostic/export/statistics are retained. The UI refreshes its visibility clock every 30 seconds.
- Gold M5 continuation plans that already pass structural and fee/RR checks may try a closer limit inside the observed decision candle, using the median and upper quartile of the last 24 observed contiguous adverse excursions. The new plan must pass the existing checks, preserve the structural stop anchor, not move the stop farther out, and have adequate target room. Range sweeps keep their tested edges. No issued limit moves and no signal is retrospectively filled.
- After CANCEL/EXP without a fill, the same-side M5 zone cannot be offered again under a different method when the decision predates its earlier resolution and the entry/stop are still materially the same. A fresh closed confirmation can qualify. Original outcomes are kept.
- Gold M1 and M5 history refresh at the existing 15-second polling cadence even when there is no pending order, subject to network time, browser timers and provider errors/backoff. M1 remains execution-only, not a new source timeframe. Other market polling and strategy logic are unchanged.
- Engine version 4.31.0; 4.30.0 remains an accepted ledger version. Existing pending, active and closed records keep their fixed original levels. The existing virtual fill, fundamental, costs, cap (180 Gold/FX, 400 Crypto), SL and invalidation rules remain intact.

## Validation and limits
299 dependency-free Golden/fundamental regression tests passed on Node 22.16.0. PineTS and the full Next.js production build were not run here because dependencies and the project's Node 24 runtime were unavailable. Run `npm ci`, `npm run test:golden`, and `npm run build` locally before preview deployment.

Technical replay using the previous XAU diagnostic (asOf 1796803679.568, no M1) is identical to v4.30 aside from the version: 13 TP / 4 SL / 25 CANCEL / 7 EXP / 6 unresolved; M5 0 TP / 0 SL / 5 CANCEL / 2 EXP. Four of those M5 cancellations followed target-before-fill and one followed pre-activation invalidation. Some exploratory variants increased losses and were not retained. No improvement in win rate or M5 completed trade count has been demonstrated. The screenshot was captured after this diagnostic; do not infer actual current fill quality from the old replay. BTC and EURUSD diagnostic signals are identical ignoring version. See `docs/GOLDEN-V431-VALIDATION.json` for reproducible counts.

To evaluate the new LIVE cadence and whether new accessible limits help, export a fresh XAUUSD Golden Diagnostic after preview deployment, confirm engineVersion 4.31.0 and frames.1m, and compare per-timeframe issued, filled, TP, SL, cancellation/expiry counts and net R. The strategy must be tested on independent data; no win-rate claim. Do not erase the ledger or count an unfilled target as TP.
