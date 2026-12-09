# AzusaTrade v4.34 - Daily performance audit (WIB)

The target is a per-pair daily evaluation, not a pooled historical win rate. No guaranteed daily return or win rate. This is an accounting and diagnostic release; the default strategy logic is unchanged from v4.33, not an independently validated strategy improvement.

- The Golden panel defaults to today's calendar date in Asia/Jakarta; choose yesterday or any observed date, timeframe and resolution-date/issue-date cohort. LIVE and SIM remain separate. `0%` for all losing completed trades, `null`/dash for zero completed trades. Net R, fills, cancellations, expiry and unresolved results remain visible. Historical aggregate is demoted to a separate collapsible section.
- The daily report is derived from the complete signal ledger, not the filtered chart. Old valid losses, TP, and their original timestamps are retained, including v4.33 records; no localStorage reset. Cross-midnight trades are assigned to the actual outcome date, with an additional issue-date cohort. Diagnostic schema 3 exports both the backward-compatible aggregate metrics and daily results by timeframe and method, with coverage and cutoff.
- Experimental Gold M5/M15 candidate ordering prioritizes score, RR and pre-publication retracement geometry, not a method name. It is available only as the explicit engine option `goldOpportunityRanking:true` / offline audit comparison. It is **disabled by default**: no improvement on 9 Dec and 10 existing strategy-selection tests fail when enabled globally. No existing order is repriced or outcome changed.
- All candle caps, limit-only execution, existing fundamental checks and three-hour grey-label display policy preserved. Crypto and Forex strategies unchanged.

## Captured diagnostic, 9 Dec 2026 through 15:07 WIB

Source: Golden-Diagnostic-XAUUSD-1796803679 (v4.26.0). No M1 or later OHLC. The original captured LIVE record contains 0 TP / 2 SL (0%, one previously documented pre-activation issue). This is the captured record, not the later repaired ledger. Original captured SIM: 2 TP / 4 SL (33.33%). Replayed v4.33/v4.34 default on identical historical inputs: 2 TP / 2 SL (50%, +0.92055R), M5 1 TP / 0 SL, 8 CANCEL, 2 EXP; M15 1 TP / 1 SL, H1 0 TP / 1 SL. The 8 Dec replay is 4 TP / 0 SL; there is no M5 coverage for that day under the supplied cap. All-history replay is 14 TP / 4 SL (77.78%), NOT today's result.

Experimental candidate order: 8 Dec 4 TP / 0 SL with 6 instead of 9 CANCEL; 9 Dec remains 2 TP / 2 SL and 13 CANCEL across frames. It is not a proven improvement. No new claims for the latest 17:37 snapshot or forward results. The same data has been repeatedly examined during development and cannot serve as independent validation.

Run `node scripts/audit-golden-daily-v434.mjs "Golden-Diagnostic-XAUUSD.json" daily-audit.json` with a fresh diagnostic; it includes the captured LIVE ledger and separates captured SIM, default replay and experimental replay. Use the same script for other pairs. A full calendar day of actual observations (and multiple independent sessions) is required for meaningful comparisons; a day with few completed trades remains a small sample.

327/327 dependency-free Golden/fundamentals tests passed (8 new tests) on Node 22.16.0. TSX syntax transpilation passed; full Next.js build, actual PineTS runtime, feed and fresh forward performance were not verified in this environment. Use Node 24 per package.json and run `npm ci`, `npm run test:golden`, `npm run build` locally.
