-- CreateEnum
CREATE TYPE "AuthProvider" AS ENUM ('GOOGLE', 'EMAIL', 'WALLET');

-- CreateEnum
CREATE TYPE "GroupStatus" AS ENUM ('DRAFT', 'OPEN', 'ACTIVE', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "MemberRole" AS ENUM ('ORGANIZER', 'MEMBER');

-- CreateEnum
CREATE TYPE "MemberStatus" AS ENUM ('INVITED', 'ACTIVE', 'LEFT', 'REMOVED');

-- CreateEnum
CREATE TYPE "ContributionStatus" AS ENUM ('PENDING', 'SUBMITTED', 'CONFIRMED', 'FAILED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "RoundStatus" AS ENUM ('OPEN', 'COLLECTING', 'CONTRIBUTIONS_COMPLETE', 'DRAW_REQUESTED', 'WAITING_RANDOMNESS', 'DRAW_SETTLED', 'PAYOUT_COMPLETED', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "DrawStatus" AS ENUM ('REQUESTED', 'FULFILLED', 'SETTLED', 'FAILED');

-- CreateEnum
CREATE TYPE "Frequency" AS ENUM ('MINGGUAN', 'DUA_MINGGUAN', 'BULANAN');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('PAYMENT_REMINDER', 'CONTRIBUTION_CONFIRM', 'DRAW_ANNOUNCEMENT', 'GROUP_INVITE', 'GROUP_UPDATE', 'VOICE', 'PAYOUT_COMPLETED', 'ROUND_COMPLETED', 'DRAW_REQUESTED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT,
    "name" TEXT NOT NULL,
    "avatar" TEXT,
    "phone" TEXT,
    "location" TEXT,
    "authProvider" "AuthProvider" NOT NULL,
    "googleSub" TEXT,
    "walletAddress" TEXT,
    "passwordHash" TEXT,
    "profilePublic" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ArisanGroup" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "image" TEXT,
    "category" TEXT,
    "location" TEXT,
    "organizerId" TEXT NOT NULL,
    "contributionAmount" BIGINT NOT NULL,
    "tokenMint" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USDC',
    "frequency" "Frequency" NOT NULL,
    "totalMembers" INTEGER NOT NULL,
    "currentRound" INTEGER NOT NULL DEFAULT 0,
    "totalRounds" INTEGER NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "nextDrawDate" TIMESTAMP(3),
    "status" "GroupStatus" NOT NULL DEFAULT 'DRAFT',
    "isPublic" BOOLEAN NOT NULL DEFAULT true,
    "rules" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "onChainGroupAddress" TEXT,
    "onChainVaultAddress" TEXT,
    "createTxSignature" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ArisanGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ArisanMember" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "walletAddress" TEXT NOT NULL,
    "role" "MemberRole" NOT NULL DEFAULT 'MEMBER',
    "status" "MemberStatus" NOT NULL DEFAULT 'ACTIVE',
    "onChainMemberPda" TEXT,
    "hasWon" BOOLEAN NOT NULL DEFAULT false,
    "wonRound" INTEGER,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ArisanMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Contribution" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "roundNumber" INTEGER NOT NULL,
    "amount" BIGINT NOT NULL,
    "transactionSignature" TEXT,
    "status" "ContributionStatus" NOT NULL DEFAULT 'PENDING',
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Contribution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ArisanRound" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "roundNumber" INTEGER NOT NULL,
    "status" "RoundStatus" NOT NULL DEFAULT 'OPEN',
    "drawRequestId" TEXT,
    "winnerId" TEXT,
    "winnerWalletAddress" TEXT,
    "totalCollected" BIGINT NOT NULL DEFAULT 0,
    "payoutTransactionSignature" TEXT,
    "drawStartedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ArisanRound_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DrawRecord" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "roundId" TEXT NOT NULL,
    "randomnessProvider" TEXT NOT NULL DEFAULT 'switchboard',
    "randomnessRequestId" TEXT,
    "randomnessAccount" TEXT,
    "randomnessProof" TEXT,
    "winnerWalletAddress" TEXT,
    "transactionSignature" TEXT,
    "status" "DrawStatus" NOT NULL DEFAULT 'REQUESTED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DrawRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "groupId" TEXT,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "hasVoice" BOOLEAN NOT NULL DEFAULT false,
    "actionUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScoreRecord" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "groupId" TEXT,
    "totalRounds" INTEGER NOT NULL DEFAULT 0,
    "completedContributions" INTEGER NOT NULL DEFAULT 0,
    "missedContributions" INTEGER NOT NULL DEFAULT 0,
    "participationRate" DECIMAL(5,4) NOT NULL,
    "punctuality" INTEGER NOT NULL DEFAULT 0,
    "consistency" INTEGER NOT NULL DEFAULT 0,
    "completion" INTEGER NOT NULL DEFAULT 0,
    "historyLength" INTEGER NOT NULL DEFAULT 0,
    "score" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ScoreRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScoreHistory" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "breakdown" JSONB NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ScoreHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invite" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "email" TEXT,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Invite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "groupId" TEXT,
    "action" TEXT NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WalletNonce" (
    "id" TEXT NOT NULL,
    "walletAddress" TEXT NOT NULL,
    "nonce" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WalletNonce_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SyncCursor" (
    "id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "lastSlot" BIGINT NOT NULL DEFAULT 0,
    "lastSignature" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SyncCursor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProcessedEvent" (
    "id" TEXT NOT NULL,
    "transactionSignature" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "slot" BIGINT NOT NULL,
    "payload" JSONB,
    "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProcessedEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_googleSub_key" ON "User"("googleSub");

-- CreateIndex
CREATE UNIQUE INDEX "User_walletAddress_key" ON "User"("walletAddress");

-- CreateIndex
CREATE INDEX "User_walletAddress_idx" ON "User"("walletAddress");

-- CreateIndex
CREATE UNIQUE INDEX "ArisanGroup_onChainGroupAddress_key" ON "ArisanGroup"("onChainGroupAddress");

-- CreateIndex
CREATE INDEX "ArisanGroup_organizerId_idx" ON "ArisanGroup"("organizerId");

-- CreateIndex
CREATE INDEX "ArisanGroup_status_isPublic_idx" ON "ArisanGroup"("status", "isPublic");

-- CreateIndex
CREATE INDEX "ArisanMember_userId_idx" ON "ArisanMember"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ArisanMember_groupId_userId_key" ON "ArisanMember"("groupId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "ArisanMember_groupId_walletAddress_key" ON "ArisanMember"("groupId", "walletAddress");

-- CreateIndex
CREATE UNIQUE INDEX "Contribution_transactionSignature_key" ON "Contribution"("transactionSignature");

-- CreateIndex
CREATE INDEX "Contribution_groupId_roundNumber_status_idx" ON "Contribution"("groupId", "roundNumber", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Contribution_memberId_roundNumber_key" ON "Contribution"("memberId", "roundNumber");

-- CreateIndex
CREATE UNIQUE INDEX "ArisanRound_payoutTransactionSignature_key" ON "ArisanRound"("payoutTransactionSignature");

-- CreateIndex
CREATE UNIQUE INDEX "ArisanRound_groupId_roundNumber_key" ON "ArisanRound"("groupId", "roundNumber");

-- CreateIndex
CREATE UNIQUE INDEX "DrawRecord_transactionSignature_key" ON "DrawRecord"("transactionSignature");

-- CreateIndex
CREATE INDEX "DrawRecord_groupId_createdAt_idx" ON "DrawRecord"("groupId", "createdAt");

-- CreateIndex
CREATE INDEX "DrawRecord_randomnessRequestId_idx" ON "DrawRecord"("randomnessRequestId");

-- CreateIndex
CREATE INDEX "Notification_userId_isRead_createdAt_idx" ON "Notification"("userId", "isRead", "createdAt");

-- CreateIndex
CREATE INDEX "ScoreRecord_userId_idx" ON "ScoreRecord"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ScoreRecord_userId_groupId_key" ON "ScoreRecord"("userId", "groupId");

-- CreateIndex
CREATE INDEX "ScoreHistory_userId_recordedAt_idx" ON "ScoreHistory"("userId", "recordedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Invite_token_key" ON "Invite"("token");

-- CreateIndex
CREATE INDEX "Invite_groupId_idx" ON "Invite"("groupId");

-- CreateIndex
CREATE INDEX "AuditLog_groupId_createdAt_idx" ON "AuditLog"("groupId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_actorId_createdAt_idx" ON "AuditLog"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "WalletNonce_walletAddress_idx" ON "WalletNonce"("walletAddress");

-- CreateIndex
CREATE UNIQUE INDEX "SyncCursor_source_key" ON "SyncCursor"("source");

-- CreateIndex
CREATE INDEX "ProcessedEvent_slot_idx" ON "ProcessedEvent"("slot");

-- CreateIndex
CREATE UNIQUE INDEX "ProcessedEvent_transactionSignature_eventType_key" ON "ProcessedEvent"("transactionSignature", "eventType");

-- AddForeignKey
ALTER TABLE "ArisanGroup" ADD CONSTRAINT "ArisanGroup_organizerId_fkey" FOREIGN KEY ("organizerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArisanMember" ADD CONSTRAINT "ArisanMember_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "ArisanGroup"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArisanMember" ADD CONSTRAINT "ArisanMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contribution" ADD CONSTRAINT "Contribution_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "ArisanGroup"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contribution" ADD CONSTRAINT "Contribution_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "ArisanMember"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArisanRound" ADD CONSTRAINT "ArisanRound_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "ArisanGroup"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArisanRound" ADD CONSTRAINT "ArisanRound_winnerId_fkey" FOREIGN KEY ("winnerId") REFERENCES "ArisanMember"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrawRecord" ADD CONSTRAINT "DrawRecord_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "ArisanGroup"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrawRecord" ADD CONSTRAINT "DrawRecord_roundId_fkey" FOREIGN KEY ("roundId") REFERENCES "ArisanRound"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "ArisanGroup"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScoreRecord" ADD CONSTRAINT "ScoreRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScoreRecord" ADD CONSTRAINT "ScoreRecord_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "ArisanGroup"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScoreHistory" ADD CONSTRAINT "ScoreHistory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invite" ADD CONSTRAINT "Invite_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "ArisanGroup"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invite" ADD CONSTRAINT "Invite_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "ArisanGroup"("id") ON DELETE SET NULL ON UPDATE CASCADE;
