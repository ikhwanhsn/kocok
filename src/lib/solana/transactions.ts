import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import {
  Connection,
  PublicKey,
  SYSVAR_RENT_PUBKEY,
  SYSVAR_SLOT_HASHES_PUBKEY,
  SystemProgram,
  Transaction,
  type AccountMeta,
} from "@solana/web3.js";
import { BN } from "@coral-xyz/anchor";
import {
  findContributionPda,
  findGroupPda,
  findMemberPda,
  findVaultAuthorityPda,
  findVaultPda,
  getKocokProgramId,
  getProgram,
} from "./program";
import { toAnchorWallet, type WalletSigner } from "./wallet-signer";

export type SendResult = {
  signature: string;
  groupPda: string;
  vaultPda: string;
};

function isActiveMemberStatus(status: unknown): boolean {
  return (
    status != null &&
    typeof status === "object" &&
    "active" in (status as object)
  );
}

/**
 * Build `remaining_accounts` for `settle_draw`: Member PDAs from `turnCursor`
 * through the first Active member who has not won (inclusive).
 */
export function buildSettleRemainingAccounts(
  groupPda: PublicKey,
  group: { turnOrder: PublicKey[]; turnCursor: number },
  members: Map<string, { status: unknown; hasWon: boolean }>,
  programId: PublicKey = getKocokProgramId()
): { accounts: AccountMeta[]; predictedWinner: PublicKey } {
  const { turnOrder, turnCursor } = group;
  if (turnCursor < 0 || turnCursor >= turnOrder.length) {
    throw new Error("no eligible winner from turn_cursor");
  }

  const accounts: AccountMeta[] = [];
  for (let i = turnCursor; i < turnOrder.length; i++) {
    const wallet = turnOrder[i];
    const [memberPda] = findMemberPda(groupPda, wallet, programId);
    accounts.push({
      pubkey: memberPda,
      isSigner: false,
      isWritable: false,
    });

    const member = members.get(wallet.toBase58());
    if (
      member &&
      isActiveMemberStatus(member.status) &&
      !member.hasWon
    ) {
      return { accounts, predictedWinner: wallet };
    }
  }

  throw new Error("no eligible winner from turn_cursor");
}

async function ensureAtaIx(
  connection: Connection,
  mint: PublicKey,
  owner: PublicKey,
  payer: PublicKey
) {
  const ata = getAssociatedTokenAddressSync(mint, owner);
  const info = await connection.getAccountInfo(ata);
  if (info) return { ata, createIx: null as null };
  return {
    ata,
    createIx: createAssociatedTokenAccountInstruction(
      payer,
      ata,
      owner,
      mint,
      TOKEN_PROGRAM_ID,
      ASSOCIATED_TOKEN_PROGRAM_ID
    ),
  };
}

async function prepareAndSend(
  connection: Connection,
  signer: WalletSigner,
  build: (tx: Transaction) => Promise<void> | void
): Promise<string> {
  const tx = new Transaction();
  await build(tx);
  const { blockhash, lastValidBlockHeight } =
    await connection.getLatestBlockhash("confirmed");
  tx.recentBlockhash = blockhash;
  tx.feePayer = signer.publicKey;
  const signed = await signer.signTransaction(tx);
  const signature = await connection.sendRawTransaction(signed.serialize(), {
    skipPreflight: false,
  });
  await connection.confirmTransaction(
    { signature, blockhash, lastValidBlockHeight },
    "confirmed"
  );
  return signature;
}

function programFor(connection: Connection, signer: WalletSigner) {
  return getProgram(connection, toAnchorWallet(signer), getKocokProgramId());
}

export async function buildInitializeGroupTransaction(input: {
  connection: Connection;
  organizer: PublicKey;
  groupSeed: Uint8Array | Buffer;
  contributionAmount: bigint | number;
  collateralAmount: bigint | number;
  maxMembers: number;
  roundDurationSecs: number;
  tokenMint: PublicKey;
  programId?: PublicKey;
}): Promise<{
  transaction: Transaction;
  groupPda: PublicKey;
  vaultPda: PublicKey;
  vaultAuthorityPda: PublicKey;
  memberPda: PublicKey;
  organizerAta: PublicKey;
  createAtaIx: ReturnType<typeof createAssociatedTokenAccountInstruction> | null;
}> {
  const programId = input.programId ?? getKocokProgramId();
  const [groupPda] = findGroupPda(input.organizer, input.groupSeed, programId);
  const [vaultAuthorityPda] = findVaultAuthorityPda(groupPda, programId);
  const [vaultPda] = findVaultPda(groupPda, programId);
  const [memberPda] = findMemberPda(groupPda, input.organizer, programId);
  const { ata: organizerAta, createIx } = await ensureAtaIx(
    input.connection,
    input.tokenMint,
    input.organizer,
    input.organizer
  );

  const program = getProgram(
    input.connection,
    {
      publicKey: input.organizer,
      signTransaction: async (tx) => tx,
      signAllTransactions: async (txs) => txs,
    } as import("@coral-xyz/anchor").Wallet,
    programId
  );

  const seedArr = Array.from(input.groupSeed);
  if (seedArr.length !== 32) {
    throw new Error("group seed must be 32 bytes");
  }
  const ix = await program.methods
    .initializeGroup(
      seedArr as number[],
      new BN(input.contributionAmount.toString()),
      new BN(input.collateralAmount.toString()),
      input.maxMembers,
      new BN(input.roundDurationSecs)
    )
    .accountsPartial({
      organizer: input.organizer,
      tokenMint: input.tokenMint,
      group: groupPda,
      vaultAuthority: vaultAuthorityPda,
      vault: vaultPda,
      member: memberPda,
      organizerAta,
      tokenProgram: TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
      rent: SYSVAR_RENT_PUBKEY,
    })
    .instruction();

  const transaction = new Transaction();
  if (createIx) transaction.add(createIx);
  transaction.add(ix);
  const { blockhash } = await input.connection.getLatestBlockhash("confirmed");
  transaction.recentBlockhash = blockhash;
  transaction.feePayer = input.organizer;

  return {
    transaction,
    groupPda,
    vaultPda,
    vaultAuthorityPda,
    memberPda,
    organizerAta,
    createAtaIx: createIx,
  };
}

export async function initializeGroup(
  connection: Connection,
  signer: WalletSigner,
  params: {
    groupSeed: Uint8Array | Buffer;
    contributionAmount: bigint | number;
    collateralAmount: bigint | number;
    maxMembers: number;
    roundDurationSecs: number;
    tokenMint: PublicKey;
  }
): Promise<SendResult> {
  const built = await buildInitializeGroupTransaction({
    connection,
    organizer: signer.publicKey,
    ...params,
  });
  const signature = await prepareAndSend(connection, signer, (tx) => {
    for (const ix of built.transaction.instructions) tx.add(ix);
  });
  return {
    signature,
    groupPda: built.groupPda.toBase58(),
    vaultPda: built.vaultPda.toBase58(),
  };
}

export async function joinGroup(
  connection: Connection,
  signer: WalletSigner,
  params: { groupPda: PublicKey; tokenMint: PublicKey }
): Promise<SendResult> {
  const programId = getKocokProgramId();
  const group = params.groupPda;
  const [memberPda] = findMemberPda(group, signer.publicKey, programId);
  const [vaultPda] = findVaultPda(group, programId);
  const { ata, createIx } = await ensureAtaIx(
    connection,
    params.tokenMint,
    signer.publicKey,
    signer.publicKey
  );
  const program = programFor(connection, signer);

  const signature = await prepareAndSend(connection, signer, async (tx) => {
    if (createIx) tx.add(createIx);
    tx.add(
      await program.methods
        .joinGroup()
        .accountsPartial({
          memberWallet: signer.publicKey,
          group,
          member: memberPda,
          tokenMint: params.tokenMint,
          memberAta: ata,
          vault: vaultPda,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .instruction()
    );
  });

  return {
    signature,
    groupPda: group.toBase58(),
    vaultPda: vaultPda.toBase58(),
  };
}

export async function startGroup(
  connection: Connection,
  signer: WalletSigner,
  params: { groupPda: PublicKey }
): Promise<SendResult> {
  const program = programFor(connection, signer);
  const [vaultPda] = findVaultPda(params.groupPda);
  const signature = await prepareAndSend(connection, signer, async (tx) => {
    tx.add(
      await program.methods
        .startGroup()
        .accountsPartial({
          organizer: signer.publicKey,
          group: params.groupPda,
          slotHashes: SYSVAR_SLOT_HASHES_PUBKEY,
        })
        .instruction()
    );
  });
  return {
    signature,
    groupPda: params.groupPda.toBase58(),
    vaultPda: vaultPda.toBase58(),
  };
}

export async function depositContribution(
  connection: Connection,
  signer: WalletSigner,
  params: { groupPda: PublicKey; tokenMint: PublicKey; round: number }
): Promise<SendResult> {
  const programId = getKocokProgramId();
  const [memberPda] = findMemberPda(
    params.groupPda,
    signer.publicKey,
    programId
  );
  const [contributionPda] = findContributionPda(
    params.groupPda,
    signer.publicKey,
    params.round,
    programId
  );
  const [vaultPda] = findVaultPda(params.groupPda, programId);
  const { ata, createIx } = await ensureAtaIx(
    connection,
    params.tokenMint,
    signer.publicKey,
    signer.publicKey
  );
  const program = programFor(connection, signer);

  const signature = await prepareAndSend(connection, signer, async (tx) => {
    if (createIx) tx.add(createIx);
    tx.add(
      await program.methods
        .depositContribution(params.round)
        .accountsPartial({
          memberWallet: signer.publicKey,
          group: params.groupPda,
          member: memberPda,
          contribution: contributionPda,
          tokenMint: params.tokenMint,
          memberAta: ata,
          vault: vaultPda,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .instruction()
    );
  });

  return {
    signature,
    groupPda: params.groupPda.toBase58(),
    vaultPda: vaultPda.toBase58(),
  };
}

export async function settleDraw(
  connection: Connection,
  signer: WalletSigner,
  params: { groupPda: PublicKey }
): Promise<SendResult> {
  const programId = getKocokProgramId();
  const program = programFor(connection, signer);
  const [vaultPda] = findVaultPda(params.groupPda, programId);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const groupAccount = await (program.account as any).arisanGroup.fetch(
    params.groupPda
  );
  const turnOrder = (groupAccount.turnOrder as PublicKey[]).map(
    (p) => new PublicKey(p)
  );
  const turnCursor = Number(groupAccount.turnCursor ?? 0);

  const memberPdas = turnOrder.map(
    (wallet) => findMemberPda(params.groupPda, wallet, programId)[0]
  );
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const memberAccounts = await (program.account as any).member.fetchMultiple(
    memberPdas
  );

  const members = new Map<string, { status: unknown; hasWon: boolean }>();
  for (let i = 0; i < turnOrder.length; i++) {
    const account = memberAccounts[i] as
      | { status: unknown; hasWon: boolean }
      | null;
    if (!account) continue;
    members.set(turnOrder[i].toBase58(), {
      status: account.status,
      hasWon: Boolean(account.hasWon),
    });
  }

  const { accounts } = buildSettleRemainingAccounts(
    params.groupPda,
    { turnOrder, turnCursor },
    members,
    programId
  );

  const signature = await prepareAndSend(connection, signer, async (tx) => {
    tx.add(
      await program.methods
        .settleDraw()
        .accountsPartial({
          settler: signer.publicKey,
          group: params.groupPda,
        })
        .remainingAccounts(accounts)
        .instruction()
    );
  });
  return {
    signature,
    groupPda: params.groupPda.toBase58(),
    vaultPda: vaultPda.toBase58(),
  };
}

export async function payoutWinner(
  connection: Connection,
  signer: WalletSigner,
  params: { groupPda: PublicKey; winner: PublicKey; tokenMint: PublicKey }
): Promise<SendResult> {
  const programId = getKocokProgramId();
  const [vaultAuthorityPda] = findVaultAuthorityPda(params.groupPda, programId);
  const [vaultPda] = findVaultPda(params.groupPda, programId);
  const [winnerMemberPda] = findMemberPda(
    params.groupPda,
    params.winner,
    programId
  );
  const { ata, createIx } = await ensureAtaIx(
    connection,
    params.tokenMint,
    params.winner,
    signer.publicKey
  );
  const program = programFor(connection, signer);

  const signature = await prepareAndSend(connection, signer, async (tx) => {
    if (createIx) tx.add(createIx);
    tx.add(
      await program.methods
        .payoutWinner()
        .accountsPartial({
          payer: signer.publicKey,
          group: params.groupPda,
          winner: params.winner,
          winnerMember: winnerMemberPda,
          vaultAuthority: vaultAuthorityPda,
          vault: vaultPda,
          tokenMint: params.tokenMint,
          winnerAta: ata,
          tokenProgram: TOKEN_PROGRAM_ID,
          associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        })
        .instruction()
    );
  });

  return {
    signature,
    groupPda: params.groupPda.toBase58(),
    vaultPda: vaultPda.toBase58(),
  };
}

export async function closeRound(
  connection: Connection,
  signer: WalletSigner,
  params: { groupPda: PublicKey }
): Promise<SendResult> {
  const program = programFor(connection, signer);
  const [vaultPda] = findVaultPda(params.groupPda);
  const signature = await prepareAndSend(connection, signer, async (tx) => {
    tx.add(
      await program.methods
        .closeRound()
        .accountsPartial({
          organizer: signer.publicKey,
          group: params.groupPda,
        })
        .instruction()
    );
  });
  return {
    signature,
    groupPda: params.groupPda.toBase58(),
    vaultPda: vaultPda.toBase58(),
  };
}

export function serializeUnsignedTransaction(tx: Transaction): string {
  return Buffer.from(
    tx.serialize({ requireAllSignatures: false, verifySignatures: false })
  ).toString("base64");
}
