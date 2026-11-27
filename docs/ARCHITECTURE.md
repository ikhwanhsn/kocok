# KOCOK Architecture

**Phase 1 audit — based on the existing repository (not assumptions).**

Last updated: 2026-03-25

---

## 1. Current state (as audited)

### Stack found in repo

| Layer | Reality |
|-------|---------|
| Framework | Next.js **16.4.6** (App Router) |
| UI | React **19.3**, Tailwind CSS **4.3**, Plus Jakarta Sans |
| Forms | React Hook Form + Zod **4.x** |
| State | Zustand (`src/store/auth-store.ts`) |
| Charts | Recharts |
| Toasts | Sonner |
| Design tokens | CSS variables in `src/app/globals.css` (mint/green KOCOK palette) |
| Backend | **None** — no `src/app/api`, no Prisma, no DB |
| Solana / Anchor | **None** — no wallet adapter, no `@solana/web3.js`, no programs |
| Auth | Mock only — `localStorage` key `kocok_auth_user` |
| Blockchain | Mock — `Math.random()` draw labeled “Switchboard VRF” |

### Existing modular seam (preserve and extend)

The frontend already isolates domain logic behind interfaces:

```text
src/services/
  index.ts                 ← exports *MockService as *Service
  auth/{interface,mock}
  arisan/{interface,mock}
  payments/{interface,mock}
  blockchain/{interface,mock}
```

**Integration strategy:** keep page components and visual design; replace mock implementations with HTTP/Solana-backed services that implement the same interfaces (extended as needed). Prefer routing pages through `src/services/index.ts` instead of importing `*.mock` directly (several pages currently import mocks directly — fix during Phase 6).

### What is intentionally not redesigned

- Marketing pages under `src/app/(marketing)/`
- Dashboard chrome (`sidebar`, `mobile-nav`, `topbar`, `page-shell`)
- shadcn-style UI primitives under `src/components/ui/`
- Route paths listed in README
- Indonesian copy and DemoBadge UX (DemoBadge remains until a surface is truly live)

---

## 2. Target architecture

```text
┌─────────────────────────────────────────────────────────────┐
│  Existing KOCOK Frontend (Next.js App Router, client pages) │
│  Typed service clients  +  Solana wallet adapter            │
└────────────────────────────┬────────────────────────────────┘
                             │ HTTPS (REST JSON)
                             ▼
┌─────────────────────────────────────────────────────────────┐
│  Next.js Route Handlers  src/app/api/**                     │
│  Modular monolith: auth · groups · contributions · draws    │
│  Zod validation · session cookies · RBAC · rate limit       │
└───────┬───────────────────────────────┬─────────────────────┘
        │                               │
        ▼                               ▼
┌───────────────────┐         ┌───────────────────────────────┐
│  PostgreSQL       │         │  Solana Blockchain Service    │
│  via Prisma       │◄─sync───│  tx build/confirm · indexer   │
│  (app + index)    │         │  event parse · reconcile      │
└───────────────────┘         └───────────────┬───────────────┘
                                              │ RPC (Devnet)
                                              ▼
                              ┌───────────────────────────────┐
                              │  KOCOK Anchor Program         │
                              │  PDAs · USDC vault · VRF draw │
                              │  payout · refund              │
                              └───────────────────────────────┘
```

### Why Next.js API routes (not a separate Nest/Fastify service)

1. The repo is already a single Next.js app; adding `src/app/api` minimizes deploy surface for a hackathon/product MVP.
2. Zod and TypeScript are already dependencies.
3. Background work (indexer, reminders) can start as Route Handlers invoked by cron (`vercel.ts` crons or a worker script) without microservices.
4. If load or signing isolation later requires a dedicated worker, extract `src/server/*` into a separate process without changing the API contract.

### Authority model

| Concern | Source of truth |
|---------|-----------------|
| Identity, profile, notifications, invites | PostgreSQL |
| Membership UI cache, scores, audit logs | PostgreSQL (derived/indexed) |
| Pooled funds, deposits, draw outcome, payout | **Solana program** |
| Frontend toast / localStorage | Never authoritative |

---

## 3. Frontend route → backend mapping

| Route | Current data source | Target |
|-------|---------------------|--------|
| `/` `/how-it-works` `/security` | Static marketing | Unchanged |
| `/login` `/register` | `authMockService` + localStorage | Auth API + secure session |
| `/app` | Direct `lib/mock-data/*` imports | `GET /api/users/me`, groups, payments summary |
| `/app/arisan` | `arisanMockService.listMyArisan` | `GET /api/groups?mine=1` |
| `/app/arisan/create` | mock create → localStorage | `POST /api/groups` + on-chain `initialize_group` |
| `/app/arisan/[id]` | mock getById | `GET /api/groups/:id` (+ members, rounds) |
| `/app/arisan/[id]/draw` | mock prepare/executeDraw (`Math.random`) | Draw API + on-chain VRF settle |
| `/app/explore` | mock explore | `GET /api/groups?public=1` |
| `/app/payments` | payment mock + localStorage paid ids | Contributions prepare/confirm |
| `/app/score` | hardcoded scoreBreakdown | `GET /api/score` |
| `/app/notifications` | seed + localStorage read set | Notifications API |
| `/app/settings` | localStorage profile/wallet mock | User PATCH + wallet link + wallet adapter |

---

## 4. Server module layout (to add)

```text
src/server/
  db/prisma.ts
  auth/          session, google oauth, wallet nonce/verify
  groups/
  contributions/
  draws/
  notifications/
  score/
  audit/
  solana/        connection, program client, tx verify
  jobs/          indexer, contribution reminders
  http/          errors, responses, rate-limit, middleware helpers

programs/kocok/  Anchor workspace (Rust)
prisma/          schema + migrations
```

Frontend service clients live under `src/services/*` and call `/api/*`. Solana wallet interactions (sign/send) stay in the browser via a `WalletProvider` abstraction; the backend verifies signatures and confirmed txs.

---

## 5. Design system (preserve)

From `globals.css`:

- Primary `#145c43`, mint `#e6f3ec`, background `#f8f8f4`
- Font: Plus Jakarta Sans
- Radius scale via `--radius-*`
- Status colors: success / warning / danger

Do not introduce purple gradients, Inter, or a new dashboard chrome.

---

## 6. External systems

| Service | Role | Required for |
|---------|------|--------------|
| PostgreSQL (Neon or local) | App DB | Phase 2+ |
| Google OAuth credentials | Login | Real Google login |
| Solana Devnet RPC | Chain I/O | Phase 3+ |
| Devnet USDC mint (or configured SPL mint) | Contributions | Phase 3+ |
| Switchboard on-demand randomness | VRF | Phase 4 |
| Wallet (Phantom / Solflare / embedded later) | Signing | Phase 5–6 |

See `IMPLEMENTATION_PLAN.md` for phased delivery and blockers.
