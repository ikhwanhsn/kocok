import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, ContributionStatus } from "@prisma/client";

const EXTERNAL = "AeL2QjrUDdCGkG6SoSZnZU4AG9M4zxvruxbvAJ56wg8o";
const MANAGED = "DdMugEaZ75zwFy6tetxbNCBsHx81SFBRoJsvsCxmKyjr";
const GROUP_PDA = "F8eSDVcr233fHdzkENbfoBpoWPXyeMGvNJd7n86DNY7c";

const verifyContributionMock = vi.fn();

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: {
    arisanMember: {
      findFirst: vi.fn(),
      count: vi.fn(),
    },
    arisanGroup: {
      findUnique: vi.fn(),
    },
    arisanRound: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    contribution: {
      findFirst: vi.fn(),
      upsert: vi.fn(),
      count: vi.fn(),
    },
    processedEvent: {
      upsert: vi.fn(),
    },
  },
}));

vi.mock("@/server/db/prisma", () => ({
  prisma: prismaMock,
}));

vi.mock("@/server/solana/verify-tx", () => ({
  verifyContributionTransaction: (...args: unknown[]) =>
    verifyContributionMock(...args),
}));

vi.mock("@/server/solana/connection", () => ({
  getProgramId: () => null,
}));

vi.mock("@/server/audit/log", () => ({
  writeAuditLog: vi.fn(async () => undefined),
}));

vi.mock("@/server/notifications/service", () => ({
  createNotification: vi.fn(async () => undefined),
}));

vi.mock("@/server/score/calculate", () => ({
  upsertUserScore: vi.fn(async () => undefined),
}));

vi.mock("@/server/realtime/broadcast", () => ({
  broadcastGroupUpdated: vi.fn(async () => undefined),
}));

vi.mock("@/server/groups/service", () => ({
  requireActiveMember: vi.fn(async () => ({
    id: "member_1",
    userId: "user_1",
    groupId: "group_1",
    walletAddress: EXTERNAL,
  })),
  getGroupById: vi.fn(async () => ({
    id: "group_1",
    name: "Test Group",
    currentRound: 1,
    onChainGroupAddress: GROUP_PDA,
    tokenMint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    contributionAmount: 10_000_000n,
    rounds: [{ roundNumber: 1, status: "COLLECTING" }],
  })),
}));

describe("confirmContribution uses external walletAddress", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.contribution.findFirst.mockResolvedValue(null);
    prismaMock.processedEvent.upsert.mockResolvedValue({});
    prismaMock.contribution.upsert.mockResolvedValue({
      id: "contrib_1",
      status: ContributionStatus.CONFIRMED,
      transactionSignature: "sig_external",
    });
    prismaMock.arisanRound.findUnique.mockResolvedValue({
      id: "round_1",
      groupId: "group_1",
      roundNumber: 1,
    });
    prismaMock.contribution.count.mockResolvedValue(1);
    prismaMock.arisanMember.count.mockResolvedValue(3);
    prismaMock.arisanRound.update.mockResolvedValue({});
    verifyContributionMock.mockResolvedValue({
      slot: 1,
      event: { member: EXTERNAL, amount: "10000000" },
    });
  });

  it("passes user.walletAddress (external) to the signer check, not pollar managed", async () => {
    const { confirmContribution } = await import(
      "@/server/contributions/service"
    );

    const user = {
      id: "user_1",
      name: "Ada",
      email: null,
      phone: null,
      avatar: "AD",
      location: null,
      authProvider: AuthProvider.WALLET,
      googleSub: null,
      walletAddress: EXTERNAL,
      pollarWalletAddress: MANAGED,
      pollarUserId: "pollar_user_a",
      passwordHash: null,
      profilePublic: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await confirmContribution(user, "group_1", { signature: "sig_external" });

    expect(verifyContributionMock).toHaveBeenCalledWith(
      expect.objectContaining({
        signature: "sig_external",
        memberWallet: EXTERNAL,
        groupPda: GROUP_PDA,
      })
    );
    expect(verifyContributionMock.mock.calls[0][0].memberWallet).not.toBe(
      MANAGED
    );
  });

  it("rejects with clear 400 when walletAddress is null (Pollar managed only)", async () => {
    const { confirmContribution } = await import(
      "@/server/contributions/service"
    );

    const user = {
      id: "user_1",
      name: "Ada",
      email: null,
      phone: null,
      avatar: "AD",
      location: null,
      authProvider: AuthProvider.WALLET,
      googleSub: null,
      walletAddress: null,
      pollarWalletAddress: MANAGED,
      pollarUserId: "pollar_user_a",
      passwordHash: null,
      profilePublic: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await expect(
      confirmContribution(user, "group_1", { signature: "sig_x" })
    ).rejects.toMatchObject({
      status: 400,
      message: "Hubungkan Phantom/Solflare dulu",
    });
    expect(verifyContributionMock).not.toHaveBeenCalled();
  });
});
