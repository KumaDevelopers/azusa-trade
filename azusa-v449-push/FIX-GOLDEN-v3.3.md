# v3.3 — Custom indicator activation fix

The v3.2 Terminal filtered out custom Pine scripts marked GOLDEN_MOMENT_V3 while the native Golden engine was enabled. Legacy GoldGuard scripts were also filtered unconditionally. The Run handler nevertheless reported success. This prevented the saved indicator from reaching the manager and the worker.

- The indicator manager, chart and worker now receive the same saved indicator list regardless of the native Golden toggle. Explicitly registered legacy/custom scripts are no longer silently hidden.
- Duplicate registrations of the same Golden/legacy script on the same configured timeframe are consolidated, retaining a visible instance where possible; scripts on other timeframes and unrelated indicators remain intact.
- Run and Add custom indicator reuse the chart instance, unhide indicators, open the manager and restart the runtime even if the script was already active. The initial toast reports activation and pending calculation, not a successful calculation. Manager displays runtime errors.
- Native Golden (free automatic calendar) and manual Pine remain separate. The Pine script still needs its own confirmed higher-timeframe data and valid manual macro input, or explicit technical-test mode; visibility does not guarantee a valid setup. No fake labels, extra candles or changed trade criteria.
- Unchanged: gold/forex 180 candles, crypto 400 candles in Golden, free calendar, existing ledger and simulation labels, signal engine and risk rules.

Validation: 56 focused Node tests, including four activation regression tests. TypeScript syntax transpilation for modified TS/TSX. Full build, browser UI and live data not verified (project dependencies unavailable in this runtime). Run npm ci, npm run typecheck, npm test, npm run build on Node 24 locally.
