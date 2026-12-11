# Golden v3.6.1 - regression fix

- Restore adapter line order Entry / SL / TP, preserving price levels, colors and risk/profit rectangles.
- Pending limit is explicitly PENDING (orange), not ACTIVE (orange only after fill). SIM stays explicit. TP green, SL red, expired gray.
- Update visual regression expectations to the v3.6 format, with new tests for both BUY and SELL and all four trading statuses.
- Preserve the v3.6 stricter HTF policy (both configured parents must confirm, when two exist). Test rejects a failed primary or secondary fetch even with cached candles; restoring both confirms a fixture. No safety guard removed. Thresholds and 180/400 caps unchanged.
- No changes to the strategy, fundamental provider, dependencies or ledger schema in this patch.

Verification in Node 22.16.0: 64 targeted tests passed. Full test attempt: 103 passed, 6 failed because dependencies acorn, quickjs-emscripten and pinets are not installed in this environment. Full build/browser not verified here; rerun with installed dependencies and Node 24 on the destination machine.

Recomputed original bundled snapshot audit with v3.6 rules: 8 plans, 5 closed, 0 TP / 5 SL, -5.00R, 0% winrate in the small technical-only crypto sample. This is worse than the preceding 4/13 wins sample, is not an independent validation, and does not establish XAUUSD or live performance. Do not interpret this patch as an improvement in trading accuracy. See docs/GOLDEN-SNAPSHOT-AUDIT.md and JSON.
