# KOCOK Security

---

## 1. Current risks in the demo frontend

| Risk | Evidence | Severity after go-live if unfixed |
|------|----------|-----------------------------------|
| Auth bypass | `/app` layout auto-sets `currentUser` into localStorage | Critical |
| Fake Google login | `loginWithGoogle` always returns Nadia | Critical |
| Fake payments | `paymentMockService.pay` marks localStorage paid | Critical |
| Fake VRF | `Math.random()` labeled Switchboard | Critical (fairness) |
| Client-trusted identity | UI uses `currentUser.id` for membership | High |
| No CSRF/session model | localStorage “session” | High |
| Secrets in `NEXT_PUBLIC_` | None yet — prevent when adding Solana keys | Critical if introduced |

Phase 2+ must remove auto-login and mock success paths before any Devnet funds flow is exposed in UI as “real”.

---

## 2. Authentication & session

- HTTP-only cookies; `Secure` + `SameSite=Lax` in production  
- `AUTH_SECRET` for signing session tokens (≥ 32 bytes)  
- Server derives `userId` from session — ignore client-supplied user ids  
- Wallet auth: nonce with short TTL; verify ed25519 signature over canonical message  
- Link wallet to account after verified signature; one wallet ↔ one user  

Never:

- Ask for seed phrases  
- Store private keys in PostgreSQL  
- Put secrets in `NEXT_PUBLIC_*`  
- Trust `role` / `organizerId` from request body  

---

## 3. Authorization

| Action | Who |
|--------|-----|
| Create group | Authenticated user with linked wallet |
| Edit group metadata | Organizer |
| Invite | Organizer |
| Join | Authenticated + wallet |
| Deposit | Active member; own wallet |
| Request draw | Organizer (v1) |
| Settle / payout | Permissioned relayer or organizer — outcome still constrained by program |
| Cancel | Organizer under program rules |
| Refund claim | Contribution owner only |

---

## 4. API hardening

- Zod validation on all inputs  
- Rate limit: auth, nonce, prepare/confirm, draw request  
- CORS allowlist `APP_URL`  
- Consistent error codes; no stack traces to clients  
- Pagination caps  
- AuditLog for sensitive actions (append-only at app layer)  

---

## 5. Financial / blockchain security

- Confirm txs via RPC before DB `CONFIRMED`  
- Idempotent confirm by `transactionSignature`  
- Validate program id, accounts, mint, amount, round  
- Integer base units only (`bigint`)  
- Indexer dedupe via `ProcessedEvent`  
- Reconcile job flags DB/chain drift  
- Devnet vs Mainnet clearly labeled in UI  

Program-level: see `SMART_CONTRACT.md` §8.

---

## 6. Privacy

- PII only in PostgreSQL  
- No email/name/phone in Solana accounts or events  
- Public score endpoint gated by `profilePublic`  
- Logs redacted: no tokens, cookies, full wallet signature payloads beyond what’s needed for audit  

---

## 7. Environment & deployment

- Validate env at boot (Zod)  
- Separate Devnet program id / mint  
- Deploy keypairs outside repo; use `ANCHOR_WALLET` locally only  
- Cron endpoints require `CRON_SECRET`  
- Render/Vercel: bind to platform port; ephemeral FS → no local SQLite for prod  

---

## 8. Threat scenarios (test)

1. Member submits confirm with unrelated successful USDC transfer → reject  
2. Replay same deposit signature → no double credit  
3. Organizer calls payout to other wallet → program reject  
4. Draw before all paid → reject  
5. Settle with randomness for wrong round → reject  
6. Unauthenticated join/create → 401  
7. Member invites others → 403  
