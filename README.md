# KOCOK

[![CI](https://github.com/ikhwanhsn/kocok/actions/workflows/ci.yml/badge.svg)](https://github.com/ikhwanhsn/kocok/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE) [![Solana Devnet](https://img.shields.io/badge/Solana-Devnet-9945FF)](https://explorer.solana.com/address/F8eSDVcr233fHdzkENbfoBpoWPXyeMGvNJd7n86DNY7c?cluster=devnet)

**Arisan, Tanpa Perlu Sekadar Percaya.**

Transparent digital arisan for Indonesian communities — Next.js app, PostgreSQL, and a Solana Anchor program (Devnet). Settlement is **USDC-only** (6-decimal base units).

**Live app:** https://kocok.vercel.app (Solana Devnet, test USDC only)

## Problem

Traditional arisan relies on trust: who holds the cash, who gets paid when, and whether the draw is fair. Disputes are common when organizers manage funds off-books or when winners are chosen opaquely. KOCOK makes contributions, draws, and payouts auditable — so communities can run arisan without “sekadar percaya.”

## How it works

1. **Create or join a group** — organizer sets USDC contribution amount, schedule, and member cap.
2. **Link a Solana wallet** — deposits go to a program-controlled SPL vault (not a backend hot wallet).
3. **Contribute USDC** — members deposit on-chain; the API confirms via RPC-verified signatures.
4. **Draw on-chain** — when `start_group` runs, the program shuffles the turn order on-chain (Fisher–Yates seeded from the `SlotHashes` sysvar). Each round, `settle_draw` picks the next eligible member in that order and skips defaulters — nobody, including the organizer, can choose the winner.
5. **Payout + Skor Arisan** — winner receives the pool; punctuality/consistency scores update from confirmed records.

## Deployed program (Devnet)

| | |
|---|---|
| Program ID | `F8eSDVcr233fHdzkENbfoBpoWPXyeMGvNJd7n86DNY7c` |
| Explorer | [Solana Explorer (Devnet)](https://explorer.solana.com/address/F8eSDVcr233fHdzkENbfoBpoWPXyeMGvNJd7n86DNY7c?cluster=devnet) |

Deployed on Devnet. `KOCOK_PROGRAM_ID` / `NEXT_PUBLIC_KOCOK_PROGRAM_ID` match this address.

## Demo video

[Demo walkthrough](https://youtu.be/REPLACE_WITH_DEMO) — replace with the Dev3pack submission link when published.

## Stack

- Next.js 16 (App Router) + TypeScript
- PostgreSQL + Prisma
- Solana + Anchor (`programs/kocok`)
- On-chain turn-order shuffle (SlotHashes); Switchboard VRF provider interface ready (roadmap)
- Zod, Zustand, Tailwind 4

## Docs

- [Architecture](docs/ARCHITECTURE.md)
- [Database](docs/DATABASE.md)
- [Smart contract](docs/SMART_CONTRACT.md)
- [API](docs/API.md)
- [Security](docs/SECURITY.md)
- [Implementation plan](docs/IMPLEMENTATION_PLAN.md)

## Setup

```bash
git clone https://github.com/ikhwanhsn/kocok.git && cd kocok
cp .env.example .env
# Fill DATABASE_URL, AUTH_SECRET, CRON_SECRET
npm install
npx prisma migrate dev
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Auth

- **Pollar (default on `/login`)**: `NEXT_PUBLIC_POLLAR_PUBLISHABLE_KEY` + server `POLLAR_SECRET_KEY` — Google login/identity + managed Solana wallet for sponsored USDC transfers (`sendPayment`); program instructions are signed by an external Solana wallet (Phantom/Solflare via SIWS or direct). Links via nonce + attestation / `signMessage` ([docs](https://docs.pollar.xyz/docs/getting-started/quickstart))
- Email/password: `/register` then `/login`
- Google (direct OAuth): set `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` (OAuth uses `state` + PKCE; email linking requires `email_verified`)
- Wallet: Settings → connect Phantom/Solflare for on-chain program txs; Top up USDC from managed Pollar wallet

### Sponsors

| Sponsor | Keys (see `.env.example`) | Role |
|---------|---------------------------|------|
| Pollar | `NEXT_PUBLIC_POLLAR_PUBLISHABLE_KEY`, `POLLAR_SECRET_KEY` | Google login/identity + sponsored USDC transfers (top-up); program instructions signed by an external Solana wallet |
| ElevenLabs | `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` | Winner TTS after payout; optional `POST /api/jobs/reminders?voice=1` |
| Supabase | `NEXT_PUBLIC_SUPABASE_*`, `SUPABASE_SERVICE_ROLE_KEY` | Storage (`voice-clips`) + Realtime Broadcast |
| Firecrawl | `FIRECRAWL_API_KEY` | Optional `POST /api/cek-bandar` |

Postgres is on Neon (`DATABASE_URL` / `DIRECT_URL`), not Supabase. If `DATABASE_URL` is ever moved to Supabase, enable RLS on all public tables with no anon policies.

Never put server secrets under `NEXT_PUBLIC_`.

### Solana Devnet

```env
SOLANA_CLUSTER=devnet
SOLANA_RPC_URL=https://api.devnet.solana.com
USDC_MINT=4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU
KOCOK_PROGRAM_ID=F8eSDVcr233fHdzkENbfoBpoWPXyeMGvNJd7n86DNY7c
NEXT_PUBLIC_KOCOK_PROGRAM_ID=F8eSDVcr233fHdzkENbfoBpoWPXyeMGvNJd7n86DNY7c
```

Build/deploy Anchor (Agave/Solana CLI + platform-tools ≥ v1.54 for `edition2024`):

```bash
solana config set -ud
# Fund payer (~3 SOL for this program) via https://faucet.solana.com (RPC airdrop is closed)
anchor keys sync
anchor build
# IDL copy for the app
cp target/idl/kocok.json src/lib/solana/idl/
cp target/types/kocok.ts src/lib/solana/idl/
anchor deploy --provider.cluster devnet
```

### Draw randomness

Default provider is `rotation`: the winner is determined on-chain by `settle_draw` from the turn order shuffled at `start_group` (SlotHashes entropy — pseudo-random, not VRF). No `Math.random` winners anywhere.

Switchboard VRF is on the roadmap: set `SWITCHBOARD_PROGRAM_ID` and `SWITCHBOARD_QUEUE` from [Switchboard Solana randomness docs](https://docs.switchboard.xyz/docs-by-chain/solana-svm/randomness) to switch the API to the Switchboard provider.

### Demo mode

`NEXT_PUBLIC_DEMO_MODE=true` forces frontend mocks. Keep `false` for real API.

### Money (USDC)

- API accepts `contributionAmountUsdc` as a decimal string (e.g. `"25"` / `"25.5"`).
- Parsed with exact 6-decimal integer math (`src/lib/formatters/usdc.ts`) — no floats.
- Responses return base-unit **strings** plus a `display` field (and optional approximate IDR hint).

## Scripts

```bash
npm run dev
npm run build
npm run test
npm run lint
npm run db:migrate
npm run anchor:build   # needs Solana toolchain
```

## Definition of Done (Devnet)

1. Register/login  
2. Link Solana wallet  
3. Create group (+ on-chain `initialize_group` after deploy)  
4. Join + deposit USDC via program  
5. Confirm contribution (RPC-verified)  
6. Start group (on-chain turn-order shuffle) → `settle_draw` → payout  
7. Skor Arisan updates from confirmed records  

## Built during Dev3pack (27–29 Nov 2026) vs pre-existing

Everything currently in this repo was written **before** the 27 Nov kickoff (as of 25 Nov 2026) and is pre-existing. The left column is a placeholder for work planned during the hackathon weekend.

| Planned during Dev3pack (27–29 Nov) | Pre-existing (before 27 Nov kickoff) |
|-------------------------------------|--------------------------------------|
| End-to-end UI wiring against live APIs + Devnet | Devnet program `F8eSDVcr233fHdzkENbfoBpoWPXyeMGvNJd7n86DNY7c` deployed |
| Demo seeding (groups, members, contributions) | Marketing pages & dashboard UI (create / join / payments / draw / score / notifications) |
| Demo video for submission | Design system (mint/green, Plus Jakarta Sans), mocks, Zod schemas, Zustand auth store |
| | PostgreSQL/Prisma schema + migrations |
| | Auth sessions (email, Google OAuth + PKCE/`state`, wallet nonce/verify) |
| | Groups / contributions / draws / payments / score / notifications APIs |
| | Solana Anchor program (`programs/kocok`) + indexer/verify stubs |
| | Switchboard VRF provider interface (no fake winners) |
| | USDC-only amount parsing & display |
| | Cron jobs (`/api/jobs/sync`, reminders) + sponsor adapters (Pollar, ElevenLabs, Firecrawl, Supabase Realtime) |
| | Security hardening (IP rate limits, timing-safe cron secret, email_verified linking) |

## License

MIT — see [LICENSE](LICENSE).

## Known blockers

- Public `solana airdrop` on Devnet RPC is closed (HTTP 410) — use [faucet.solana.com](https://faucet.solana.com) for payer SOL.
- Switchboard VRF not wired yet; draws use the on-chain SlotHashes shuffle + rotation (see *Draw randomness*).
