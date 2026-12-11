# Golden Moment v3.1 Free

- Default runtime calendar: biquote public USD API; no paid key. The calendar UI uses the same provider and official BLS/Fed schedule fallback. Paid news fetch removed; existing public RSS feeds retained.
- Existing signal engine, limits (180 Gold/Forex; 400 Crypto), entry/SL/TP, ledger, and previous audit unchanged.
- 60 selected unit tests passed (fundamentals, golden engine, golden display, API). Provider transport tested with synthetic responses matching published documentation, including zero/null, revisions, cache, and failure. No live API verification: DNS resolution failed in this environment. No new full production build or browser test: dependencies not installed. Previous validation and audit documents describe v3, not a new v3.1 market test.
- The `live` label indicates a successful recent structured response, not independent confirmation of upstream freshness/completeness. Biquote forecasts may be missing, and no separate numerical news forecast is provided. Missing consensus, stale/failed feed and high-impact blackout retain the existing protective gates. Winrate 80% remains unverified.
