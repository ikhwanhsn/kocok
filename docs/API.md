# KOCOK API Contracts

REST JSON over Next.js Route Handlers under `src/app/api/**`.

## Conventions

### Response envelope

```json
{
  "data": {},
  "error": null,
  "meta": { "requestId": "...", "page": 1, "pageSize": 20, "total": 100 }
}
```

Error:

```json
{
  "data": null,
  "error": { "code": "UNAUTHORIZED", "message": "..." },
  "meta": { "requestId": "..." }
}
```

### Auth

- Session cookie (HTTP-only, Secure in prod, SameSite=Lax) after Google OAuth or wallet verify  
- `Authorization: Bearer` optional for mobile later — not required for v1  
- All mutating routes require authenticated session  
- Organizer-only routes verify membership role server-side  

### Validation

Zod schemas shared or mirrored with `src/lib/validations/*`.

### Money

Request/response amounts as **string integers** (base units) plus optional `display` string for UI. Never floats.

---

## Authentication

| Method | Path | Notes |
|--------|------|-------|
| GET | `/api/auth/google` | Start OAuth redirect |
| GET | `/api/auth/google/callback` | OAuth callback; set session |
| POST | `/api/auth/wallet/nonce` | Body: `{ walletAddress }` → `{ nonce, expiresAt }` |
| POST | `/api/auth/wallet/verify` | Body: `{ walletAddress, signature, message }` → session + link wallet |
| POST | `/api/auth/logout` | Clear session |
| GET | `/api/auth/me` | Current user or 401 |

**Email/password:** UI exists (`loginSchema`). v1 options:

1. Defer email/password; keep Google + wallet as real paths; leave email form disabled with clear copy, **or**  
2. Implement email/password with hashed secrets if product requires it.

Do not ship a “login that always succeeds” like the current mock.

Google OAuth requires real `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`. Without them, endpoints return `503` with setup instructions — no fake success.

---

## Users

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/users/me` | Profile |
| PATCH | `/api/users/me` | Update name, phone, location, prefs |
| GET | `/api/users/me/score` | Aggregate Skor Arisan |
| GET | `/api/users/me/transactions` | Paginated payment/contribution history |
| GET | `/api/users/me/contributions` | Contributions for current user |

---

## Groups

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/groups` | Query: `mine`, `public`, `search`, `category`, `location`, pagination |
| POST | `/api/groups` | Create off-chain draft + return tx payload or prepare initialize |
| GET | `/api/groups/:groupId` | Detail shaped for existing `ArisanGroup` UI |
| PATCH | `/api/groups/:groupId` | Organizer metadata (description, rules, isPublic) — not financial params after init |
| POST | `/api/groups/:groupId/initialize` | Prepare/confirm on-chain initialize |
| POST | `/api/groups/:groupId/join` | Join (may return tx to sign) |
| POST | `/api/groups/:groupId/invite` | Create invite token / email stub |
| GET | `/api/groups/:groupId/members` | Members list |
| GET | `/api/groups/:groupId/rounds` | Rounds |
| GET | `/api/groups/:groupId/contributions` | Contributions filter by round |

Create body aligns with `CreateArisanInput` / `createArisanSchema`.

---

## Contributions

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/groups/:groupId/contributions/prepare` | Returns serialized tx or instruction accounts for `deposit_contribution` |
| POST | `/api/groups/:groupId/contributions/confirm` | Body: `{ signature, roundNumber }` — **RPC-verify** then mark confirmed |
| GET | `/api/users/me/contributions` | Current user |

`confirm` must:

1. Fetch transaction from Solana  
2. Verify success, program id, accounts, amount, round  
3. Idempotently upsert by signature  

Never trust client “I paid” alone.

---

## Draw

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/groups/:groupId/draw/request` | Authz + on-chain eligibility check; prepare `request_draw` |
| POST | `/api/groups/:groupId/draw/settle` | Prepare/submit settle when VRF ready |
| GET | `/api/groups/:groupId/draw/status` | Indexed status for current round |
| GET | `/api/groups/:groupId/draw/history` | Past draws |
| GET | `/api/groups/:groupId/rounds/:roundId/winner` | Winner + proof refs |

Backend **orchestrates**; program **selects winner**.

---

## Payments (UI facade)

Existing payments page expects list + summary + pay.

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/payments` | Mapped from contributions due/paid for user |
| GET | `/api/payments/history` | Alias / history view |
| GET | `/api/payments/:transactionSignature` | Lookup by sig |
| POST | `/api/payments/:id/pay` | Maps to prepare contribution for that due item |

---

## Notifications

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/notifications` | List current user |
| PATCH | `/api/notifications/:id/read` | Mark read |
| POST | `/api/notifications/read-all` | Mark all read |

Providers: in-app first; email/push/TTS interfaces stubbed.

---

## Skor Arisan

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/score` | Current user score + breakdown |
| GET | `/api/score/history` | Time series |
| GET | `/api/users/:userId/public-score` | Only if `profilePublic` |

---

## Health / ops

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/health` | App + DB ping |
| POST | `/api/jobs/sync` | Protected cron: indexer tick |
| POST | `/api/jobs/reminders` | Protected cron: contribution reminders |

Cron secret via `CRON_SECRET` header.

---

## Frontend service swap

Replace:

```ts
export { arisanMockService as arisanService } from "./arisan/arisan.mock";
```

with HTTP implementations implementing the same interfaces, extending interfaces only when new fields are required (e.g. `prepareContribution`). Pages that import `*.mock` directly must be updated to use the barrel `src/services/index.ts`.
