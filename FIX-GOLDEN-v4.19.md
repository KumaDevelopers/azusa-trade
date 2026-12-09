# Golden Moment v4.19 - XAUUSD M5 Micro Retest

Based on v4.18.0. This is a candidate strategy revision, not a verified performance guarantee.

## Changes
- Add XAUUSD M5 only micro pivot retest and two-candle correction/reclaim route.
- For neutral M15, a confirmed structural break may remain valid for up to two subsequent closed candles only if the break level holds and no gaps occur. Opposing primary trend, opposing recent structural breaks, missing HTF and strong opposite H1 remain vetoes.
- A confirmed two-candle pullback can use the late-entry exception only on the confirmation close with entry near the tested pivot and at least 0.5 ATR from the close. Existing late-entry protection remains in place for other routes.
- Keep planned Gold M5 risk <= 80 pips including configured costs; M15 120 and M30 200 unchanged. Actual gaps can exceed planned risk.
- Existing signal levels and ledger are unchanged; new method is considered after older routes. Limit and fundamental gates remain.
- Candle caps 180 Gold/forex and 400 crypto unchanged.

## Same-snapshot comparison
XAUUSD diagnostic 9 Dec 2026 10:38:34 WIB:
- v4.18 M5: 5 SIM plans, 1 TP, 0 SL, 2 cancelled, 2 expired; no new LIVE.
- v4.19 M5: 9 SIM plans, 1 TP, 0 SL, 4 cancelled, 3 expired, 1 pending; 1 new pending in decision replay at snapshot time (planned risk 66.8 pips, net RR 1.2859).
- This is an in-sample comparison, not a forward test. New trades have not demonstrated additional realized profit; three new plans were unfilled. SIM historical macro unavailable. Do not treat the snapshot plan as a current trade.
- Other Gold timeframes and EURUSD, USDJPY, BTCUSDT SIM decisions/levels/statuses unchanged in supplied comparison snapshots.
- 230/230 native + fundamental tests passed. Overall 276/282 passed, six missing external dependencies; production build/typecheck not rerun. No dependency changes.

## Apply
Extract patch, copy contents of azusa-trade-main into local project without overwriting .git or .env, run npm run typecheck, npm test, npm run build. Commit only after checking the diff and test results. Do not use git am.
