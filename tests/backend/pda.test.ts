import { describe, expect, it } from "vitest";
import { Keypair, PublicKey } from "@solana/web3.js";
import {
  findContributionPda,
  findGroupPda,
  findMemberPda,
  findVaultAuthorityPda,
  findVaultPda,
  groupSeedFromId,
} from "../../src/lib/solana/program";

describe("KOCOK PDA helpers", () => {
  const programId = Keypair.generate().publicKey;
  const organizer = Keypair.generate().publicKey;
  const member = Keypair.generate().publicKey;
  const seed = groupSeedFromId("clxyz_test_group");

  it("derives group from [group, organizer, seed]", () => {
    const [pda] = findGroupPda(organizer, seed, programId);
    const [expected] = PublicKey.findProgramAddressSync(
      [Buffer.from("group"), organizer.toBuffer(), seed],
      programId
    );
    expect(pda.equals(expected)).toBe(true);
  });

  it("derives vault and vault_authority from group", () => {
    const [group] = findGroupPda(organizer, seed, programId);
    const [vault] = findVaultPda(group, programId);
    const [auth] = findVaultAuthorityPda(group, programId);
    expect(vault.equals(
      PublicKey.findProgramAddressSync(
        [Buffer.from("vault"), group.toBuffer()],
        programId
      )[0]
    )).toBe(true);
    expect(auth.equals(
      PublicKey.findProgramAddressSync(
        [Buffer.from("vault_authority"), group.toBuffer()],
        programId
      )[0]
    )).toBe(true);
  });

  it("encodes contribution round as u16 LE", () => {
    const [group] = findGroupPda(organizer, seed, programId);
    const round = 258; // 0x0102 → LE bytes [0x02, 0x01]
    const [pda] = findContributionPda(group, member, round, programId);
    const roundBuf = Buffer.alloc(2);
    roundBuf.writeUInt16LE(round);
    const [expected] = PublicKey.findProgramAddressSync(
      [
        Buffer.from("contribution"),
        group.toBuffer(),
        member.toBuffer(),
        roundBuf,
      ],
      programId
    );
    expect(pda.equals(expected)).toBe(true);
    expect(roundBuf[0]).toBe(0x02);
    expect(roundBuf[1]).toBe(0x01);
  });

  it("derives member PDA", () => {
    const [group] = findGroupPda(organizer, seed, programId);
    const [pda] = findMemberPda(group, member, programId);
    const [expected] = PublicKey.findProgramAddressSync(
      [Buffer.from("member"), group.toBuffer(), member.toBuffer()],
      programId
    );
    expect(pda.equals(expected)).toBe(true);
  });
});
