import { describe, expect, it } from "vitest";
import { Keypair } from "@solana/web3.js";
import { findMemberPda } from "../../src/lib/solana/program";
import { buildSettleRemainingAccounts } from "../../src/lib/solana/transactions";

function memberEntry(
  status: "active" | "defaulted",
  hasWon: boolean
): { status: Record<string, Record<string, never>>; hasWon: boolean } {
  return {
    status: status === "active" ? { active: {} } : { defaulted: {} },
    hasWon,
  };
}

describe("buildSettleRemainingAccounts", () => {
  const programId = Keypair.generate().publicKey;
  const groupPda = Keypair.generate().publicKey;
  const wallets = [
    Keypair.generate().publicKey,
    Keypair.generate().publicKey,
    Keypair.generate().publicKey,
  ];

  it("includes only the first slot when it is eligible", () => {
    const members = new Map([
      [wallets[0].toBase58(), memberEntry("active", false)],
      [wallets[1].toBase58(), memberEntry("active", false)],
      [wallets[2].toBase58(), memberEntry("active", false)],
    ]);

    const { accounts, predictedWinner } = buildSettleRemainingAccounts(
      groupPda,
      { turnOrder: wallets, turnCursor: 0 },
      members,
      programId
    );

    expect(predictedWinner.equals(wallets[0])).toBe(true);
    expect(accounts).toHaveLength(1);
    expect(accounts[0].pubkey.equals(findMemberPda(groupPda, wallets[0], programId)[0])).toBe(
      true
    );
    expect(accounts[0].isSigner).toBe(false);
    expect(accounts[0].isWritable).toBe(false);
  });

  it("skips a defaulted first slot and stops at the next eligible", () => {
    const members = new Map([
      [wallets[0].toBase58(), memberEntry("defaulted", false)],
      [wallets[1].toBase58(), memberEntry("active", false)],
      [wallets[2].toBase58(), memberEntry("active", false)],
    ]);

    const { accounts, predictedWinner } = buildSettleRemainingAccounts(
      groupPda,
      { turnOrder: wallets, turnCursor: 0 },
      members,
      programId
    );

    expect(predictedWinner.equals(wallets[1])).toBe(true);
    expect(accounts).toHaveLength(2);
    expect(accounts[0].pubkey.equals(findMemberPda(groupPda, wallets[0], programId)[0])).toBe(
      true
    );
    expect(accounts[1].pubkey.equals(findMemberPda(groupPda, wallets[1], programId)[0])).toBe(
      true
    );
  });

  it("skips a first slot that already won", () => {
    const members = new Map([
      [wallets[0].toBase58(), memberEntry("active", true)],
      [wallets[1].toBase58(), memberEntry("active", false)],
      [wallets[2].toBase58(), memberEntry("active", false)],
    ]);

    const { accounts, predictedWinner } = buildSettleRemainingAccounts(
      groupPda,
      { turnOrder: wallets, turnCursor: 0 },
      members,
      programId
    );

    expect(predictedWinner.equals(wallets[1])).toBe(true);
    expect(accounts).toHaveLength(2);
    expect(accounts.map((a) => a.pubkey.toBase58())).toEqual([
      findMemberPda(groupPda, wallets[0], programId)[0].toBase58(),
      findMemberPda(groupPda, wallets[1], programId)[0].toBase58(),
    ]);
  });

  it("throws when none are eligible from the cursor", () => {
    const members = new Map([
      [wallets[0].toBase58(), memberEntry("defaulted", false)],
      [wallets[1].toBase58(), memberEntry("active", true)],
      [wallets[2].toBase58(), memberEntry("defaulted", true)],
    ]);

    expect(() =>
      buildSettleRemainingAccounts(
        groupPda,
        { turnOrder: wallets, turnCursor: 0 },
        members,
        programId
      )
    ).toThrow(/no eligible winner/i);
  });

  it("starts walking from turnCursor", () => {
    const members = new Map([
      [wallets[0].toBase58(), memberEntry("active", false)],
      [wallets[1].toBase58(), memberEntry("active", false)],
      [wallets[2].toBase58(), memberEntry("active", false)],
    ]);

    const { accounts, predictedWinner } = buildSettleRemainingAccounts(
      groupPda,
      { turnOrder: wallets, turnCursor: 2 },
      members,
      programId
    );

    expect(predictedWinner.equals(wallets[2])).toBe(true);
    expect(accounts).toHaveLength(1);
    expect(
      accounts[0].pubkey.equals(
        findMemberPda(groupPda, wallets[2], programId)[0]
      )
    ).toBe(true);
  });
});
