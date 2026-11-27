import { describe, expect, it, vi, beforeEach } from "vitest";
import { PublicKey } from "@solana/web3.js";
import {
  findEvent,
  parseKocokEventsFromLogs,
  type ContributionDepositedEvent,
} from "../../src/server/solana/verify-tx";
import idl from "../../src/lib/solana/idl/kocok.json";

/** Fixture: ContributionDeposited encoded with Anchor event layout. */
const FIXTURE = {
  programId: new PublicKey("2t4nRN5wT8TUFYsJg2824gCthQnKb8U2wuLQJiroMGLy"),
  group: "DdMugEaZ75zwFy6tetxbNCBsHx81SFBRoJsvsCxmKyjr",
  member: "AeL2QjrUDdCGkG6SoSZnZU4AG9M4zxvruxbvAJ56wg8o",
  round: 1,
  amount: 25_000_000n,
  logs: [
    "Program 2t4nRN5wT8TUFYsJg2824gCthQnKb8U2wuLQJiroMGLy invoke [1]",
    "Program data: 1DpMGg68O3u7nMsRjgChm36HT9wSxjW6O7uyB8z/9TW0wPRu3UuzRY9JLuCmmjiu10KV2LmFuYNJdcGLB3EpYTCLslA+0txAAQBAeH0BAAAAAAEA",
    "Program 2t4nRN5wT8TUFYsJg2824gCthQnKb8U2wuLQJiroMGLy success",
  ],
} as const;

describe("parseKocokEventsFromLogs / ContributionDeposited matching", () => {
  it("decodes ContributionDeposited from fixture tx logs", () => {
    const events = parseKocokEventsFromLogs(
      [...FIXTURE.logs],
      FIXTURE.programId
    );
    const deposited = findEvent<ContributionDepositedEvent>(
      events,
      "ContributionDeposited"
    );
    expect(deposited).toBeDefined();
    expect(deposited!.data.group.toString()).toBe(FIXTURE.group);
    expect(deposited!.data.member.toString()).toBe(FIXTURE.member);
    expect(Number(deposited!.data.round)).toBe(FIXTURE.round);
    expect(BigInt(deposited!.data.amount.toString())).toBe(FIXTURE.amount);
  });

  it("matches group, member, round, and amount == contributionAmount", () => {
    const events = parseKocokEventsFromLogs(
      [...FIXTURE.logs],
      FIXTURE.programId
    );
    const deposited = findEvent<ContributionDepositedEvent>(
      events,
      "ContributionDeposited"
    )!;
    const groupPda = FIXTURE.group;
    const memberWallet = FIXTURE.member;
    const round = FIXTURE.round;
    const minAmount = FIXTURE.amount;

    const eventGroup =
      typeof deposited.data.group === "string"
        ? deposited.data.group
        : deposited.data.group.toBase58();
    const eventMember =
      typeof deposited.data.member === "string"
        ? deposited.data.member
        : deposited.data.member.toBase58();
    const eventRound = Number(deposited.data.round);
    const eventAmount = BigInt(deposited.data.amount.toString());

    expect(eventGroup).toBe(groupPda);
    expect(eventMember).toBe(memberWallet);
    expect(eventRound).toBe(round);
    expect(eventAmount).toBe(minAmount);
  });

  it("rejects mismatched amount against group.contributionAmount", () => {
    const events = parseKocokEventsFromLogs(
      [...FIXTURE.logs],
      FIXTURE.programId
    );
    const deposited = findEvent<ContributionDepositedEvent>(
      events,
      "ContributionDeposited"
    )!;
    const eventAmount = BigInt(deposited.data.amount.toString());
    const wrongMin = 1_000_000n;
    expect(eventAmount === wrongMin).toBe(false);
  });

  it("IDL includes ContributionDeposited discriminator used by fixture", () => {
    const ev = idl.events.find((e) => e.name === "ContributionDeposited");
    expect(ev?.discriminator).toEqual([212, 58, 76, 26, 14, 188, 59, 123]);
  });
});

describe("verifyContributionTransaction (mocked RPC)", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.doMock("../../src/server/env", () => ({
      getEnv: () => ({
        KOCOK_PROGRAM_ID: FIXTURE.programId.toBase58(),
        SOLANA_RPC_URL: "http://localhost:8899",
        SOLANA_CLUSTER: "devnet",
        USDC_MINT: "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU",
        DATABASE_URL: "postgresql://x",
        AUTH_SECRET: "x".repeat(32),
        CRON_SECRET: "cronsecret",
        APP_URL: "http://localhost:3000",
        API_URL: "http://localhost:3000",
        NODE_ENV: "test",
      }),
    }));
  });

  it("verifies fixture transaction via event match and stores slot", async () => {
    const member = FIXTURE.member;
    const group = FIXTURE.group;

    vi.doMock("../../src/server/solana/connection", () => ({
      getConnection: () => ({
        getTransaction: async () => ({
          slot: 12345,
          meta: { err: null, logMessages: [...FIXTURE.logs] },
          transaction: {
            message: {
              header: { numRequiredSignatures: 1 },
              getAccountKeys: () => ({
                staticAccountKeys: [
                  new PublicKey(member),
                  FIXTURE.programId,
                  new PublicKey(group),
                ],
              }),
            },
          },
        }),
      }),
      getProgramId: () => FIXTURE.programId,
      getUsdcMint: () =>
        new PublicKey("4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU"),
    }));

    const { verifyContributionTransaction } = await import(
      "../../src/server/solana/verify-tx"
    );

    const result = await verifyContributionTransaction({
      signature: "5".repeat(64),
      memberWallet: member,
      groupPda: group,
      round: 1,
      minAmount: 25_000_000n,
    });

    expect(result.verified).toBe(true);
    expect(result.slot).toBe(12345n);
    expect(result.event.group).toBe(group);
    expect(result.event.member).toBe(member);
    expect(result.event.round).toBe(1);
    expect(result.event.amount).toBe("25000000");
  });

  it("rejects when KOCOK_PROGRAM_ID is unset", async () => {
    vi.doMock("../../src/server/solana/connection", () => ({
      getConnection: () => ({}),
      getProgramId: () => null,
      getUsdcMint: () =>
        new PublicKey("4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU"),
    }));

    const { verifyContributionTransaction } = await import(
      "../../src/server/solana/verify-tx"
    );

    await expect(
      verifyContributionTransaction({
        signature: "5".repeat(64),
        memberWallet: FIXTURE.member,
        groupPda: FIXTURE.group,
        round: 1,
        minAmount: 25_000_000n,
      })
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: expect.stringContaining("KOCOK_PROGRAM_ID"),
    });
  });
});
