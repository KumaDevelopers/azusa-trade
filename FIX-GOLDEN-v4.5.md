# Golden Moment Native v4.5 (patch for v4.4)

Apply only to the current v4.4 repository. This is not a complete project. No dependency or environment changes. Keep the existing `gold-price-action.mjs`, `dollar-context.mjs`, hooks, chart renderer and ledger data.

Changes:
- XAUUSD scans M5, M15 and M30; all plans still use M5 execution and chart-independent IDs. M5 uses closed-candle structural sweep/reclaim, break/retest and trend-pullback rules already present in the engine. M15/M30 confirmation logic remains in place.
- Gold HTF: both required inputs must be observed and fresh; neither can oppose. Primary alignment is accepted with neutral secondary. Neutral primary with aligned secondary additionally requires source trend alignment. A specialized M15 range sweep can use two observed neutral HTFs; it must still meet the wick/reclaim, price and risk checks.
- Gold default confluence score 78 (was 82; M15 sweep floor was 85). Range sweep has separate regime evidence (8 score points). Explicit minScore overrides still work; the score is not win probability. Crypto default unchanged (82).
- DXY when present and opposing remains a veto for sweep/zone; missing DXY alone no longer adds a veto. The live fundamental context must still be valid and permit new signals. News blackout/conflict, source freshness, data gaps, confirmed structure, risk/fees and fixed entry/TP/SL protections remain.
- M5 technical replay uses publication delay and no historical fill before validFrom; no SIM is promoted to LIVE. Prior 4.4 issued plans remain readable and frozen in the engine.
- Gold engine maximum 180 candles, crypto 400 per source timeframe; chart history may separately show more candles. Existing orange/green/red chart visuals unchanged. UI shows counts and top 3 rejection reasons.

Validation limitations: the uploaded v4.4 ZIP has only five files, and the local environment cannot resolve GitHub. For isolated engine checks we used v3.7 instruments/display and temporary empty price-action exports; the unavailable DXY module was not exercised. The three new regression tests passed, including M5 live/replay, confirmed neutral/missing/opposing HTF and M15 range sweep. These are synthetic fixtures, not live price/news or a performance test. In the isolated engine suite 45 of 46 tests passed; the DXY test was not verifiable because its real module was absent. No stubs are included in this patch. Full npm test/typecheck/build must run against the actual v4.4 checkout after applying this patch.

Crypto descriptive snapshot audit: both v4.4 and v4.5 produced 16 plans, 11 resolved (5 TP, 6 SL), 45.45% win rate, +4.00R with the bundled snapshots and assumed fees. No Gold snapshot or historical news data was available. Win rate >=80% and improved XAU performance are not verified. A market without an eligible setup may still produce zero signals; do not force trades or hide losses.
