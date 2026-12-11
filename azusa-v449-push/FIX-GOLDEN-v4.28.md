# Golden Moment v4.28 - candidate, not production validated

- Adds causal closed-candle regime pullback and range reclaim routes; preserves primary strategy priority and market-specific cost/risk checks.
- XAU quality and pending correction from v4.27 retained; pending activation guard generalized to supported pairs. Filled losses remain losses. Ambiguous execution stays unresolved, not a win.
- Balanced becomes default for forex; explicit Extended preference remains supported. Candle caps unchanged.
- All figures in docs/GOLDEN-V428-VALIDATION.json are actual technical replay on available data, not live or out-of-sample results. 70-80% per pair is NOT verified. Gold M5 has no completed position in the revised replay. BTC older sample and SOL remain below target. ETH only one closed trade. Missing diagnostics for 11 supported pairs.
- 281 dependency-free golden/fundamental tests passed. PineTS dependency tests and full Next build were not run; Node 24 and npm ci required for full validation.

## Repeat evaluation

Run `npm ci`, `npm run test:golden`, `npm run build` using Node 24. Run `node scripts/audit-all-pairs-v428.mjs "path/to/diagnostic.json"` with one or more actual diagnostics (optional `--balanced` to compare the forex profile). This also evaluates the five bundled crypto snapshots. The local audit output contains detailed signals, so keep it out of git. Do not deploy to live trading solely on this replay.
