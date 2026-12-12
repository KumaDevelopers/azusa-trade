# AzusaTrade v4.49.0 - Direction arbitration + shifted pending limits

Source: the supplied v4.48.0 archive. Production LIVE and technical SIM enable `shiftedLimitPolicy: true` in `components/use-golden-signals.ts`. Direct replay callers may explicitly set this option to reproduce the new rules; historical comparison callers without it keep the v4.48 engine policy.

- Only XAUUSD and BTCUSDT. M5, M15, M30, H1, H4, D1, W1. XAU SELL +3.00 / BUY -3.00; BTC SELL +200.00 / BUY -200.00 quote-price units, matching the requested numeric examples (not a claim of a standard BTC pip definition).
- Translate entry, entry range, SL and TP by exactly the same offset once. Maintain original absolute stop/target distance; recalculate price-dependent fees, risk and net RR. Retain original plan in `limitOffset`. Original technical/fundamental filters still apply. Do not publish when adjusted levels/fees/expiry no longer qualify. New entries fill on inclusive touch of the shifted level with closed OHLC, not on the old level. Existing volatility/news/blackout protection applies, and ambiguous/missing evidence is unresolved, not fabricated WIN/LOSS. Verified no-fill expiry becomes CANCEL. The wider offset can produce fewer fills.
- For each market and each ledger independently, coordinate candidate publication across all seven source timeframes, including the same timeframe. At each observation rank eligible proposals/existing directions by setup confluence score plus 8 points for aligned source structure and 4 for aligned M5 structure (subtract for opposition; neutral/missing structure 0). Ties preserve the existing direction; same-time candidates prefer higher rank, then longer timeframe. Opposite pending is CANCEL if verified unfilled, opposite active is CUT at observed quote with modeled fees and slippage. Preflight is atomic; if fill or exit evidence is missing, block new opposition rather than fake a cut. Existing opposing legacy positions are reconciled when evidence permits. Same-side setup capacity/risk rules remain. These are virtual signals, not broker orders.
- LIVE and SIM remain separate ledgers. Hide open opposing SIM in the chart/card display if LIVE is open; retain full SIM outcomes in the diagnostic. Matching setup identity deduplication remains unchanged. Do not close a LIVE position based solely on SIM.
- The old Gold M15/M30/H1 market reverse-on-activation is disabled in production, because these new orders must enter as actual pending limits in the selected direction. Legacy pending may migrate prospectively only after verified unfilled observation, resetting its eligibility time without extending its expiry; otherwise the old record remains until evidence permits resolution. Known filled positions keep original entry, TP and SL, and prior terminal results are retained (existing legacy historical correction rules are unchanged).
- Existing 00:00-07:00 WIB policy, non-Gold protection, candle caps and unrelated pairs remain. Not an investment performance claim.

## Verification

Node v22.16.0 container; 14 additional tests pass, including exact-touch BUY/SELL for all seven timeframes for both pairs, legacy pending migration, same/cross-timeframe conflicts, display priority, and historical fixture replay. Full suite: 464 pass / 6 unavailable because PineTS, acorn and quickjs-emscripten runtime dependencies are not installed. App specifies Node 24.x. No production build, deployment, or fresh LIVE diagnostic verified.

Replay on supplied archive fixtures with production flags (including v4.48 reverse settings for comparison), no historical actual fundamentals, no forward performance validation:

| Pair / end time WIB | v4.48 wins/losses | v4.49 wins/losses | v4.49 cancelled |
| --- | --- | --- | --- |
| Gold Dec 11 2026 14:35 | 6 / 3 | 2 / 2 | 15 |
| BTC Nov 23 2026 22:41 (UI default rate costs) | 2 / 1 | 0 / 1 | 4 |

Wins/losses include CUT. Very small retrospective samples, not daily/live winrate. BTC fixture lacks M30 and W1; tests verify those timeframes synthetically, not with fresh market data. This replay does not demonstrate improved performance.
