# Deploy & Devnet runbook

## Prerequisites

- Node 22+ (24 OK)
- PostgreSQL (`DATABASE_URL`) — Neon project `kocok` used in development
- Solana CLI + Anchor 0.31.x for program deploy
- Phantom (or compatible) wallet for Devnet

## App (Vercel / Node)

1. Set env from `.env.example` (never commit secrets).
2. `npx prisma migrate deploy`
3. `npm run build && npm start` (or platform build command `prisma generate && next build`)
4. Cron (optional):
   - `POST /api/jobs/sync` with header `x-cron-secret: $CRON_SECRET`
   - `POST /api/jobs/reminders` same header

## Anchor program

```bash
# Agave/Solana CLI + platform-tools v1.54+ (edition2024)
solana config set -ud
# Fund ~/.config/solana/id.json via https://faucet.solana.com (RPC airdrop closed)
anchor keys sync
anchor build
cp target/idl/kocok.json src/lib/solana/idl/
cp target/types/kocok.ts src/lib/solana/idl/
anchor deploy --provider.cluster devnet
```

Then set `KOCOK_PROGRAM_ID` and `NEXT_PUBLIC_KOCOK_PROGRAM_ID` to the deployed id
(`F8eSDVcr233fHdzkENbfoBpoWPXyeMGvNJd7n86DNY7c` after keys sync on this repo).

`programs/kocok/Cargo.toml` pins `[package.metadata.solana] tools-version = "v1.54"` so
`anchor build` uses a Cargo that can parse `edition2024` crates.

## Switchboard

1. Read https://docs.switchboard.xyz/docs-by-chain/solana-svm/randomness
2. Set `SWITCHBOARD_PROGRAM_ID`, `SWITCHBOARD_QUEUE`, optional `SWITCHBOARD_CROSSBAR_URL`
3. Wire oracle resolve into `settle_draw` CPI path
4. Until then, the draw API uses the `rotation` provider (on-chain `settle_draw` over the SlotHashes-shuffled turn order)

## Smoke check

```bash
npm run dev
node scripts/smoke-api.mjs
curl -s localhost:3000/api/health
```

## Currency note

On-chain amounts are USDC (6 decimals). The create-arisan form takes `contributionAmountUsdc` as a decimal string; parsing is exact integer math in `src/lib/formatters/usdc.ts`.
