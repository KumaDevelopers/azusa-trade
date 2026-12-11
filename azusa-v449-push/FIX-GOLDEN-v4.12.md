# Golden Moment v4.12 - Range Rotation (paper-test revision)

Base: full Git archive commit `8683e5bdedc6c29b8ce681ad015414d246bbdd52` (native v4.11). Unlike earlier isolated tests, this revision was run with the original price-action and DXY modules from that archive.

## Changes
- New XAUUSD route `range-rotation`, for M5/M15/M30. It detects bounded, low-efficiency ranges (16 or 24 closed consecutive candles), repeated confirmed pivots near one edge, a recent bounce and an established opposing boundary. It evaluates the current source close and places a fresh limit instead of reissuing an already-touched historical plan. The setup key uses the confirmed pivot time to avoid repeated orders for the same pivot.
- A new range route can accept observed weak/neutral HTF direction; missing HTF or strong opposing primary HTF still vetoes it. Existing calendar/news, DXY, M5 path, limit, fee and risk gates remain. Net RR >= 1.2 (or stricter explicit user override). Target capped at 1.5R net projection, opposing pivot beyond the confirmation close and opposite range boundary. Levels frozen after issuance. Existing routes keep priority if they qualify on the same source candle.
- H1/H4/D1/W1 still run original independent swing routes. Crypto remains unchanged. This is an intraday Gold revision, not a new crypto or swing performance claim. Range-rotation was not enabled on swing horizons after an exploratory all-horizon variant produced additional losses on the same development sample. This selection is in-sample and requires independent validation.
- Keep the existing 180 gold/forex / 400 crypto per-timeframe caps. Keep existing live ledger key and accept v4.11 issued signals. No dependencies or secrets changed.
- UI version v4.12, method name in Golden panel, versioned audit filename. Existing pip labels/colors, news integration and chart geometry preserved.

## Actual diagnostic comparison
Input: Golden-Diagnostic-XAUUSD-1796719477.json, biquote MT5, captured 2026-12-08 08:44:37 UTC (15:44:37 WIB). 179 closed M5 bars; 179 M15, 179 M30, 168 H1, 179 H4, 179 D1, 84 W1. Costs identical to captured input. No price resampling, future candles, or changed costs. Historical SIM uses the existing conservative OHLC execution policy. Actual calendar/DXY context used only in decision replay at export; historical SIM does not contain historical fundamentals.

| Metric | v4.11 | v4.12 |
|---|---:|---:|
| All SIM plans | 13 | 28 |
| SIM plans last 7 days | 5 | 20 |
| TP | 3 | 6 |
| SL | 1 | 1 |
| Cancelled | 4 | 12 |
| Expired | 0 | 3 |
| Unresolved | 5 | 6 |
| Net R after modeled costs | 2.3001 | 6.1834 |
| Win rate on resolved trades | 75% (4) | 85.71% (7) |
| LIVE decision replay at export (empty ledger) | 0 | 1 pending M15 |

Recent 7-day SIM: 20 plans, 4 TP, 0 SL, 9 cancelled, 3 expired, 4 unresolved. The 20 plans are not 20 executed trades. The M15 pending LIVE decision is historical, not a new current recommendation. All 7 timeframes are still scanned; per-frame SIM counts old -> new: M5 0->8, M15 3->9, M30 0->1, H1 2->2, H4 3->3, D1 4->4, W1 1->1. Crypto snapshots (BTC, ETH, SOL, BNB, XRP) have identical IDs, entry/SL/TP, outcomes and R; 5 TP / 6 SL among 11 closed, so crypto has NOT reached the 80% goal.

This is descriptive in-sample development, not proof of 80% live win rate or guaranteed signal count. Only seven Gold trades resolved in the full sample, correlated horizons, gaps, no historical macro snapshots, no independent holdout. Use paper/forward test. The actual current live market has not been queried or tested.

## Reproduce
After applying patch with robocopy (do not use /MIR):

```
node scripts/replay-golden-diagnostic.mjs "D:\Downloads\Golden-Diagnostic-XAUUSD-1796719477.json"
npm run typecheck
npm test
npm run build
```

Output `...-replay-v4.12.0.json`. Captured LIVE is a replay with empty ledger, not backdated or placed orders. Do not deploy on failed local tests. Full source was run with Node 22 here; the project requires Node 24. Native/Golden targeted: 145 passed, 4 PineTS tests failed because dependency unavailable. Entire suite: 180 passed, 6 failed due missing dependencies; offline npm ci ENOTCACHED. Production build and browser visual test not performed. No claims that the full build passes.
