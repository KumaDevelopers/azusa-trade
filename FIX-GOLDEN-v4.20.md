# Golden Moment v4.20 - M5 compact range and target candidate

**Experimental patch for paper testing, not a validated profitable strategy.**

- XAUUSD M5 only: new failed-auction / compact range reclaim route, requires separate closed confirmation; genuine wick/structural SL and target bounded by the range and unbroken opposing pivots. Strong opposing HTF, two opposite HTFs, opposing fresh structure or missing HTF veto it. Lower-priority fallback on the same decision candle.
- Most Gold M5 routes now target up to 1.35R net (liquidity-sweep and explicit sweep rules retain their prior projection). Minimum RR gates unchanged; target can be shorter only if the structural target and net RR still qualify.
- For deep limits, try a bounded, shallower retracement BEFORE publication if it passes the same risk, cost, RR, structural and anti-chase checks. No moving entry, TP or SL after issue.
- Planned Gold M5 loss including costs stays at most 80 pips (one pip = 0.10 USD price move); gap/slippage can exceed this. Other timeframes/markets unchanged. 180/400 candle caps retained.
- Original v4.19 ledger retained; never rewrite existing trade outcomes. Pending/TP/SL colors unchanged.

## Results
Four overlapping exports, not four independent samples. Latest snapshot (9 Dec 2026 10:38 WIB) M5 SIM: v4.19 9 plans, 1 TP, 0 SL, 7 unfilled, 1 pending; v4.20 8 plans, 1 TP, 0 SL, 6 unfilled, 1 pending. Snapshot LIVE decision replay: same one pending. No improvement on that latest snapshot.

Merged chronological decision replay (379 unique closed M5 candles, 325 evaluations, 180 candle cap per evaluation, hypothetical neutral macro, latest duplicate candle retained):
- v4.19: 24 plans, 2 TP, 4 SL, 12 cancelled, 5 expired, 1 pending, -1.2339R.
- v4.20: 26 plans, 4 TP, 4 SL, 12 cancelled, 4 expired, 1 unresolved, 1 pending, +1.2803R. Planned risk 33.8-70.6 pips.
- Winrate 33.3% -> 50% of resolved trades, NOT 70-80%. Multiple candidates evaluated on the same samples, no independent validation. Historical actual fundamental data unavailable. One W1 duplicate differed; no differing duplicate M5 candle. No change to execution/fill convention.
- Other Gold TFs and BTC/GBPUSD/EURUSD/USDJPY replay signatures unchanged on supplied comparison snapshots.
- Native and fundamental 236/236; all tests 280/286, six missing-dependency failures. Typecheck/build not rerun in this environment.

Run audit-golden-m5-walk.mjs with diagnostic JSON paths in chronological or arbitrary order. It uses only closed candles as of each evaluation and does not publish real trades. Compare results before and after installing. Apply via robocopy from azusa-trade-main, exclude .git, node_modules, .next, .env and .env.*. Do not use git am. Run tests/typecheck/build. Paper test only; do not consider this a production performance upgrade before independent testing.
