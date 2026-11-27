# KOCOK Database Design

PostgreSQL via Prisma. Application data + indexed on-chain state. **Solana remains authoritative for funds and finalized draws.**

---

## 1. Mapping UI types → schema

Existing frontend types (`src/types/*`) use display-friendly shapes (names, avatars nested on members, Rupiah `number` amounts). The database stores normalized entities; API mappers shape responses to match current UI props where possible.

| UI concept | DB entity |
|------------|-----------|
| `User` | `User` |
| `ArisanGroup` | `ArisanGroup` + related |
| `ArisanMember` | `ArisanMember` |
| `Contribution` / `Payment` | `Contribution` (+ optional payment view) |
| `DrawRecord` / `DrawSession` | `ArisanRound` + `DrawRecord` |
| `AppNotification` | `Notification` |
| Skor Arisan | `ScoreRecord` (+ history table) |
| — | `AuditLog`, `WalletNonce`, `SyncCursor`, `Invite` |

**Amount storage:** always integer **minor units** (USDC 6 decimals). API may present formatted display strings; never store JS floats as money.

---

## 2. Prisma models (proposed)

```prisma
enum AuthProvider {
  GOOGLE
  EMAIL // optional later; UI has email form today
  WALLET
}

enum GroupStatus {
  DRAFT
  OPEN
  ACTIVE
  COMPLETED
  CANCELLED
}

enum MemberRole {
  ORGANIZER
  MEMBER
}

enum MemberStatus {
  INVITED
  ACTIVE
  LEFT
  REMOVED
}

enum ContributionStatus {
  PENDING
  SUBMITTED
  CONFIRMED
  FAILED
  REFUNDED
}

enum RoundStatus {
  OPEN
  COLLECTING
  CONTRIBUTIONS_COMPLETE
  DRAW_REQUESTED
  WAITING_RANDOMNESS
  DRAW_SETTLED
  PAYOUT_COMPLETED
  COMPLETED
  FAILED
}

enum DrawStatus {
  REQUESTED
  FULFILLED
  SETTLED
  FAILED
}

enum Frequency {
  MINGGUAN
  DUA_MINGGUAN
  BULANAN
}

enum NotificationType {
  PAYMENT_REMINDER
  CONTRIBUTION_CONFIRM
  DRAW_ANNOUNCEMENT
  GROUP_INVITE
  GROUP_UPDATE
  VOICE
  PAYOUT_COMPLETED
  ROUND_COMPLETED
  DRAW_REQUESTED
}

model User {
  id             String   @id @default(cuid())
  email          String?  @unique
  name           String
  avatar         String?
  phone          String?
  location       String?
  authProvider   AuthProvider
  googleSub      String?  @unique
  walletAddress  String?  @unique
  passwordHash   String?  // only if email auth enabled; prefer OAuth
  profilePublic  Boolean  @default(true)
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  organizedGroups ArisanGroup[]  @relation("Organizer")
  memberships     ArisanMember[]
  notifications   Notification[]
  scores          ScoreRecord[]
  scoreHistory    ScoreHistory[]
  auditLogs       AuditLog[]     @relation("AuditActor")
  invitesSent     Invite[]       @relation("InviteSender")

  @@index([walletAddress])
}

model ArisanGroup {
  id                   String      @id @default(cuid())
  name                 String
  description          String
  image                String?
  category             String?
  location             String?
  organizerId          String
  organizer            User        @relation("Organizer", fields: [organizerId], references: [id])
  contributionAmount   BigInt      // USDC base units
  tokenMint            String
  currency             String      @default("USDC")
  frequency            Frequency
  totalMembers         Int         // max capacity (UI: maxMembers)
  currentRound         Int         @default(0)
  totalRounds          Int
  startDate            DateTime
  nextDrawDate         DateTime?
  status               GroupStatus @default(DRAFT)
  isPublic             Boolean     @default(true)
  rules                String[]    @default([])
  onChainGroupAddress  String?     @unique
  onChainVaultAddress  String?
  createTxSignature    String?
  createdAt            DateTime    @default(now())
  updatedAt            DateTime    @updatedAt

  members       ArisanMember[]
  contributions Contribution[]
  rounds        ArisanRound[]
  draws         DrawRecord[]
  notifications Notification[]
  scores        ScoreRecord[]
  invites       Invite[]
  auditLogs     AuditLog[]

  @@index([organizerId])
  @@index([status, isPublic])
}

model ArisanMember {
  id            String       @id @default(cuid())
  groupId       String
  group         ArisanGroup  @relation(fields: [groupId], references: [id])
  userId        String
  user          User         @relation(fields: [userId], references: [id])
  walletAddress String
  role          MemberRole   @default(MEMBER)
  status        MemberStatus @default(ACTIVE)
  onChainMemberPda String?
  hasWon        Boolean      @default(false)
  wonRound      Int?
  joinedAt      DateTime     @default(now())
  updatedAt     DateTime     @updatedAt

  contributions Contribution[]
  wonRounds     ArisanRound[]  @relation("RoundWinner")

  @@unique([groupId, userId])
  @@unique([groupId, walletAddress])
  @@index([userId])
}

model Contribution {
  id                   String             @id @default(cuid())
  groupId              String
  group                ArisanGroup        @relation(fields: [groupId], references: [id])
  memberId             String
  member               ArisanMember       @relation(fields: [memberId], references: [id])
  roundNumber          Int
  amount               BigInt
  transactionSignature String?            @unique
  status               ContributionStatus @default(PENDING)
  paidAt               DateTime?
  createdAt            DateTime           @default(now())
  updatedAt            DateTime           @updatedAt

  @@unique([memberId, roundNumber])
  @@index([groupId, roundNumber, status])
}

model ArisanRound {
  id                        String      @id @default(cuid())
  groupId                   String
  group                     ArisanGroup @relation(fields: [groupId], references: [id])
  roundNumber               Int
  status                    RoundStatus @default(OPEN)
  drawRequestId             String?
  winnerId                  String?
  winner                    ArisanMember? @relation("RoundWinner", fields: [winnerId], references: [id])
  winnerWalletAddress       String?
  totalCollected            BigInt      @default(0)
  payoutTransactionSignature String?    @unique
  drawStartedAt             DateTime?
  completedAt               DateTime?
  createdAt                 DateTime    @default(now())
  updatedAt                 DateTime    @updatedAt

  draws DrawRecord[]

  @@unique([groupId, roundNumber])
}

model DrawRecord {
  id                   String      @id @default(cuid())
  groupId              String
  group                ArisanGroup @relation(fields: [groupId], references: [id])
  roundId              String
  round                ArisanRound @relation(fields: [roundId], references: [id])
  randomnessProvider   String      @default("switchboard")
  randomnessRequestId  String?
  randomnessAccount    String?
  randomnessProof      String?
  winnerWalletAddress  String?
  transactionSignature String?     @unique
  status               DrawStatus  @default(REQUESTED)
  createdAt            DateTime    @default(now())
  updatedAt            DateTime    @updatedAt

  @@index([groupId, createdAt])
  @@index([randomnessRequestId])
}

model Notification {
  id        String           @id @default(cuid())
  userId    String
  user      User             @relation(fields: [userId], references: [id])
  groupId   String?
  group     ArisanGroup?     @relation(fields: [groupId], references: [id])
  title     String
  message   String
  type      NotificationType
  isRead    Boolean          @default(false)
  hasVoice  Boolean          @default(false)
  actionUrl String?
  createdAt DateTime         @default(now())

  @@index([userId, isRead, createdAt])
}

model ScoreRecord {
  id                     String      @id @default(cuid())
  userId                 String
  user                   User        @relation(fields: [userId], references: [id])
  groupId                String?
  group                  ArisanGroup? @relation(fields: [groupId], references: [id])
  totalRounds            Int         @default(0)
  completedContributions Int         @default(0)
  missedContributions    Int         @default(0)
  participationRate      Decimal     @db.Decimal(5, 4)
  punctuality            Int         @default(0)
  consistency            Int         @default(0)
  completion             Int         @default(0)
  historyLength          Int         @default(0)
  score                  Int         // 0–100
  updatedAt              DateTime    @updatedAt

  @@unique([userId, groupId])
  @@index([userId])
}

model ScoreHistory {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id])
  score     Int
  breakdown Json
  recordedAt DateTime @default(now())

  @@index([userId, recordedAt])
}

model Invite {
  id        String   @id @default(cuid())
  groupId   String
  group     ArisanGroup @relation(fields: [groupId], references: [id])
  senderId  String
  sender    User     @relation("InviteSender", fields: [senderId], references: [id])
  email     String?
  token     String   @unique
  expiresAt DateTime
  acceptedAt DateTime?
  createdAt DateTime @default(now())

  @@index([groupId])
}

model AuditLog {
  id        String   @id @default(cuid())
  actorId   String?
  actor     User?    @relation("AuditActor", fields: [actorId], references: [id])
  groupId   String?
  group     ArisanGroup? @relation(fields: [groupId], references: [id])
  action    String
  metadata  Json?
  createdAt DateTime @default(now())

  @@index([groupId, createdAt])
  @@index([actorId, createdAt])
}

model WalletNonce {
  id            String   @id @default(cuid())
  walletAddress String
  nonce         String
  expiresAt     DateTime
  createdAt     DateTime @default(now())

  @@index([walletAddress])
}

model SyncCursor {
  id           String   @id @default(cuid())
  source       String   @unique // e.g. "kocok_program_events"
  lastSlot     BigInt   @default(0)
  lastSignature String?
  updatedAt    DateTime @updatedAt
}

model ProcessedEvent {
  id                   String   @id @default(cuid())
  transactionSignature String
  eventType            String
  slot                 BigInt
  payload              Json?
  processedAt          DateTime @default(now())

  @@unique([transactionSignature, eventType])
  @@index([slot])
}
```

---

## 3. Indexes & constraints (summary)

- Unique membership per `(groupId, userId)` and `(groupId, walletAddress)`
- Unique contribution per `(memberId, roundNumber)`
- Unique round per `(groupId, roundNumber)`
- Unique `transactionSignature` on contributions, draws, payouts where present
- Idempotent indexer via `ProcessedEvent (transactionSignature, eventType)`

---

## 4. Skor Arisan calculation (deterministic)

Documented formula (v1) — recalculated from confirmed contributions only:

```text
punctuality   = 100 * (on_time_confirmed / expected_contributions)
consistency   = 100 * (confirmed / expected) over last N rounds
completion    = 100 * (groups_completed_as_member / groups_joined)
historyLength = min(100, 10 * months_active)

score = round(
  0.35 * punctuality +
  0.30 * consistency +
  0.20 * completion +
  0.15 * historyLength
)
```

- Missed = expected round ended with no `CONFIRMED` contribution for that member.
- Not a credit score; UI already carries disclaimer — keep it.
- Public score endpoint only if `profilePublic === true`.

---

## 5. Sync rules

1. On confirmed on-chain deposit → upsert `Contribution` to `CONFIRMED` keyed by signature.
2. On draw settled → update `ArisanRound` + insert `DrawRecord`.
3. On payout → set `payoutTransactionSignature`, round `PAYOUT_COMPLETED`.
4. Periodic reconcile job compares PDA state vs DB; discrepancies write `AuditLog` and never silently overwrite chain with DB.

---

## 6. Privacy

**Never store on-chain:** email, name, phone, location, notification content.

On-chain: wallet pubkeys, amounts, round numbers, status enums, VRF account refs.
