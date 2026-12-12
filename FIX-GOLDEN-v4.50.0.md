# AzusaTrade v4.50.0 - Faster M5 Gold conflict confirmation

Base v4.49.0. Only direction arbitration for XAUUSD M5 conflicts changed. No entry strategy or SL/TP distance changes, no change to M15/M30/H1 reverse, other markets, WIB policy, or prior records.

- If two contiguous closed M1 candles after the latest closed M5 break the previous five M1 candle highs/lows, follow through in the same direction and meet volatility-scaled thresholds, use that newer confirmation for M5 direction conflicts. Requires 15 contiguous closed M1 candles, fresh observed feed and a recent M5 close. No use of forming candles to confirm direction. Symmetric BUY/SELL.
- If the faster evidence is unavailable, use the existing source-timeframe dominance rule. Do not favor BUY, SELL, LIVE, SIM, or the most recent setup regardless of market structure.
- Existing execution ordering, verified price and fill coverage, all-opponent atomic resolution, and waiting if exit evidence is missing remain. Losing active positions are cut only when still open and a valid observed exit exists. Pending opponents are cancelled only if not filled. Existing terminal results remain unchanged. An SL can still occur before a valid confirmation or between scanner observations.
- Record confirmation timeframe on conflictExit. Retain v4.49.0 LIVE and SIM compatibility.

Validation: 6 new synthetic tests passed; overall npm test 468 passed, 6 failed for missing runtime dependencies (PineTS/other packages). No production build or deployment verified. The available diagnostic ends at 14:35:53 WIB on December 11, 2026, so the reported evening event cannot be replayed. No claim of improved win rate or exact avoidance of the observed SL.
