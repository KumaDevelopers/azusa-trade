# AzusaTrade v4.6.1 - Gold Flexible Golden Moment

Base: the uploaded GitHub full source `azusa-trade-main (1).zip`, engine v4.54.0. The user requested the v4.6 release family; v4.6.1 is a new identifier, not a rollback to the historical v4.6.0. This base preserves the more recent LIVE/SIM history-recovery implementation, rather than replacing it with the earlier v4.48-derived full source. Earlier engine versions v4.52.0, v4.53.1, v4.54.0 and the previous release label v4.6 remain readable. No old issued level is intentionally repriced by this update.

## Strategy

- XAUUSD only: added two independent closed-bar routes on M5, M15, M30, H1, H4, D1 and W1: confirmed local pullback/reclaim and a tested S/R range bounce. D1/H4 may span a scheduled weekend gap, never an unknown weekday gap. W1 can confirm its own structure. New routes use real source swing extremes for SL, a structural target wall and after-cost RR, with at least 75 rule-confluence points; the score is not a probability. All original news, session, volatility, risk, entry confirmation and missing-data guards remain.
- A previously rejected entry can be re-planned at bounded, deeper prices only for the new routes or a confirmed source break supported by HTF. Candidates must pass the original SL, fee, target wall, RR and location gates; never widen the SL cap or invent a target just to issue a signal.
- Application enables `goldFlexibleRoutes: true` for both LIVE and SIM. The pure engine accepts an explicit false/default-off for reproducible historical comparisons. The audit script follows the application policy and separately supplies available historical candles to SIM; LIVE still requires fresh market data and a valid fundamental snapshot.
- Restored previous explicit user settings: Gold new pending offset +/-3.00 (30 pips); BTC +/-200.00 (20 pips under the requested convention). Recalculate TP/SL/costs before publication, keep original structural TP cap. New v4.6.1 offsets use exact-touch virtual fills on closed execution candles; older published v4.54.0 orders retain their original penetration rule. No-fill with verified coverage becomes CANCEL; unobserved path remains unknown. Reverse MARKET Gold M15/M30/H1 enabled on both books: shifted original limit is the trigger; opposite virtual position starts at observed close. M15 keeps the legacy adaptive risk distances. No M5 forced reverse. Other asset strategies are unchanged.
- Preserve the v4.54.0 cross-book reconciliation and display rules. LIVE and SIM histories are independent. Conflicting open directions on the same timeframe remain hidden until evidence can resolve them. No artificial TP/SL or live backfill.

## Supplied diagnostic, historical simulation only

Diagnostic: `Golden-Diagnostic-XAUUSD-1797037031.json`, engine v4.52.0, as-of 12 Dec 2026 WIB, market closed. Source LIVE has zero signals; M5/M15/M30/H1 and M1 feed are unavailable, H4/D1 stale. Do not bypass this safety gate.

| Metric | Captured original v4.52.0 | v4.6.1 flex OFF (same restored execution options) | v4.6.1 flex ON |
|---|---:|---:|---:|
| Visible SIM records |35|35|44|
| Closed |8|7|7|
| Wins |5|5|5|
| Losses |3|2|2|
| Win rate |62.5%|71.43%|71.43%|
| Net R |3.6477|4.6477|5.0954|
| Unresolved |22|22|29|

Published source setups (includes hidden reverse triggers): M5 8 -> 8, M15 4 -> 5, M30 6 -> 7, H1 4 -> 3, H4 4 -> 7, D1 14 -> 18, W1 5 -> 6. Candidates increased on all seven frames, but no evidence of increased M5 publication or H1 improvement in this sample. The supplied diagnostic has only 7 closed outcomes under the new policy and substantial unresolved history, so neither a daily 70% target nor a higher LIVE win rate is established. No TP quotas, no parameter fitting to future candles. Additional bundled fixtures: Dec 9 conflict 3 -> 3 records (0 closed); Dec 11 M30 fixture 31 -> 39 records (4 wins, 2 losses unchanged); Dec 9 SNR fixture 11 -> 12 records (2 wins, 1 loss unchanged). These fixtures overlap the supplied period, not independent out-of-sample tests.

## Validation

Node 22.16.0: 23/23 added tests pass; full suite 554 pass, six dependency failures (PineTS, acorn, quickjs-emscripten unavailable locally). Project specifies Node 24.x. No production build or Vercel/live performance has been verified. A deployment CMD installs dependencies and runs test/typecheck/build before pushing; if a step fails, it stops. Full-source replacement uses the uploaded base, not a fresh remote fetch; inspect diff for any intervening GitHub changes before confirming. Never force-push. Virtual signals only, not broker orders.
