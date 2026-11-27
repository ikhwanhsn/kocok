# KOCOK Solana Smart Contract

Anchor program on **Solana Devnet**. Funds are held in a program-controlled SPL vault — never a backend hot wallet.

Official references to follow during implementation (do not invent APIs):

- [Switchboard Solana Randomness](https://docs.switchboard.xyz/docs-by-chain/solana-svm/randomness)
- Switchboard SDK examples (`examples/vrf/01_vrf_client` in switchboard-xyz/solana-sdk)
- Anchor / SPL Token current docs for the pinned toolchain versions

---

## 1. Program overview

```text
programs/kocok/
  Cargo.toml
  src/
    lib.rs
    state.rs      # PDAs
    errors.rs
    events.rs
    instructions/
      initialize_group.rs
      join_group.rs
      deposit_contribution.rs
      request_draw.rs
      settle_draw.rs
      payout_winner.rs
      close_round.rs
      cancel_group.rs
      claim_refund.rs
```

**Cluster:** Devnet first.  
**Token:** configured mint (`USDC_MINT` env) — validate exact pubkey; do not trust “USDC” by symbol.

---

## 2. PDA accounts

### 2.1 `ArisanGroup` PDA

Seeds: `[b"group", organizer.key(), group_id_hash]`  
(or `[b"group", organizer, nonce]` — finalize during Anchor scaffold; keep seeds documented in IDL)

Stores:

| Field | Notes |
|-------|--------|
| `organizer` | Pubkey |
| `group_id` | bytes / u64 correlating to off-chain id hash |
| `contribution_amount` | u64 base units |
| `token_mint` | Pubkey |
| `max_members` | u16 |
| `member_count` | u16 |
| `current_round` | u16 |
| `total_rounds` | u16 |
| `status` | enum |
| `round_status` | enum |
| `vault_bump` / bumps | |
| `draw_state` | none / requested / settled |
| `randomness_account` | Option\<Pubkey\> |
| `winner` | Option\<Pubkey\> for current round |
| `eligible_pool` | u64 collected this round |
| `created_at` | i64 |

Avoid unbounded Vec growth on this account.

### 2.2 `Member` PDA

Seeds: `[b"member", group.key(), member_wallet.key()]`

Stores: group, wallet, status, joined_round, contributions_bitmap or last_paid_round, has_won, won_round, bump.

**Contribution history:** prefer per-round `Contribution` PDA  
Seeds: `[b"contribution", group.key(), member_wallet.key(), round.to_le_bytes()]`  
to avoid rewriting large Vecs and to enforce one deposit per round via PDA existence.

### 2.3 Vault authority PDA

Seeds: `[b"vault", group.key()]`  
Signs CPI for SPL transfers out of the vault ATA.

### 2.4 Vault token account

ATA (or PDA token account) owned by vault authority, mint = group `token_mint`.

---

## 3. State machine

```text
GROUP_CREATED → GROUP_OPEN → ROUND_OPEN → COLLECTING_CONTRIBUTIONS
  → CONTRIBUTIONS_COMPLETE → DRAW_REQUESTED → WAITING_FOR_VERIFIABLE_RANDOMNESS
  → DRAW_SETTLED → PAYOUT_COMPLETED → ROUND_COMPLETED
       ├─→ next ROUND_OPEN (if current_round < total_rounds)
       └─→ GROUP_COMPLETED
```

Cancellation branch (restricted):

```text
GROUP_OPEN / ROUND_OPEN (before any deposit) → CANCELLED
After deposits: CANCELLED_REFUNDABLE → members claim_refund individually
```

Every transition validated on-chain. Backend cannot skip checks.

---

## 4. Instructions

### `initialize_group`

- Signer: organizer  
- Create group PDA, vault authority, vault ATA  
- Validate `contribution_amount > 0`, `max_members >= 3`, `total_rounds >= 3`, mint matches allowlist/config  
- Emit `GroupInitialized`

### `join_group`

- Signer: member wallet  
- Group status OPEN/ACTIVE; `member_count < max_members`; member PDA absent  
- Emit `MemberJoined`

### `deposit_contribution`

- Signer: member  
- CPI transfer from member ATA → vault  
- Validate mint, member status ACTIVE, round open / collecting  
- Create contribution PDA (fails if exists → no duplicate)  
- Increment `eligible_pool`; if all active required members paid → `CONTRIBUTIONS_COMPLETE`  
- Emit `ContributionDeposited`

### `request_draw`

- Signer: organizer (or any member — **decision:** organizer or quorum; see §7)  
- Require `CONTRIBUTIONS_COMPLETE`, no pending draw  
- Create/bind Switchboard randomness account per **current** official on-demand flow  
- Store randomness account on group; status → `DRAW_REQUESTED` / waiting  
- Emit `DrawRequested`

### `settle_draw`

**Implemented rule (deterministic rotation + default skip):**

- Winner selection does **not** use VRF in v1. It walks `turn_order` starting at `turn_cursor`.
- **Defaulted members never receive a payout.** If the candidate at the cursor is `Defaulted` (or already `has_won`), skip them and advance to the next Active member who has not won.
- Caller must pass Member PDAs in `remaining_accounts` covering every skipped slot through the chosen winner (inclusive), in turn-order sequence from `turn_cursor`.
- On success: store `winner`, advance `turn_cursor` past the winner, status → `DRAW_SETTLED`.
- On first default of a member who has not won, `total_rounds` is decremented (forfeit their payout slot) so the group can complete without reserving a round for them.
- Alternative considered and **not** chosen: forfeit the turn and split `eligible_pool` pro-rata (would require multi-transfer payout). Skip-and-advance is simpler and keeps a single `payout_winner` path.

Emit `DrawSettled { winner, round }`.

### Defaults / liveness (`slash_and_cover`, `expected_payers`)

- `deposit_contribution` remains Active-only.
- `slash_and_cover` may be called on **Active or Defaulted** members each round after `round_deadline`, while unpaid for that round.
- If `collateral_locked >= contribution_amount`: move cover into `eligible_pool`, increment `paid_count`, mark Defaulted.
- If collateral is insufficient: count as covered with **0**, decrement `expected_payers` (round completes when `paid_count >= expected_payers`).
- `expected_payers` is reset to `member_count` at round start (`start_group` / `close_round`).

### Collateral leftovers

- `withdraw_collateral` (after `Completed`) and `claim_refund` (after cancel) return remaining `collateral_locked` even when `collateral_slashed` is true, so partial slash leftovers are not stranded.

### `cancel_group`

- Allowed **only** while `status == Open` (before `start_group`).
- After start, cancel is rejected — members who have not won must not lose earlier-round contributions via organizer cancel. (Unanimous-vote cancel is out of scope for v1.)

### `payout_winner`

- Winner must match settled winner  
- PDA signs transfer of `eligible_pool` (or fixed `contribution_amount * paid_count`) to winner ATA  
- Prevent double payout via round status / payout flag  
- Emit `PayoutCompleted`

### `close_round`

- Require payout completed (or empty-pool edge documented)  
- Increment `current_round` or mark group completed  
- Reset round-specific draw fields

### `claim_refund`

- Member claims own refundable amount after cancellation (Open-only cancel → `CancelledRefundable`)
- Refunds current-round contribution (if any) **plus remaining locked collateral** (including post-slash leftovers)
- Prevent double refund; amount ≤ recorded contribution + locked collateral

---

## 5. Events (for indexer)

```text
GroupInitialized
MemberJoined
ContributionDeposited
DrawRequested
DrawSettled
PayoutCompleted
RoundClosed
GroupCancelled
RefundClaimed
```

Indexer keys on `transactionSignature` + event type for idempotency.

---

## 6. Switchboard VRF integration boundary

**Do not fake proofs.** Current Switchboard Solana flow (on-demand randomness) conceptually:

1. App requests randomness (creates randomness account / commit)  
2. Oracle resolves via Crossbar / oracle network  
3. App settles by verifying randomness on-chain then consuming value  

Implementation plan:

- Isolate behind `RandomnessProvider` trait in Rust and a TS client wrapper  
- Pin Switchboard crate / JS SDK versions after reading current docs at implementation time  
- If Devnet queue / program IDs cannot be confirmed, keep the interface, mark Phase 4 incomplete, and document the blocker in `IMPLEMENTATION_PLAN.md`

**Frontend today** uses `Math.random()` and labels it Switchboard — that must be removed before claiming draw is complete.

---

## 7. Open financial / product rules (must decide before locking IDL)

| Topic | Options | Recommendation for v1 |
|-------|---------|------------------------|
| UI `drawMethod: fixed` | Fixed rotation vs VRF-only | **On-chain supports VRF only.** UI “fixed” either disabled or off-chain schedule that still pays via same vault rules — do not let organizer pick winner on-chain. |
| Currency | UI shows Rupiah; chain uses USDC | Display IDR-equivalent off-chain; settle in configured Devnet USDC mint. Document exchange is display-only. |
| Missed contribution | Block draw / kick / allow shortfall pool | **Block `request_draw` until all ACTIVE members paid** OR configurable `min_paid_ratio` — default **all must pay**. |
| Already-won eligibility | Exclude past winners until all won | Match UI (`hasWon` / `eligible`): **exclude prior winners** in a cycle. |
| Who can `request_draw` | Organizer only vs any member | Organizer only for v1 (matches Indonesian arisan practice). |
| Late deposit after draw request | Reject | Reject. |
| Payout failure | Retry `payout_winner` | Allowed until success; winner immutable. |
| Cancel after deposits | Refunds only | Organizer cancel → refundable; no organizer sweep. |

These decisions will be encoded in program constants / group config fields where safe.

---

## 8. Security checklist (program)

- [ ] Account owner + PDA seed constraints on every ix  
- [ ] Checked math (`checked_add`, etc.)  
- [ ] Exact mint + token program validation  
- [ ] Vault authority only signs intended transfers  
- [ ] No organizer arbitrary withdrawal  
- [ ] Duplicate deposit / draw / payout / refund rejected  
- [ ] Randomness bound to group+round; settle once  
- [ ] No PII in account data or events  

---

## 9. Testing

Anchor tests (TypeScript or Rust) covering happy path + negatives listed in the master prompt §14. Tests must be executed before claiming pass.
