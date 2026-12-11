# Golden Moment v4.29 - Crypto Regime Engine (experimental candidate)

**Status: NOT production validated. The requested 70-80% across all crypto pairs is not achieved.**

## Architecture

- All seven crypto pairs now route new setups exclusively through `lib/golden-crypto-regime.mjs`. Four independent setup paths: trend continuation (6/12-bar actual pullbacks), range rejection, breakout only after later closed retest, and failed breakout / sweep reclaim. No direction inversion. Old crypto setup generators are not used by the default strategy.
- Closed-bar regime classification uses each pair/timeframe's ATR, median true range, relative volatility, movement efficiency, slope and exchange volume. Primary higher timeframe must be available; secondary context is optional, and strong opposing confirmed trend vetoes a setup. W1 has no higher timeframe and uses its own closed context.
- Crypto planner uses actual invalidating swing plus adaptive buffer, bounded limit alternatives, target before confirmed material opposite pivot/range wall, minimum 1.25 net R (default), typical target up to 1.35 net R, and maximum modeled spread+commission+slippage of 40% of actual price risk. This is a design assumption and not an optimal calibrated fee budget. Stops are not widened to pass fee tests. Default fee assumptions and configured manual costs are unchanged.
- Existing conservative shared OHLC lifecycle retained: a genuinely unfilled invalid pending can cancel; ambiguous ordering stays unresolved; genuinely filled stops remain losses. All previous LIVE records, fixed issued levels and local ledger identity are retained. SIM is recomputed for the new strategy; legacy replay remains available via the audit-only option `cryptoStrategy: 'legacy-v428'`.
- Gold and FX strategy generation, target profiles, costs, execution and candle caps unchanged; global version identifier increases and current-version virtual preactivation rule remains compatible. Exact v4.28 parity checked against supplied XAUUSD and EURUSD diagnostics (ignoring only new version metadata). Crypto runtime cap 400; noncrypto 180. Fundamental/volatility execution gates retained.

## Evidence, not a target claim

| Sample | v4.28 TP/SL | v4.29 TP/SL | v4.29 WR | v4.29 net R |
|---|---:|---:|---:|---:|
| BTC snapshot | 1/3 | 3/1 | 75.00% | +2.98 |
| ETH snapshot | 1/0 | 1/2 | 33.33% | -0.65 |
| SOL snapshot | 2/3 | 3/0 | 100.00% | +4.04 |
| BNB snapshot | 2/1 | 1/1 | 50.00% | +0.35 |
| XRP snapshot | 4/2 | 1/3 | 25.00% | -1.66 |
| BTC latest diagnostic | 10/3 | 11/8 | 57.89% | +6.85 |

The two BTC diagnostic windows overlap and are not independent. BTC M5 has no completed result in the final revised replay. The bundled data lacks M30/W1 and does not include ADA/DOGE. Across candidates, exploratory variants were evaluated on these same samples, so they are not untouched out-of-sample evidence. No fees were reduced to improve the result. These results are SIM, not LIVE or broker fills. Do not use a small sample win rate to approve a live release.

## Tests and repeatable comparison

286 dependency-free Golden/fundamental tests passed (including seven new v4.29 tests). Historical crypto fixtures explicitly select the old route for regression; no old assertions were removed. Full Next.js production build, dependency-based PineTS tests and live/independent validation were not run here. Node 24 and npm ci required on your machine.

```
node --test tests/golden-crypto-v429.test.mjs
npm run test:golden
npm run build
node scripts/audit-crypto-v429.mjs "path/to/Golden-Diagnostic-BTCUSDT.json"
```

The audit evaluates all available bundled crypto plus supplied diagnostics using unchanged costs, and prints per-pair and per-timeframe outcomes; local detailed JSON is ignored by git. Add `--enforce` to fail an initial numerical release gate if any provided crypto sample has fewer than 100 closed trades, WR below 70%, net R <= 0 or any supported pair has missing data. Passing that numerical gate would still not validate independent out-of-sample or forward results. This gate intentionally fails on current evidence. Keep this branch isolated from production. Full metrics are in `docs/GOLDEN-V429-VALIDATION.json`.
