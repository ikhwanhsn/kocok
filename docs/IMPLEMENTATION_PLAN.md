# KOCOK Implementation Plan

Phase 1 (this document set) is complete when the audit report is accepted and docs exist. Implementation proceeds **sequentially**; do not claim Definition of Done until the Devnet workflow in the master prompt §17 works end-to-end.

## Status (2026-12-02)

| Phase | Status | Notes |
|-------|--------|-------|
| 1 Audit + docs | Done | `docs/*` |
| 2 DB + auth + APIs | Done | Neon Postgres, Prisma migrate, REST under `/api` |
| 3 Anchor core | Done | `programs/kocok` built and deployed to Devnet (`F8eSDVcr233fHdzkENbfoBpoWPXyeMGvNJd7n86DNY7c`) |
| 4 Draw/payout | Done (rotation) | On-chain SlotHashes turn-order shuffle + `settle_draw`; Switchboard VRF provider is roadmap |
| 5 Indexer | Skeleton done | Idempotent `ProcessedEvent` + cron route |
| 6 Frontend wire | Done | Services swap; auto-login removed; wallet via Phantom/Solflare + Pollar |
| 7 Tests/build | Done | CI runs typecheck, lint, Vitest (incl. LiteSVM program tests), and `next build` |

-------|--------|-------|
| 1 Audit + docs | Done | `docs/*` |
| 2 DB + auth + APIs | Done | Neon Postgres, Prisma migrate, REST under `/api` |
| 3 Anchor core | Source done | `programs/kocok` — **build blocked** by local Cargo/edition2024 |
| 4 VRF draw/payout | Partial | On-chain ix + TS provider; Switchboard env not filled → 503, no fake VRF |
| 5 Indexer | Skeleton done | Idempotent `ProcessedEvent` + cron route |
| 6 Frontend wire | Done | Services swap; auto-login removed; wallet via Phantom |
| 7 Tests/build | Partial | `npm test` + `npm run build` pass; full Anchor tests pending toolchain |

---

## 1. Audit summary (repository facts)

### What exists

- Next.js 16 App Router frontend with polished Indonesian UI  
- Domain types under `src/types/`  
- Service **interfaces** + **mocks** under `src/services/`  
- Mock data: Nadia Putri, Arisan Ibu Semarang, Rp250.000, etc.  
- Marketing + full dashboard routes (see README)  
- Zod form schemas for login/register/create arisan  
- Design system: mint/green, Plus Jakarta Sans  

### What does not exist

- API routes, Prisma, PostgreSQL  
- Real auth sessions / Google OAuth wiring  
- Solana dependencies, wallet adapter, Anchor program  
- Real Switchboard integration  
- Tests beyond whatever default Next lint provides  
- `.env.example` for backend/chain  

### Mock surfaces to replace

| Surface | Mechanism | Replace with |
|---------|-----------|--------------|
| Auth | localStorage `kocok_auth_user` | Session + OAuth/wallet |
| Auto-login | `app/layout.tsx` injects `currentUser` | Redirect to `/login` if unauthenticated |
| Groups CRUD | mock + `kocok_created_arisan` | Groups API + chain init |
| Join | always success string | Join API + `join_group` tx |
| Payments | `kocok_paid_payments` | prepare/confirm + vault deposit |
| Draw | `Math.random` + demo tx sig | VRF request/settle |
| Wallet | localStorage flag + fake address | Wallet adapter + link API |
| Score | hardcoded 92 | Score engine from contributions |
| Notifications | seed + read set in localStorage | Notifications table |
| Settings | local profile overrides | `PATCH /api/users/me` |

### Pages importing mocks/data directly (Phase 6 cleanup)

- `src/app/app/page.tsx` → mock-data  
- `src/app/app/arisan/[id]/draw/page.tsx` → mock-data + blockchain.mock  
- `src/app/app/score/page.tsx` → mock-data  
- `src/app/app/notifications/page.tsx` → mock-data  
- `src/app/app/settings/page.tsx` → blockchain.mock + localStorage  
- Login/register/create/explore/arisan list/detail/payments → `*.mock`  
- `auth-store.ts` → auth.mock  
- Sidebar/topbar → `currentUser` fallback  

---

## 2. Recommended backend architecture

**Modular monolith inside the Next.js app:**

- `src/app/api/**` — HTTP  
- `src/server/**` — domain logic  
- `prisma/` — schema/migrations  
- `programs/kocok` — Anchor  
- Optional `scripts/indexer.ts` or cron route for sync  

Rationale: matches existing repo, single deploy, typed shared models; extract worker later if needed.

---

## 3. Proposed database & program

See:

- `DATABASE.md` — Prisma schema, score formula, sync  
- `SMART_CONTRACT.md` — PDAs, instructions, VRF boundary, open rules  
- `API.md` — endpoint contracts  
- `SECURITY.md` — threats & controls  
- `ARCHITECTURE.md` — system diagram & route mapping  

---

## 4. External services & credentials

| Variable / service | Purpose | Blocker if missing |
|--------------------|---------|-------------------|
| `DATABASE_URL` | Postgres | Phase 2 blocked |
| `AUTH_SECRET` | Session signing | Phase 2 blocked |
| `GOOGLE_CLIENT_ID/SECRET` | Google login | Google path disabled; wallet/email may proceed |
| `SOLANA_RPC_URL` | Devnet RPC | Phase 3+ blocked |
| `KOCOK_PROGRAM_ID` | Program | After deploy |
| `USDC_MINT` | Contribution mint | Phase 3+ |
| Switchboard queue / randomness config | VRF | Phase 4 may be incomplete |
| `CRON_SECRET` | Job auth | Indexer/reminders |
| `APP_URL` | OAuth redirects / CORS | Auth callbacks |

Wallet: Phantom/Solflare via adapter; embedded wallet abstraction stubbed for later.

---

## 5. Phases & dependencies

```text
Phase 1 Audit + docs          ✅ (this delivery)
        │
Phase 2 DB + auth + group APIs
        │
Phase 3 Anchor: init/join/deposit + tests
        │
Phase 4 VRF draw + payout + refund
        │
Phase 5 Solana service + indexer + reconcile
        │
Phase 6 Wire frontend services; remove fake success
        │
Phase 7 Full test + Devnet E2E + deploy docs
```

### Phase 2 — Database & backend foundation

- Add Prisma, `.env.example`, migrate schema from `DATABASE.md`  
- Session auth; Google OAuth (credentials-gated); wallet nonce/verify  
- User + group + member APIs with Zod + RBAC  
- Remove auto-login in `app/layout.tsx` when feature flag `NEXT_PUBLIC_DEMO_MODE=false`  
- Unit/integration tests for authz and group create/join  

**Depends on:** Postgres  

### Phase 3 — Solana program (core)

- Anchor workspace; PDAs; initialize / join / deposit / events  
- Devnet deploy script; mint validation  
- Anchor tests for happy + negative deposit paths  

**Depends on:** Rust toolchain, Solana/Anchor versions pinned from current docs  

### Phase 4 — Draw & payout

- Integrate Switchboard per official docs behind provider interface  
- `request_draw`, `settle_draw`, `payout_winner`, `close_round`, `cancel_group`, `claim_refund`  
- Full state-machine tests  

**Depends on:** Phase 3; Switchboard Devnet availability  
**If blocked:** document exact missing IDs/APIs; do not fake VRF  

### Phase 5 — Blockchain backend integration

- TS program client; prepare txs; confirm helper  
- Event indexer + `ProcessedEvent` idempotency  
- Reconciliation job  

**Depends on:** Phase 3 (Phase 4 for draw events)  

### Phase 6 — Frontend integration

- HTTP service implementations; wallet provider  
- Replace mock imports; loading/empty/error/pending tx states  
- Keep visual design; show Devnet badge  
- DemoBadge only on surfaces still simulated  

**Depends on:** Phase 2 + 5 (and 4 for draw page)  

### Phase 7 — Final audit

- Run backend + Anchor tests (actually execute)  
- `next build`  
- Document Devnet walkthrough  
- Fix critical issues  

---

## 6. Security risks & unresolved financial rules

### Security (must fix before real funds UX)

1. Auto-demo session in `src/app/app/layout.tsx`  
2. Mock auth/payment/draw success  
3. Direct trust of client identity in UI logic  
4. Future: program upgrade authority & vault key management  

### Financial / product decisions (defaults for v1)

Documented in `SMART_CONTRACT.md` §7. Summary:

| Decision | v1 default |
|----------|------------|
| Winner selection | On-chain VRF only (no organizer pick) |
| UI “fixed” draw method | Disable or non-custodial schedule only — not on-chain winner override |
| Currency | USDC on-chain; IDR display off-chain |
| Incomplete contributions | Draw blocked until all ACTIVE members paid |
| Past winners | Excluded until cycle completes |
| `request_draw` | Organizer only |
| Cancel with funds | Per-member `claim_refund` only |
| Late deposit after draw | Rejected |

**Needs explicit product confirmation before mainnet:** missed-payment grace periods, partial-pool draws, invite-only vs public join economic rules.

---

## 7. Immediate next actions (start of Phase 2)

1. Confirm financial defaults above (or amend docs)  
2. Provision Postgres (`DATABASE_URL`)  
3. Add Prisma schema + migration  
4. Scaffold `src/server` + `src/app/api/health`  
5. Implement session auth skeleton + `.env.example`  
6. Feature-flag demo mode so development can still use mocks until APIs ready  

---

## 8. Definition of Done (reminder)

Not done until Devnet flow works: register/login → wallet → create group on-chain → join → deposit USDC → sync UI → request draw → VRF settle → payout → history + Skor Arisan update. External blockers must be documented, not simulated as success.
