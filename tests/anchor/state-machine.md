# Anchor test plan (LiteSVM)

Run: `npx vitest run tests/anchor/kocok.test.ts`  
Requires: `cargo-build-sbf --tools-version v1.57` (or newer) producing `target/deploy/kocok.so`.

Covered in `kocok.test.ts`:

1. Happy path — 4 members, 4 rounds, each wins once; vault holds only collateral after payouts, then 0 after `withdraw_collateral`
2. Duplicate contribution deposit rejected
3. Non-member `settle_draw` cannot change winner (deterministic `turn_order` + `turn_cursor`)
4. Cancel while Open + refund; cancel after start rejected
5. Default + `slash_and_cover` after deadline
6. Defaulter in round 1 — group still completes; defaulted never paid out; leftover collateral withdrawable

Program flow:

```text
Open → (join + collateral) → start_group → Active/Collecting
  → deposits / slash_and_cover → ContributionsComplete (paid_count >= expected_payers)
  → settle_draw (turn_cursor, skip Defaulted) → DrawSettled
  → payout_winner → PayoutCompleted → close_round → next round | Completed
Completed → withdraw_collateral (remaining collateral_locked, even if slashed)

Cancel: only while Open (before start_group)
  → CancelledRefundable → claim_refund (contribution + remaining collateral)
```
