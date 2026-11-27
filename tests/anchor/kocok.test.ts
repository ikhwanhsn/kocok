import * as anchor from "@coral-xyz/anchor";
import { BN, Program, Wallet } from "@coral-xyz/anchor";
import {
  Keypair,
  PublicKey,
  SystemProgram,
  SYSVAR_RENT_PUBKEY,
  SYSVAR_SLOT_HASHES_PUBKEY,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountInstruction,
  createInitializeMint2Instruction,
  createMintToInstruction,
  getAssociatedTokenAddressSync,
  MINT_SIZE,
} from "@solana/spl-token";
import { fromWorkspace, LiteSVMProvider } from "anchor-litesvm";
import { Clock, FailedTransactionMetadata, LiteSVM } from "litesvm";
import { describe, expect, it } from "vitest";
import { existsSync } from "fs";
import path from "path";
import idl from "../../target/idl/kocok.json";

const WORKSPACE = path.resolve(__dirname, "../..");
const PROGRAM_ID = new PublicKey(idl.address);

const CONTRIBUTION = 1_000_000n; // 1 USDC (6 decimals)
const COLLATERAL = 1_000_000n;
const DECIMALS = 6;
const ROUND_DURATION = 3600; // 1 hour

function pda(seeds: (Buffer | Uint8Array)[]): PublicKey {
  return PublicKey.findProgramAddressSync(seeds, PROGRAM_ID)[0];
}

function groupPda(organizer: PublicKey, seed: Buffer): PublicKey {
  return pda([Buffer.from("group"), organizer.toBuffer(), seed]);
}

function memberPda(group: PublicKey, wallet: PublicKey): PublicKey {
  return pda([Buffer.from("member"), group.toBuffer(), wallet.toBuffer()]);
}

function vaultAuthorityPda(group: PublicKey): PublicKey {
  return pda([Buffer.from("vault_authority"), group.toBuffer()]);
}

function vaultPda(group: PublicKey): PublicKey {
  return pda([Buffer.from("vault"), group.toBuffer()]);
}

function contributionPda(
  group: PublicKey,
  wallet: PublicKey,
  round: number,
): PublicKey {
  const roundBuf = Buffer.alloc(2);
  roundBuf.writeUInt16LE(round);
  return pda([
    Buffer.from("contribution"),
    group.toBuffer(),
    wallet.toBuffer(),
    roundBuf,
  ]);
}

function assertTxOk(result: unknown): void {
  if (result instanceof FailedTransactionMetadata) {
    throw new Error(
      `tx failed: ${result.err()}\n${result.meta().logs().join("\n")}`,
    );
  }
}

function warpUnix(svm: LiteSVM, unixTimestamp: bigint): void {
  const c = svm.getClock();
  svm.setClock(
    new Clock(
      c.slot,
      c.epochStartTimestamp,
      c.epoch,
      c.leaderScheduleEpoch,
      unixTimestamp,
    ),
  );
}

async function sendIx(
  svm: LiteSVM,
  payer: Keypair,
  ixs: TransactionInstruction[],
  extraSigners: Keypair[] = [],
): Promise<void> {
  const tx = new Transaction();
  tx.recentBlockhash = svm.latestBlockhash();
  tx.feePayer = payer.publicKey;
  tx.add(...ixs);
  tx.sign(payer, ...extraSigners);
  assertTxOk(svm.sendTransaction(tx));
  svm.expireBlockhash();
}

async function createTestUsdcMint(
  svm: LiteSVM,
  payer: Keypair,
): Promise<PublicKey> {
  const mint = Keypair.generate();
  const lamports = Number(
    // LiteSVM rent approx; fall back if connection-less
    svm.minimumBalanceForRentExemption(BigInt(MINT_SIZE)),
  );
  await sendIx(
    svm,
    payer,
    [
      SystemProgram.createAccount({
        fromPubkey: payer.publicKey,
        newAccountPubkey: mint.publicKey,
        space: MINT_SIZE,
        lamports,
        programId: TOKEN_PROGRAM_ID,
      }),
      createInitializeMint2Instruction(
        mint.publicKey,
        DECIMALS,
        payer.publicKey,
        null,
        TOKEN_PROGRAM_ID,
      ),
    ],
    [mint],
  );
  return mint.publicKey;
}

async function createAtaAndMint(
  svm: LiteSVM,
  payer: Keypair,
  mint: PublicKey,
  owner: PublicKey,
  amount: bigint,
): Promise<PublicKey> {
  const ata = getAssociatedTokenAddressSync(mint, owner, false);
  const ixs: TransactionInstruction[] = [
    createAssociatedTokenAccountInstruction(
      payer.publicKey,
      ata,
      owner,
      mint,
    ),
  ];
  if (amount > 0n) {
    ixs.push(
      createMintToInstruction(mint, ata, payer.publicKey, amount),
    );
  }
  await sendIx(svm, payer, ixs);
  return ata;
}

async function tokenBalance(svm: LiteSVM, ata: PublicKey): Promise<bigint> {
  const acc = svm.getAccount(ata);
  if (!acc) return 0n;
  // SPL Token Account: amount is u64 at offset 64
  return Buffer.from(acc.data).readBigUInt64LE(64);
}

/** Build remaining_accounts for settle_draw: members from cursor through winner. */
function settleRemainingAccounts(
  group: PublicKey,
  turnOrder: PublicKey[],
  turnCursor: number,
  winnerIndex: number,
): { pubkey: PublicKey; isWritable: boolean; isSigner: boolean }[] {
  const accounts = [];
  for (let i = turnCursor; i <= winnerIndex; i++) {
    accounts.push({
      pubkey: memberPda(group, turnOrder[i]),
      isWritable: false,
      isSigner: false,
    });
  }
  return accounts;
}

/** Next eligible winner index: first Active (!defaulted) who has not won. */
async function nextEligibleWinnerIndex(
  program: Program,
  group: PublicKey,
  turnOrder: PublicKey[],
  turnCursor: number,
): Promise<number> {
  for (let i = turnCursor; i < turnOrder.length; i++) {
    const m = await program.account.member.fetch(memberPda(group, turnOrder[i]));
    const defaulted = m.status && "defaulted" in (m.status as object);
    if (!defaulted && !m.hasWon) return i;
  }
  throw new Error("no eligible winner from turn_cursor");
}

async function settleDrawIx(
  program: Program,
  settler: PublicKey,
  group: PublicKey,
  turnOrder: PublicKey[],
  turnCursor: number,
): Promise<PublicKey> {
  const winnerIdx = await nextEligibleWinnerIndex(
    program,
    group,
    turnOrder,
    turnCursor,
  );
  await program.methods
    .settleDraw()
    .accounts({
      settler,
      group,
    })
    .remainingAccounts(
      settleRemainingAccounts(group, turnOrder, turnCursor, winnerIdx),
    )
    .rpc();
  return turnOrder[winnerIdx];
}

function setupEnv() {
  const svm = fromWorkspace(WORKSPACE);
  const organizer = Keypair.generate();
  const members = [Keypair.generate(), Keypair.generate(), Keypair.generate()];
  const outsider = Keypair.generate();

  for (const kp of [organizer, ...members, outsider]) {
    svm.airdrop(kp.publicKey, BigInt(10_000_000_000));
  }

  const provider = new LiteSVMProvider(svm, new Wallet(organizer));
  const program = new Program(idl as anchor.Idl, provider);

  return { svm, provider, program, organizer, members, outsider };
}

// Requires the compiled program (`anchor build` → target/deploy/kocok.so),
// which is not committed. Skipped when the binary is absent (e.g. CI).
const programBinary = path.resolve(__dirname, "../../target/deploy/kocok.so");

describe.skipIf(!existsSync(programBinary))("kocok arisan program (LiteSVM)", () => {
  it("happy path: 4 members, 4 rounds, each wins once, vault ends at 0", async () => {
    const { svm, program, organizer, members } = setupEnv();
    const mint = await createTestUsdcMint(svm, organizer);
    const all = [organizer, ...members];
    const fund = CONTRIBUTION * 8n + COLLATERAL; // enough for 4 rounds + collateral

    const atas = new Map<string, PublicKey>();
    for (const m of all) {
      const ata = await createAtaAndMint(
        svm,
        organizer,
        mint,
        m.publicKey,
        fund,
      );
      atas.set(m.publicKey.toBase58(), ata);
    }

    const seed = Buffer.alloc(32, 7);
    const group = groupPda(organizer.publicKey, seed);
    const vault = vaultPda(group);
    const vaultAuthority = vaultAuthorityPda(group);
    await program.methods
      .initializeGroup(
        Array.from(seed) as number[],
        new BN(CONTRIBUTION.toString()),
        new BN(COLLATERAL.toString()),
        4,
        new BN(ROUND_DURATION),
      )
      .accounts({
        organizer: organizer.publicKey,
        tokenMint: mint,
        group,
        vaultAuthority,
        vault,
        member: memberPda(group, organizer.publicKey),
        organizerAta: atas.get(organizer.publicKey.toBase58())!,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
        rent: SYSVAR_RENT_PUBKEY,
      })
      .rpc();
      svm.expireBlockhash();
    for (const m of members) {
      const mProvider = new LiteSVMProvider(svm, new Wallet(m));
      const mProgram = new Program(idl as anchor.Idl, mProvider);
      await mProgram.methods
        .joinGroup()
        .accounts({
          memberWallet: m.publicKey,
          group,
          member: memberPda(group, m.publicKey),
          tokenMint: mint,
          memberAta: atas.get(m.publicKey.toBase58())!,
          vault,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .rpc();
        svm.expireBlockhash();
    }
    await program.methods
      .startGroup()
      .accounts({
        organizer: organizer.publicKey,
        group,
        slotHashes: SYSVAR_SLOT_HASHES_PUBKEY,
      })
      .rpc();
      svm.expireBlockhash();

    const groupAcc = await program.account.arisanGroup.fetch(group);
    expect(groupAcc.totalRounds).toBe(4);
    expect(groupAcc.memberCount).toBe(4);
    expect(groupAcc.status).toEqual({ active: {} });
    const turnOrder = (groupAcc.turnOrder as PublicKey[]).map((p) =>
      p.toBase58(),
    );
    expect(turnOrder).toHaveLength(4);

    const turnOrderKeys = (groupAcc.turnOrder as PublicKey[]);
    const winners: string[] = [];
    for (let round = 1; round <= 4; round++) {
      for (const m of all) {
        const mProvider = new LiteSVMProvider(svm, new Wallet(m));
        const mProgram = new Program(idl as anchor.Idl, mProvider);
        await mProgram.methods
          .depositContribution(round)
          .accounts({
            memberWallet: m.publicKey,
            group,
            member: memberPda(group, m.publicKey),
            contribution: contributionPda(group, m.publicKey, round),
            tokenMint: mint,
            memberAta: atas.get(m.publicKey.toBase58())!,
            vault,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
          })
          .rpc();
          svm.expireBlockhash();
      }

      const beforeSettle = await program.account.arisanGroup.fetch(group);
      const cursor = beforeSettle.turnCursor as number;
      const expectedWinnerPk = await settleDrawIx(
        program,
        organizer.publicKey,
        group,
        turnOrderKeys,
        cursor,
      );
      svm.expireBlockhash();

      const afterSettle = await program.account.arisanGroup.fetch(group);
      expect(afterSettle.winner.toBase58()).toBe(expectedWinnerPk.toBase58());
      expect(afterSettle.winner.toBase58()).toBe(turnOrder[round - 1]);
      winners.push(expectedWinnerPk.toBase58());

      const winnerKp = all.find(
        (k) => k.publicKey.toBase58() === expectedWinnerPk.toBase58(),
      )!;
      const winnerAta = atas.get(expectedWinnerPk.toBase58())!;
      await program.methods
        .payoutWinner()
        .accounts({
          payer: organizer.publicKey,
          group,
          winner: winnerKp.publicKey,
          winnerMember: memberPda(group, winnerKp.publicKey),
          vaultAuthority,
          vault,
          tokenMint: mint,
          winnerAta,
          tokenProgram: TOKEN_PROGRAM_ID,
          associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        })
        .rpc();
      svm.expireBlockhash();

      await program.methods
        .closeRound()
        .accounts({
          organizer: organizer.publicKey,
          group,
        })
        .rpc();
      svm.expireBlockhash();
    }

    expect(new Set(winners).size).toBe(4);

    const vaultAfterPayouts = await tokenBalance(svm, vault);
    expect(vaultAfterPayouts).toBe(COLLATERAL * 4n);

    const completed = await program.account.arisanGroup.fetch(group);
    expect(completed.status).toEqual({ completed: {} });

    for (const m of all) {
      const mProvider = new LiteSVMProvider(svm, new Wallet(m));
      const mProgram = new Program(idl as anchor.Idl, mProvider);
      await mProgram.methods
        .withdrawCollateral()
        .accounts({
          memberWallet: m.publicKey,
          group,
          member: memberPda(group, m.publicKey),
          vaultAuthority,
          vault,
          memberAta: atas.get(m.publicKey.toBase58())!,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();
        svm.expireBlockhash();
    }

    const vaultFinal = await tokenBalance(svm, vault);
    expect(vaultFinal).toBe(0n);
  });

  it("rejects duplicate contribution deposit", async () => {
    const { svm, program, organizer, members } = setupEnv();
    const mint = await createTestUsdcMint(svm, organizer);
    const all = [organizer, ...members];
    const atas = new Map<string, PublicKey>();
    for (const m of all) {
      atas.set(
        m.publicKey.toBase58(),
        await createAtaAndMint(
          svm,
          organizer,
          mint,
          m.publicKey,
          CONTRIBUTION * 2n + COLLATERAL,
        ),
      );
    }

    const seed = Buffer.alloc(32, 1);
    const group = groupPda(organizer.publicKey, seed);
    const vault = vaultPda(group);
    const vaultAuthority = vaultAuthorityPda(group);

    await program.methods
      .initializeGroup(
        Array.from(seed) as number[],
        new BN(CONTRIBUTION.toString()),
        new BN(COLLATERAL.toString()),
        4,
        new BN(ROUND_DURATION),
      )
      .accounts({
        organizer: organizer.publicKey,
        tokenMint: mint,
        group,
        vaultAuthority,
        vault,
        member: memberPda(group, organizer.publicKey),
        organizerAta: atas.get(organizer.publicKey.toBase58())!,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
        rent: SYSVAR_RENT_PUBKEY,
      })
      .rpc();
      svm.expireBlockhash();

    for (const m of members) {
      const mProgram = new Program(
        idl as anchor.Idl,
        new LiteSVMProvider(svm, new Wallet(m)),
      );
      await mProgram.methods
        .joinGroup()
        .accounts({
          memberWallet: m.publicKey,
          group,
          member: memberPda(group, m.publicKey),
          tokenMint: mint,
          memberAta: atas.get(m.publicKey.toBase58())!,
          vault,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .rpc();
        svm.expireBlockhash();
    }

    await program.methods
      .startGroup()
      .accounts({
        organizer: organizer.publicKey,
        group,
        slotHashes: SYSVAR_SLOT_HASHES_PUBKEY,
      })
      .rpc();
      svm.expireBlockhash();

    await program.methods
      .depositContribution(1)
      .accounts({
        memberWallet: organizer.publicKey,
        group,
        member: memberPda(group, organizer.publicKey),
        contribution: contributionPda(group, organizer.publicKey, 1),
        tokenMint: mint,
        memberAta: atas.get(organizer.publicKey.toBase58())!,
        vault,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .rpc();
      svm.expireBlockhash();

    await expect(
      program.methods
        .depositContribution(1)
        .accounts({
          memberWallet: organizer.publicKey,
          group,
          member: memberPda(group, organizer.publicKey),
          contribution: contributionPda(group, organizer.publicKey, 1),
          tokenMint: mint,
          memberAta: atas.get(organizer.publicKey.toBase58())!,
          vault,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .rpc(),
    ).rejects.toThrow();
  });

  it("non-member settle cannot change winner (deterministic turn_order)", async () => {
    const { svm, program, organizer, members, outsider } = setupEnv();
    const mint = await createTestUsdcMint(svm, organizer);
    const all = [organizer, ...members];
    const atas = new Map<string, PublicKey>();
    for (const m of all) {
      atas.set(
        m.publicKey.toBase58(),
        await createAtaAndMint(
          svm,
          organizer,
          mint,
          m.publicKey,
          CONTRIBUTION + COLLATERAL,
        ),
      );
    }

    const seed = Buffer.alloc(32, 2);
    const group = groupPda(organizer.publicKey, seed);
    const vault = vaultPda(group);
    const vaultAuthority = vaultAuthorityPda(group);

    await program.methods
      .initializeGroup(
        Array.from(seed) as number[],
        new BN(CONTRIBUTION.toString()),
        new BN(COLLATERAL.toString()),
        4,
        new BN(ROUND_DURATION),
      )
      .accounts({
        organizer: organizer.publicKey,
        tokenMint: mint,
        group,
        vaultAuthority,
        vault,
        member: memberPda(group, organizer.publicKey),
        organizerAta: atas.get(organizer.publicKey.toBase58())!,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
        rent: SYSVAR_RENT_PUBKEY,
      })
      .rpc();
      svm.expireBlockhash();

    for (const m of members) {
      const mProgram = new Program(
        idl as anchor.Idl,
        new LiteSVMProvider(svm, new Wallet(m)),
      );
      await mProgram.methods
        .joinGroup()
        .accounts({
          memberWallet: m.publicKey,
          group,
          member: memberPda(group, m.publicKey),
          tokenMint: mint,
          memberAta: atas.get(m.publicKey.toBase58())!,
          vault,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .rpc();
        svm.expireBlockhash();
    }

    await program.methods
      .startGroup()
      .accounts({
        organizer: organizer.publicKey,
        group,
        slotHashes: SYSVAR_SLOT_HASHES_PUBKEY,
      })
      .rpc();
      svm.expireBlockhash();

    const g0 = await program.account.arisanGroup.fetch(group);
    const turnOrderKeys = g0.turnOrder as PublicKey[];
    const expected = turnOrderKeys[0].toBase58();

    for (const m of all) {
      const mProgram = new Program(
        idl as anchor.Idl,
        new LiteSVMProvider(svm, new Wallet(m)),
      );
      await mProgram.methods
        .depositContribution(1)
        .accounts({
          memberWallet: m.publicKey,
          group,
          member: memberPda(group, m.publicKey),
          contribution: contributionPda(group, m.publicKey, 1),
          tokenMint: mint,
          memberAta: atas.get(m.publicKey.toBase58())!,
          vault,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .rpc();
        svm.expireBlockhash();
    }

    const outsiderProgram = new Program(
      idl as anchor.Idl,
      new LiteSVMProvider(svm, new Wallet(outsider)),
    );
    const winner = await settleDrawIx(
      outsiderProgram,
      outsider.publicKey,
      group,
      turnOrderKeys,
      0,
    );
    svm.expireBlockhash();

    const g1 = await program.account.arisanGroup.fetch(group);
    expect(g1.winner.toBase58()).toBe(expected);
    expect(winner.toBase58()).toBe(expected);
  });

  it("cancel while Open works; cancel after start is rejected", async () => {
    const { svm, program, organizer, members } = setupEnv();
    const mint = await createTestUsdcMint(svm, organizer);
    const atas = new Map<string, PublicKey>();
    for (const m of [organizer, ...members]) {
      atas.set(
        m.publicKey.toBase58(),
        await createAtaAndMint(
          svm,
          organizer,
          mint,
          m.publicKey,
          CONTRIBUTION + COLLATERAL,
        ),
      );
    }

    const seed = Buffer.alloc(32, 3);
    const group = groupPda(organizer.publicKey, seed);
    const vault = vaultPda(group);
    const vaultAuthority = vaultAuthorityPda(group);

    await program.methods
      .initializeGroup(
        Array.from(seed) as number[],
        new BN(CONTRIBUTION.toString()),
        new BN(COLLATERAL.toString()),
        4,
        new BN(ROUND_DURATION),
      )
      .accounts({
        organizer: organizer.publicKey,
        tokenMint: mint,
        group,
        vaultAuthority,
        vault,
        member: memberPda(group, organizer.publicKey),
        organizerAta: atas.get(organizer.publicKey.toBase58())!,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
        rent: SYSVAR_RENT_PUBKEY,
      })
      .rpc();
      svm.expireBlockhash();

    for (const m of members) {
      const mProgram = new Program(
        idl as anchor.Idl,
        new LiteSVMProvider(svm, new Wallet(m)),
      );
      await mProgram.methods
        .joinGroup()
        .accounts({
          memberWallet: m.publicKey,
          group,
          member: memberPda(group, m.publicKey),
          tokenMint: mint,
          memberAta: atas.get(m.publicKey.toBase58())!,
          vault,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .rpc();
        svm.expireBlockhash();
    }

    // Cancel while still Open — allowed
    await program.methods
      .cancelGroup()
      .accounts({ organizer: organizer.publicKey, group })
      .rpc();
      svm.expireBlockhash();

    const cancelled = await program.account.arisanGroup.fetch(group);
    expect(cancelled.status).toEqual({ cancelledRefundable: {} });

    await program.methods
      .claimRefund()
      .accounts({
        memberWallet: organizer.publicKey,
        group,
        member: memberPda(group, organizer.publicKey),
        contribution: null,
        vaultAuthority,
        vault,
        memberAta: atas.get(organizer.publicKey.toBase58())!,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc();
      svm.expireBlockhash();

    // Fresh group: start then cancel must fail
    const seed2 = Buffer.alloc(32, 13);
    const group2 = groupPda(organizer.publicKey, seed2);
    const vault2 = vaultPda(group2);
    const vaultAuthority2 = vaultAuthorityPda(group2);
    const atas2 = new Map<string, PublicKey>();
    for (const m of [organizer, ...members]) {
      atas2.set(
        m.publicKey.toBase58(),
        await createAtaAndMint(
          svm,
          organizer,
          mint,
          m.publicKey,
          CONTRIBUTION + COLLATERAL,
        ),
      );
    }

    await program.methods
      .initializeGroup(
        Array.from(seed2) as number[],
        new BN(CONTRIBUTION.toString()),
        new BN(COLLATERAL.toString()),
        4,
        new BN(ROUND_DURATION),
      )
      .accounts({
        organizer: organizer.publicKey,
        tokenMint: mint,
        group: group2,
        vaultAuthority: vaultAuthority2,
        vault: vault2,
        member: memberPda(group2, organizer.publicKey),
        organizerAta: atas2.get(organizer.publicKey.toBase58())!,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
        rent: SYSVAR_RENT_PUBKEY,
      })
      .rpc();
      svm.expireBlockhash();

    for (const m of members) {
      const mProgram = new Program(
        idl as anchor.Idl,
        new LiteSVMProvider(svm, new Wallet(m)),
      );
      await mProgram.methods
        .joinGroup()
        .accounts({
          memberWallet: m.publicKey,
          group: group2,
          member: memberPda(group2, m.publicKey),
          tokenMint: mint,
          memberAta: atas2.get(m.publicKey.toBase58())!,
          vault: vault2,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .rpc();
        svm.expireBlockhash();
    }

    await program.methods
      .startGroup()
      .accounts({
        organizer: organizer.publicKey,
        group: group2,
        slotHashes: SYSVAR_SLOT_HASHES_PUBKEY,
      })
      .rpc();
      svm.expireBlockhash();

    await expect(
      program.methods
        .cancelGroup()
        .accounts({ organizer: organizer.publicKey, group: group2 })
        .rpc(),
    ).rejects.toThrow();
  });

  it("default + slash_and_cover covers unpaid member after deadline", async () => {
    const { svm, program, organizer, members } = setupEnv();
    const mint = await createTestUsdcMint(svm, organizer);
    const all = [organizer, ...members];
    const defaulter = members[2];
    const atas = new Map<string, PublicKey>();
    for (const m of all) {
      atas.set(
        m.publicKey.toBase58(),
        await createAtaAndMint(
          svm,
          organizer,
          mint,
          m.publicKey,
          CONTRIBUTION + COLLATERAL,
        ),
      );
    }

    const seed = Buffer.alloc(32, 4);
    const group = groupPda(organizer.publicKey, seed);
    const vault = vaultPda(group);
    const vaultAuthority = vaultAuthorityPda(group);

    await program.methods
      .initializeGroup(
        Array.from(seed) as number[],
        new BN(CONTRIBUTION.toString()),
        new BN(COLLATERAL.toString()),
        4,
        new BN(ROUND_DURATION),
      )
      .accounts({
        organizer: organizer.publicKey,
        tokenMint: mint,
        group,
        vaultAuthority,
        vault,
        member: memberPda(group, organizer.publicKey),
        organizerAta: atas.get(organizer.publicKey.toBase58())!,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
        rent: SYSVAR_RENT_PUBKEY,
      })
      .rpc();
      svm.expireBlockhash();

    for (const m of members) {
      const mProgram = new Program(
        idl as anchor.Idl,
        new LiteSVMProvider(svm, new Wallet(m)),
      );
      await mProgram.methods
        .joinGroup()
        .accounts({
          memberWallet: m.publicKey,
          group,
          member: memberPda(group, m.publicKey),
          tokenMint: mint,
          memberAta: atas.get(m.publicKey.toBase58())!,
          vault,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .rpc();
        svm.expireBlockhash();
    }

    await program.methods
      .startGroup()
      .accounts({
        organizer: organizer.publicKey,
        group,
        slotHashes: SYSVAR_SLOT_HASHES_PUBKEY,
      })
      .rpc();
      svm.expireBlockhash();

    const payers = all.filter(
      (m) => m.publicKey.toBase58() !== defaulter.publicKey.toBase58(),
    );
    for (const m of payers) {
      const mProgram = new Program(
        idl as anchor.Idl,
        new LiteSVMProvider(svm, new Wallet(m)),
      );
      await mProgram.methods
        .depositContribution(1)
        .accounts({
          memberWallet: m.publicKey,
          group,
          member: memberPda(group, m.publicKey),
          contribution: contributionPda(group, m.publicKey, 1),
          tokenMint: mint,
          memberAta: atas.get(m.publicKey.toBase58())!,
          vault,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .rpc();
        svm.expireBlockhash();
    }

    const before = await program.account.arisanGroup.fetch(group);
    expect(before.paidCount).toBe(3);
    expect(before.roundStatus).toEqual({ collecting: {} });

    // Warp past round deadline
    const deadline = BigInt(before.roundDeadline.toString());
    warpUnix(svm, deadline + 1n);

    await program.methods
      .slashAndCover()
      .accounts({
        caller: organizer.publicKey,
        group,
        member: memberPda(group, defaulter.publicKey),
      })
      .rpc();
      svm.expireBlockhash();

    const after = await program.account.arisanGroup.fetch(group);
    expect(after.paidCount).toBe(4);
    expect(after.roundStatus).toEqual({ contributionsComplete: {} });
    expect(BigInt(after.eligiblePool.toString())).toBe(CONTRIBUTION * 4n);

    const defMember = await program.account.member.fetch(
      memberPda(group, defaulter.publicKey),
    );
    expect(defMember.status).toEqual({ defaulted: {} });
    expect(defMember.collateralSlashed).toBe(true);
    expect(BigInt(defMember.collateralLocked.toString())).toBe(0n);

    const gSettle = await program.account.arisanGroup.fetch(group);
    await settleDrawIx(
      program,
      organizer.publicKey,
      group,
      gSettle.turnOrder as PublicKey[],
      gSettle.turnCursor as number,
    );
    svm.expireBlockhash();
  });

  it("default in round 1: group completes, defaulted never paid, leftover collateral withdrawable", async () => {
    const { svm, program, organizer, members } = setupEnv();
    const mint = await createTestUsdcMint(svm, organizer);
    // One full cover + dust leftover that cannot cover a later round
    const leftoverDust = 500_000n;
    const collateral = CONTRIBUTION + leftoverDust;
    const all = [organizer, ...members];
    const defaulter = members[2];
    const atas = new Map<string, PublicKey>();
    for (const m of all) {
      atas.set(
        m.publicKey.toBase58(),
        await createAtaAndMint(
          svm,
          organizer,
          mint,
          m.publicKey,
          CONTRIBUTION * 8n + collateral,
        ),
      );
    }

    const seed = Buffer.alloc(32, 5);
    const group = groupPda(organizer.publicKey, seed);
    const vault = vaultPda(group);
    const vaultAuthority = vaultAuthorityPda(group);

    await program.methods
      .initializeGroup(
        Array.from(seed) as number[],
        new BN(CONTRIBUTION.toString()),
        new BN(collateral.toString()),
        4,
        new BN(ROUND_DURATION),
      )
      .accounts({
        organizer: organizer.publicKey,
        tokenMint: mint,
        group,
        vaultAuthority,
        vault,
        member: memberPda(group, organizer.publicKey),
        organizerAta: atas.get(organizer.publicKey.toBase58())!,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
        rent: SYSVAR_RENT_PUBKEY,
      })
      .rpc();
      svm.expireBlockhash();

    for (const m of members) {
      const mProgram = new Program(
        idl as anchor.Idl,
        new LiteSVMProvider(svm, new Wallet(m)),
      );
      await mProgram.methods
        .joinGroup()
        .accounts({
          memberWallet: m.publicKey,
          group,
          member: memberPda(group, m.publicKey),
          tokenMint: mint,
          memberAta: atas.get(m.publicKey.toBase58())!,
          vault,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .rpc();
        svm.expireBlockhash();
    }

    await program.methods
      .startGroup()
      .accounts({
        organizer: organizer.publicKey,
        group,
        slotHashes: SYSVAR_SLOT_HASHES_PUBKEY,
      })
      .rpc();
      svm.expireBlockhash();

    const started = await program.account.arisanGroup.fetch(group);
    const turnOrderKeys = started.turnOrder as PublicKey[];
    const defaulterKey = defaulter.publicKey.toBase58();
    const winners: string[] = [];
    const payers = all.filter((m) => m.publicKey.toBase58() !== defaulterKey);

    // Round 1: active pay; slash defaulter (full cover + dust leftover)
    for (const m of payers) {
      const mProgram = new Program(
        idl as anchor.Idl,
        new LiteSVMProvider(svm, new Wallet(m)),
      );
      await mProgram.methods
        .depositContribution(1)
        .accounts({
          memberWallet: m.publicKey,
          group,
          member: memberPda(group, m.publicKey),
          contribution: contributionPda(group, m.publicKey, 1),
          tokenMint: mint,
          memberAta: atas.get(m.publicKey.toBase58())!,
          vault,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .rpc();
        svm.expireBlockhash();
    }

    const beforeSlash = await program.account.arisanGroup.fetch(group);
    warpUnix(svm, BigInt(beforeSlash.roundDeadline.toString()) + 1n);

    await program.methods
      .slashAndCover()
      .accounts({
        caller: organizer.publicKey,
        group,
        member: memberPda(group, defaulter.publicKey),
      })
      .rpc();
      svm.expireBlockhash();

    const afterSlash = await program.account.arisanGroup.fetch(group);
    expect(afterSlash.roundStatus).toEqual({ contributionsComplete: {} });
    expect(afterSlash.totalRounds).toBe(3);
    let defMember = await program.account.member.fetch(
      memberPda(group, defaulter.publicKey),
    );
    expect(defMember.status).toEqual({ defaulted: {} });
    expect(defMember.collateralSlashed).toBe(true);
    expect(BigInt(defMember.collateralLocked.toString())).toBe(leftoverDust);

    const winner1 = await settleDrawIx(
      program,
      organizer.publicKey,
      group,
      turnOrderKeys,
      afterSlash.turnCursor as number,
    );
    svm.expireBlockhash();
    expect(winner1.toBase58()).not.toBe(defaulterKey);
    winners.push(winner1.toBase58());

    await program.methods
      .payoutWinner()
      .accounts({
        payer: organizer.publicKey,
        group,
        winner: winner1,
        winnerMember: memberPda(group, winner1),
        vaultAuthority,
        vault,
        tokenMint: mint,
        winnerAta: atas.get(winner1.toBase58())!,
        tokenProgram: TOKEN_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
      })
      .rpc();
      svm.expireBlockhash();

    await program.methods
      .closeRound()
      .accounts({ organizer: organizer.publicKey, group })
      .rpc();
      svm.expireBlockhash();

    const gAfterR1 = await program.account.arisanGroup.fetch(group);
    const totalRounds = gAfterR1.totalRounds as number;

    for (let round = 2; round <= totalRounds; round++) {
      for (const m of payers) {
        const mProgram = new Program(
          idl as anchor.Idl,
          new LiteSVMProvider(svm, new Wallet(m)),
        );
        await mProgram.methods
          .depositContribution(round)
          .accounts({
            memberWallet: m.publicKey,
            group,
            member: memberPda(group, m.publicKey),
            contribution: contributionPda(group, m.publicKey, round),
            tokenMint: mint,
            memberAta: atas.get(m.publicKey.toBase58())!,
            vault,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
          })
          .rpc();
          svm.expireBlockhash();
      }

      const mid = await program.account.arisanGroup.fetch(group);
      warpUnix(svm, BigInt(mid.roundDeadline.toString()) + 1n);

      // Dust leftover < contribution → covered with 0, expected_payers drops
      await program.methods
        .slashAndCover()
        .accounts({
          caller: organizer.publicKey,
          group,
          member: memberPda(group, defaulter.publicKey),
        })
        .rpc();
      svm.expireBlockhash();

      const ready = await program.account.arisanGroup.fetch(group);
      expect(ready.roundStatus).toEqual({ contributionsComplete: {} });

      const w = await settleDrawIx(
        program,
        organizer.publicKey,
        group,
        turnOrderKeys,
        ready.turnCursor as number,
      );
      svm.expireBlockhash();
      expect(w.toBase58()).not.toBe(defaulterKey);
      winners.push(w.toBase58());

      await program.methods
        .payoutWinner()
        .accounts({
          payer: organizer.publicKey,
          group,
          winner: w,
          winnerMember: memberPda(group, w),
          vaultAuthority,
          vault,
          tokenMint: mint,
          winnerAta: atas.get(w.toBase58())!,
          tokenProgram: TOKEN_PROGRAM_ID,
          associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        })
        .rpc();
      svm.expireBlockhash();

      await program.methods
        .closeRound()
        .accounts({ organizer: organizer.publicKey, group })
        .rpc();
      svm.expireBlockhash();
    }

    const completed = await program.account.arisanGroup.fetch(group);
    expect(completed.status).toEqual({ completed: {} });
    expect(winners).not.toContain(defaulterKey);
    expect(new Set(winners).size).toBe(3);

    defMember = await program.account.member.fetch(
      memberPda(group, defaulter.publicKey),
    );
    expect(BigInt(defMember.collateralLocked.toString())).toBe(leftoverDust);

    const balBefore = await tokenBalance(
      svm,
      atas.get(defaulter.publicKey.toBase58())!,
    );
    const defProgram = new Program(
      idl as anchor.Idl,
      new LiteSVMProvider(svm, new Wallet(defaulter)),
    );
    await defProgram.methods
      .withdrawCollateral()
      .accounts({
        memberWallet: defaulter.publicKey,
        group,
        member: memberPda(group, defaulter.publicKey),
        vaultAuthority,
        vault,
        memberAta: atas.get(defaulter.publicKey.toBase58())!,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc();
      svm.expireBlockhash();

    const balAfter = await tokenBalance(
      svm,
      atas.get(defaulter.publicKey.toBase58())!,
    );
    expect(balAfter - balBefore).toBe(leftoverDust);

    for (const m of payers) {
      const mProgram = new Program(
        idl as anchor.Idl,
        new LiteSVMProvider(svm, new Wallet(m)),
      );
      await mProgram.methods
        .withdrawCollateral()
        .accounts({
          memberWallet: m.publicKey,
          group,
          member: memberPda(group, m.publicKey),
          vaultAuthority,
          vault,
          memberAta: atas.get(m.publicKey.toBase58())!,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();
        svm.expireBlockhash();
    }
  });
});

