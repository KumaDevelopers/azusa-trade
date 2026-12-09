# Golden Moment 4.18.0 - Gold intraday planned risk

Based on the full v4.17 source. Only new XAUUSD M5/M15/M30 proposals are affected.
- Max planned loss including spread, commission and stop slippage: M5 80 pips, M15 120, M30 200 (one Gold pip = 0.10 price units). Keep the existing ATR and structural stop constraints. Reject, never clip a stop to the cap. Gap losses may exceed planned risk.
- Closed 12-candle impulse filter: if range >= 3.5 prior ATR, directional travel >= 1.2 prior ATR, close within outer 25% and proposed entry within outer 40% on the same side of the range, reject late entry. Symmetric BUY/SELL; also recheck at publication. Deeper entry alternatives must satisfy the same gates and existing RR/structure validation.
- Risk and entry check apply to normal proposals and adjusted confirmed retest plans. Preserve issued LIVE ledger records (including v4.17) and their outcomes.
- H1/H4/D1/W1, Forex/crypto strategies, candle caps 180/400, UI and macro rules remain unchanged.

## Validation
225 focused native/fundamental tests passed with actual modules (no stubs). Pine tests, typecheck and production build were not run in this environment (dependencies unavailable). Seven supplied diagnostic snapshots replayed with same inputs and costs. XAUUSD 9 Dec 09:58 WIB: recent seven-day plans 19 -> 18, TP 5 -> 5, SL 0 -> 0; three wide-stop proposals in that snapshot no longer occur, and alternative later setups may be published. Earlier 8 Dec snapshot 25 -> 24, 7 TP / 2 SL unchanged. BTC and forex levels and outcomes identical in supplied snapshots. Existing Gold ledger levels and terminal statuses preserved. Latest export is earlier than screenshot; outcomes after the export not verifiable here. In-sample only, no claim of forward 70-80% WR; empty-ledger LIVE replay is zero in all snapshots. New caps may reduce frequency. Use paper-trading and new diagnostics to validate.
