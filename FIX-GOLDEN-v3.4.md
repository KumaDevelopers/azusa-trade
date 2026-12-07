# v3.4 - Pine visibility and HTF warmup

The old companion defaults to unverified/expired manual fundamental inputs. It also creates a native label only for the active plan on the last bar, so closed plans can have zero native labels. Its secondary provider could truncate the HTF warmup at the beginning of the chart window. The actual user's live HTF payload is not available here.

- New companion defaults to **SIM / Uji teknikal saja**, explicitly labelled, not a live fundamental signal. Manual mode remains gated by validated input. Live calendar and shared MTF ledger remain in the native Golden engine. No SIM alert is emitted.
- On valid confirmed publication, retain a historical label and three fixed price lines; update their status/endpoint when the limit fills, cancels, expires or resolves. No dummy labels or fake wins. The 12-row table now counts chart/HTF-ready candles, aligned trends/patterns, valid/published plans, expired/cancelled. Zero remains possible if no valid setup exists.
- A capped same-symbol HTF request can include genuine warmup candles before the visible chart start, still respecting the end bound and 180/400 cap. Do not backfill primary chart or use archives for this companion. Explicit HTF duration comparison replaces dynamic timeframe.in_seconds(htf).
- Native Golden chart and SIM tab now also show pending/active simulations; the live ledger and live fundamental gates remain unchanged. Worker log counts plotshape markers and numeric plots separately from native objects.
- Replace the saved old Pine source in Code Editor with the v3.4 TXT after deployment. Browser persistence does not replace user scripts automatically. Remove the old chart instance if separately saved.

Validation: 67 focused Node tests passed, plus 4 mocked adapter tests; static Pine source contract passed and changed JS modules passed node --check. No PineTS dependency is installed in this environment: the real PineTS tests (including the new historical drawing assertions), full TypeScript check, browser, live feed, and production build are not verified. No claim of nonzero live signals or 80% winrate.
