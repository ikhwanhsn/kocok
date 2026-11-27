import { AnchorProvider, Program, type Idl, type Wallet } from "@coral-xyz/anchor";
import { Connection, PublicKey } from "@solana/web3.js";
import idlJson from "./idl/kocok.json";
import type { Kocok } from "./idl/kocok";

export const KOCOK_IDL = idlJson as Kocok & Idl;

export function getKocokProgramId(explicit?: string): PublicKey {
  const raw =
    explicit ??
    process.env.KOCOK_PROGRAM_ID ??
    process.env.NEXT_PUBLIC_KOCOK_PROGRAM_ID ??
    KOCOK_IDL.address;
  return new PublicKey(raw);
}

/** Minimal wallet for read-only / server-side Program construction. */
export function readOnlyWallet(publicKey?: PublicKey): Wallet {
  const pk = publicKey ?? PublicKey.default;
  return {
    publicKey: pk,
    signTransaction: async (tx) => tx,
    signAllTransactions: async (txs) => txs,
  } as Wallet;
}

export function getProgram(
  connection: Connection,
  wallet: Wallet,
  programId?: PublicKey | string
): Program {
  const id =
    typeof programId === "string"
      ? new PublicKey(programId)
      : (programId ?? getKocokProgramId());
  const provider = new AnchorProvider(connection, wallet, {
    commitment: "confirmed",
    preflightCommitment: "confirmed",
  });
  const idl = { ...KOCOK_IDL, address: id.toBase58() } as Idl;
  return new Program(idl, provider);
}

export function findGroupPda(
  organizer: PublicKey,
  groupSeed: Uint8Array | Buffer | number[],
  programId: PublicKey = getKocokProgramId()
): [PublicKey, number] {
  const seed = Buffer.from(groupSeed);
  if (seed.length !== 32) {
    throw new Error("group seed must be 32 bytes");
  }
  return PublicKey.findProgramAddressSync(
    [Buffer.from("group"), organizer.toBuffer(), seed],
    programId
  );
}

export function findVaultAuthorityPda(
  group: PublicKey,
  programId: PublicKey = getKocokProgramId()
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("vault_authority"), group.toBuffer()],
    programId
  );
}

export function findVaultPda(
  group: PublicKey,
  programId: PublicKey = getKocokProgramId()
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("vault"), group.toBuffer()],
    programId
  );
}

export function findMemberPda(
  group: PublicKey,
  memberWallet: PublicKey,
  programId: PublicKey = getKocokProgramId()
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("member"), group.toBuffer(), memberWallet.toBuffer()],
    programId
  );
}

/** Contribution PDA — round encoded as u16 little-endian, matching programs/kocok. */
export function findContributionPda(
  group: PublicKey,
  memberWallet: PublicKey,
  round: number,
  programId: PublicKey = getKocokProgramId()
): [PublicKey, number] {
  const roundBuf = Buffer.alloc(2);
  roundBuf.writeUInt16LE(round);
  return PublicKey.findProgramAddressSync(
    [
      Buffer.from("contribution"),
      group.toBuffer(),
      memberWallet.toBuffer(),
      roundBuf,
    ],
    programId
  );
}

/** Deterministic 32-byte seed from off-chain group id (Node / Vitest). */
export function groupSeedFromId(groupId: string): Buffer {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createHash } = require("node:crypto") as typeof import("node:crypto");
  return createHash("sha256").update(`kocok:group:${groupId}`).digest();
}
