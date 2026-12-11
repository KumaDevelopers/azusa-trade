# AzusaTrade v4.49.0 - XAUUSD one direction per timeframe

Base: v4.48.0. No entry strategy, reverse configuration (M15/M30/H1), M15 risk bounds, WIB session policy or non-Gold protection was changed.

## What changed

- LIVE and SIM are evaluated separately by the existing engine, then their current XAUUSD pending/active records are reconciled in the browser scanner. Applies to opposite directions in the same timeframe, including conflicts within a single book; does not override the previous cross-timeframe policy.
- Direction uses completed, contiguous source timeframe candles, ATR and confirmed local structure/momentum. Mode or setup recency alone cannot determine dominance. If opposing positions are open and the source direction is not confirmed, the chart and actionable list show a direction-wait notice rather than contradictory instructions. Ledger records remain intact.
- If dominance and verified price/fill evidence permit a switch, cancel the still-unfilled opposing limits, or close already-active opposing positions virtually at an observed closed price including modeled fees. Existing TP/SL processing precedes conflict resolution. Do not assume a possible intrabar touch was an unfilled limit or rewrite a completed outcome. If one opposing record cannot be safely resolved, defer the entire switch. No broker orders are executed.
- When M1 coverage since the last observed cursor is contiguous and contains no boundary crossing, the later M1 close can be used rather than an older M5 close. If feeds/checkpoint are not ready, wait. Records retain original entry, SL and TP and include the observed price, timestamp, winning side and policy in conflictExit.
- Recompute metrics and WIB daily report from the updated ledger; persist current SIM changes in the existing Gold checkpoint. Forward SIM conflicts may depend on LIVE state, so those records are not an independent historical backtest. Old terminal outcomes remain unchanged by this new policy. SIM and LIVE exact-setup dedup is still in effect.
- Version 4.48.0 remains readable for LIVE and SIM.

## Validation

12 new synthetic regression cases cover BUY/SELL dominance, cut profit/loss, pending cancel, stale/neutral data, possible fill ambiguity, atomic switching, M1 path, other timeframes/pairs, historical records and legacy version. Latest screenshot cannot be evaluated exactly without updated diagnostic, since it only contains chart labels.
