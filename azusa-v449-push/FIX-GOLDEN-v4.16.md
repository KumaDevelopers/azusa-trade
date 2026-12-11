# Golden Moment v4.16 - Forex extended target candidate

Patch only over v4.15. No dependency changes. No order execution.

- Forex-only minimum planned net target (after spread and commission, in price pips): M5 30, M15 40, M30 60, H1 100, H4 150, D1 250, W1 400. JPY pip = 0.01; other supported FX pip = 0.0001. Gold/crypto unchanged. The intermediate and higher-frame floors are selected defaults, not empirical optima.
- Forex target planner can use confirmed higher-frame structures and volatility. Position Retest and Horizon Range use new closed-bar confirmations. Narrow range trades do not get an arbitrary TP extension. Confirmed material pivot walls, net RR, cost, and structure caps apply; extended targets can have a longer holding time. Position Retest/Horizon Range risk is limited to 4 source ATR and minimum net RR 1.45. Pending extended setups expire according to source timeframe. Active positions retain fixed entry/SL/TP with no forced time exit. Missing intervals remain unresolved, not assumed wins.
- No old LIVE ledger levels are changed. Old SIM history is recalculated by the new policy. Keep the 180/400 candle caps and original news guards. Historical calendar context is unavailable; FX macro coverage still uses the available USD feed and does not fully cover other currencies.

## Validation (supplied snapshots, not independent out-of-sample)

Empty-ledger technical replay of the Dec 9 diagnostic files, signals published within seven days of each snapshot:

| Pair | v4.15 plans | v4.16 plans | v4.15 TP/SL | v4.16 TP/SL |
|---|---:|---:|---:|---:|
| GBPUSD | 10 | 1 | 3/2 | 0/1 |
| USDJPY | 12 | 2 | 3/1 | 0/0 |

GBPUSD H1 125.6 net planned pips stopped. USDJPY M15 77 and M30 63.5 net planned pips remain active in SIM. No M5 issued, no LIVE at either snapshot. No claimed improvement in win rate/frequency; strict floors significantly reduce opportunities on these samples. Gold and BTC replay signals identical apart from version (47 and 17 plans across full histories). The test fixture range was widened for passing new pip-floor tests and the original narrow fixture now explicitly tests rejection. New tests cover pip conversion, both directions, no future HTF, material barriers, missing data and preservation of earlier live levels.

Overall 244/250 tests pass; six cannot run without dependencies (PineTS, Acorn, QuickJS). Production build not tested here. Evaluate in paper trading; this is an experimental target-policy patch rather than a proven strategy. The audit JSON is separately delivered.
