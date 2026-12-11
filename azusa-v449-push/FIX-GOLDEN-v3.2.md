# Golden Moment v3.2 — signal visibility and diagnosis

- Azusa native Golden engine is authoritative for automatic fundamental + MTF signals. The standalone Pine companion is still available in the editor but hidden from chart while native Golden is enabled. Its manual fundamental input and HTF limitation have NOT been replaced with live news in Pine. **Superseded in v3.3:** Pine is no longer hidden; see FIX-GOLDEN-v3.3.md.
- Neutral fundamental uses the normal score floor (82), not the old 86. Every hard structural, HTF, risk, fee, news and data check remains.
- Nonnumeric announcements no longer wait for a nonexistent numeric actual after their blackout. Actual/consensus for measurable releases still required by existing policy.
- Technical replay is explicitly SIM, separate from live ledger and statistics, available on chart by default and in Golden > Simulasi. The toggle can hide SIM. It uses the current capped window and native source timeframe execution, not historic fundamental or broker fills. Results may change with the sliding data window.
- Golden panel reports per-frame closed candle count and status, current rejected candidates and reasons. No automatic trades, no guaranteed signal count or winrate.
- No key needed for biquote calendar. Gold/forex cap 180, crypto cap 400.
- Verification: 52 focused Node tests pass; TS syntax transpilation only. Dependencies are not installed and DNS resolution to biquote fails in this environment, so production build, full typecheck, real broker/feed and browser QA are not verified. Run npm ci, npm run typecheck, npm test, npm run build locally before pushing.
