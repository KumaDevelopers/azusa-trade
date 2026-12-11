# AzusaTrade v4.43.0 - WIB session / XAUUSD adaptive direction

Base: user-supplied v4.40.1 source. Existing LIVE ledger key stays unchanged. Existing terminal records are not reclassified. Old unfilled hidden reversal triggers are retired; filled reverse positions retain their side and levels. The SIM checkpoint reader now validates the engine envelope separately from the ledger schema and can recover same-cost v4.40.0/4.40.1/4.41.0/4.42.0 checkpoints if valid. Original browser keys remain untouched. New checkpoints use v4.43.0.

## Changes

- The app enables WIB session policy in LIVE and SIM on all markets: no new signal publication or activation from 00:00 inclusive to 07:00 exclusive. Unfilled pending is cancelled where evidence is sufficient; missing execution intervals are not declared a loss or a confirmed cancel. Active M5/M15 cut at observed boundary price, including costs/slippage; ordinary TP/SL before the boundary wins. M30/H1/H4/D1/W1 remain monitored with normal TP/SL and are not forcibly closed by this session rule. No stale prices or fabricated fills; missing intervals may be unresolved. Browser scanner must be running and feeds fresh for timely virtual exits.
- Remove forced Gold M5 BUY/SELL reversal from production configuration (legacy option retained only for regression). Same-direction LIMIT now follows the actual setup. Keep all previous routes, add causal breakout/retest and trend-pause base recovery route on M5/M15. Fresh closed M5 structural pressure vetoes conflicting new intraday setups and cancels still-unfilled M5/M15 limits after observed opposing pressure. Stops, target walls, fees, news, and fundamental checks stay in place. New Gold M5 risk cap 100 pips including costs (old cap 80); no widening already-issued positions. M15/M30 caps unchanged.
- CUT chart label and card show signed net pips for Gold/Forex, quote-currency move for crypto. Exit includes modeled slippage; spread/commission are deducted for cut. Aggregate net R remains available for audit. No actual broker order or account P/L is implied.
- Existing pure-engine historical callers retain legacy configuration unless explicitly passing `goldAdaptiveDirection:true,wibSessionPolicy:true`; production hook and diagnostic replay script enable these options.

## Offline replay with supplied diagnostic

Capture: 11 Dec 2026 14:35:53 WIB; M5 coverage starts 10 Dec 22:40 WIB, M1 starts 11 Dec 11:36 WIB. Compare fresh technical replay without a pre-existing checkpoint, for signals issued 11 Dec 07:00 to capture. Same OHLC/costs/news schedule; no future fundamentals.

| Config | Issued | TP | SL | Cut profit | Cut loss | Expired | Pending | WR on wins/losses |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| v4.40.1 reversal | 4 | 0 | 2 | 1 | 0 | 1 | 0 | 33.33% |
| v4.43.0 | 6 | 2 | 2 | 0 | 0 | 1 | 1 | 50.00% |

New method produced a TP at 07:30; BUY limit issued at 14:35 is still pending at capture. No claim about future outcome. Target 70% NOT met, no independent forward validation. Full 9-11 December M5 history is not present. Supplied diagnostic LIVE ledger is empty; do not infer actual account win rate from SIM. Session policy naturally reduces overnight count.

## Tests

10/10 new regression cases pass. Full `npm test`: 415 passed, 6 not runnable because acorn, pinets and quickjs-emscripten are not installed in the analysis environment. Run `npm ci`, `npm test`, `npm run build` on Node 24 locally before deploying. No Vercel production verification or remote Git push was performed.

Reproduce: `node scripts/audit-gold-v443.mjs "path-to-diagnostic.json"`.
