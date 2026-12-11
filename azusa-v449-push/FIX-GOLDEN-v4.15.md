# Golden Moment Native v4.15 - Intraday and swing trigger candidate

Changes from v4.14:
- Separate forex M5/M15 micro trend and tested range retest, and crypto M5/M15 volume-leg and wide auction retest. Old passing methods keep priority on the same source candle. Crypto additions permit up to 5 ATR and cost/risk up to 25% only where observed structure supports the risk; other methods retain 3 ATR and 20%. Fees are not reduced.
- Gold M30-W1 closed-source swing structure, plus M30/H1 tested range rotation. Gold H1/H4/D1/W1 can use closed M15/H1/H4/D1 triggers, respectively. Structure/ATR and timeframe identity remain based on the higher source frame. Live execution remains M5.
- M30 source-OHLC replay for new direct routes before available M5 history; no inferred M5 confirmations. Historical resolution is disclosed per plan. Swing trigger replay uses trigger-frame OHLC. Ambiguous outcomes remain conservative. Missing history remains unresolved.
- Existing ledger versions retained; no edits to issued levels. 180/400 caps and existing pending/active/TP/SL colors and 72-hour gray visibility are unchanged. No new dependency.

## Evidence and limitations

Same three diagnostic snapshots from Dec 9, 2026 around 08:53 WIB, empty ledger, historical technical replay, unchanged cost inputs; no historical macro series. 7-day results (plans / TP / SL / net R):

- BTCUSDT: 6 / 2 / 0 / 3.40R -> 8 / 2 / 0 / 3.40R. Both new M15 plans expired; M5 still zero.
- GBPUSD: 4 / 2 / 1 / 1.81R -> 10 / 3 / 2 / 2.15R. 24h net R -0.66; M5 has no TP.
- XAUUSD: 9 / 2 / 0 / 2.78R -> 20 / 5 / 2 / 4.64R. M30 2 TP and 2 SL; H1 1 TP; D1 new plan unresolved; H4/W1 no plan in last 7d. 24h TP/SL unchanged (2/0).
- Earlier Gold Dec 8 snapshot: 19 / 4 / 2 / 3.03R -> 32 / 7 / 5 / 3.89R.
- Snapshot LIVE publication count remains zero in all three latest pairs. These in-sample results do not prove improved prospective performance or 80% win rate. Increased counts are partly due to expanded replay coverage and different resolution, not equivalent live trade opportunities. Evaluate using paper trading first; do not automatically trade this candidate.

Tests: 185/185 focused native tests, 224/230 full suite; six missing dependencies (PineTS, Acorn, QuickJS). Build and browser not verified in this environment. Run npm run typecheck, npm test and npm run build locally.
