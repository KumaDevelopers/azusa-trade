# Golden Moment v4.13 - Market-specific strategies and chart cleanup

Apply on v4.12.1 (chart fix). No new package or credentials. Gold/forex 180, crypto 400 source bars. Existing live ledger key, signal IDs and frozen order levels are unchanged; v4.12.0 and v4.12.1 are recognized versions. No execution of broker orders.

## Chart and panel
- PENDING blue (#3b82f6), including the selected entry line. ACTIVE orange, TP green, SL red.
- CANCEL, EXP and unresolved (?) disappear from chart and signal list/archives 72 hours after resolvedAt (fallback createdAt for legacy records). A selected old grey signal cannot bypass the rule. Refresh clock runs every 30 seconds even when scanner is paused. The underlying ledger/audit is deliberately preserved to avoid altering statistics or reissuing a historical setup. Actual TP/SL and open positions are not removed by the grey cleanup.
- Existing chart coordinate fix, pip labels, timezone and seven-day SIM display remain.

## Strategy
Shared lifecycle, causal OHLC handling, macro blocking, cost limits and baseline methods retained. Each market has its own additional routes in lib/golden-market-strategies.mjs.
- Gold: pressure filter for Range Rotation; new Gold higher-frame pullback, swing range and compression channel reclaim (M15-W1). Pullback requires two directional closes, stronger HTF and a local structure close; channel requires genuine compact base without premature breakout. No forced signal or synthetic bars. Gold M5 still uses prior routes plus rotation pressure protection.
- Forex: pair-specific price/ATR pullback and low-efficiency range reclaim with separated tests; no exchange volume requirement. Existing calendar models USD news, not full local currency coverage. Higher TF session gaps only allowed in specified maintenance/weekend boundaries.
- Crypto: volume-confirmed pullback and compression breakout; fee/risk validation remains; minimum net RR 1.35 on new routes. No M5 automatic reversal. New profiles cannot leak into a different asset class.
- All seven timeframes scanned independently when source/HTF data are present. Never label a historical SIM as LIVE. LIVE entry must remain untouched and fundamental must permit publication; SIM is technical-only.

## Audit (same inputs, not independent forward test)
Gold original diagnostic asOf Dec 8, 2026 15:44 WIB (NOT the screenshot on Dec 9). Full sample v4.12: 28 plans, 6 TP, 1 SL, +6.1834R. v4.13: 27 plans, 6 TP, 1 SL, +6.1834R. Recent seven days: 20 -> 18 plans, 4 TP / 0 SL both; cancelled/expired 12 -> 10, unresolved 4 both. New D1 channel signal is historical and unresolved. The Gold swing frequency improvement and reduction of Dec 9 SL are NOT verified by these data. One pending live decision on old snapshot both versions (not an observed live order). Initial looser swing experiment produced two additional H1 SL and was rejected.
Crypto five original Binance snapshots collected Nov 23, 2026: 16 -> 22 plans, 5 -> 7 TP, 6 -> 6 SL, net +4.0015R -> +7.6015R, with assumed unchanged UI fees. BTC 5 -> 5 plans, ETH 0 -> 0, SOL 5 -> 7, BNB 1 -> 3, XRP 5 -> 7. M30 and W1 data missing. No real forex candles available; forex test fixtures only. Target 80% and current-market frequency not verified. Do not equate plans with fills.

## Test
Native regression suite with original price action and DXY modules passed, including market-profile isolation, 20 per-timeframe BUY/SELL tests, fee/volume, blocked news, missing HTF, old ledger, no lookahead and retention. Full npm test: 209/215 passed under Node 22. Six failures due to missing acorn, quickjs-emscripten and pinets dependencies; TSX syntax transpilation passed, full typecheck/browser/production build unverified. Project requires Node 24.

## Reproduce
node scripts/replay-golden-diagnostic.mjs "D:\Downloads\Golden-Diagnostic-XAUUSD-1796719477.json"
npm run typecheck
npm test
npm run build

Export fresh diagnostic OHLC for XAUUSD, forex pairs (e.g. EURUSD), BTCUSDT and ETHUSDT to audit latest SL and validate frequency out of sample.
