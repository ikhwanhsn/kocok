import { BorshCoder, EventParser, type Idl } from "@coral-xyz/anchor";
import { PublicKey } from "@solana/web3.js";
import { KOCOK_IDL } from "@/lib/solana/program";
import { badRequest, notFound } from "@/server/http/errors";
import { getConnection, getProgramId } from "./connection";

export type ParsedKocokEvent<T = Record<string, unknown>> = {
  name: string;
  data: T;
};

export function requireProgramId(): PublicKey {
  const programId = getProgramId();
  if (!programId) {
    throw badRequest(
      "KOCOK_PROGRAM_ID belum dikonfigurasi. Set program id setelah deploy."
    );
  }
  return programId;
}

export async function fetchConfirmedTransaction(signature: string) {
  const connection = getConnection();
  const tx = await connection.getTransaction(signature, {
    commitment: "confirmed",
    maxSupportedTransactionVersion: 0,
  });
  if (!tx) throw notFound("Transaksi tidak ditemukan di Solana");
  if (tx.meta?.err) {
    throw badRequest("Transaksi on-chain gagal", tx.meta.err);
  }
  return tx;
}

function accountKeysOf(tx: Awaited<ReturnType<typeof fetchConfirmedTransaction>>) {
  const versioned = tx.transaction.message as {
    getAccountKeys?: () => { staticAccountKeys: PublicKey[] };
    accountKeys?: PublicKey[];
  };
  if (typeof versioned.getAccountKeys === "function") {
    return versioned.getAccountKeys().staticAccountKeys.map((k) => k.toBase58());
  }
  return (versioned.accountKeys ?? []).map((k) => k.toBase58());
}

function assertInvokesProgram(
  tx: Awaited<ReturnType<typeof fetchConfirmedTransaction>>,
  programId: PublicKey
) {
  const keys = accountKeysOf(tx);
  if (!keys.includes(programId.toBase58())) {
    throw badRequest("Transaksi tidak melibatkan program KOCOK");
  }
}

function assertSignedByWallet(
  tx: Awaited<ReturnType<typeof fetchConfirmedTransaction>>,
  wallet: string
) {
  const message = tx.transaction.message as {
    getAccountKeys?: () => {
      staticAccountKeys: PublicKey[];
    };
    accountKeys?: PublicKey[];
    header?: { numRequiredSignatures: number };
    staticAccountKeys?: PublicKey[];
  };

  let keys: PublicKey[] = [];
  let numSigs = 1;
  if (typeof message.getAccountKeys === "function") {
    keys = message.getAccountKeys().staticAccountKeys;
    numSigs =
      (tx.transaction.message as { header?: { numRequiredSignatures: number } })
        .header?.numRequiredSignatures ?? 1;
  } else if (message.accountKeys) {
    keys = message.accountKeys;
    numSigs = message.header?.numRequiredSignatures ?? 1;
  }

  const signers = keys.slice(0, numSigs).map((k) => k.toBase58());
  if (!signers.includes(wallet)) {
    throw badRequest("Transaksi tidak ditandatangani oleh dompet anggota yang terhubung");
  }
}

export function parseKocokEventsFromLogs(
  logs: string[] | null | undefined,
  programId: PublicKey = requireProgramId()
): ParsedKocokEvent[] {
  if (!logs?.length) return [];
  const coder = new BorshCoder(KOCOK_IDL as Idl);
  const parser = new EventParser(programId, coder);
  const out: ParsedKocokEvent[] = [];
  for (const event of parser.parseLogs(logs)) {
    out.push({
      name: event.name,
      data: event.data as Record<string, unknown>,
    });
  }
  return out;
}

function pkStr(value: unknown): string {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (value instanceof PublicKey) return value.toBase58();
  if (typeof value === "object" && value !== null && "toBase58" in value) {
    return (value as PublicKey).toBase58();
  }
  return String(value);
}

function asBnString(value: unknown): string {
  if (typeof value === "bigint") return value.toString();
  if (typeof value === "number") return Math.trunc(value).toString();
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && "toString" in value) {
    return (value as { toString(): string }).toString();
  }
  return "";
}

export function findEvent<T extends Record<string, unknown>>(
  events: ParsedKocokEvent[],
  name: string
): ParsedKocokEvent<T> | undefined {
  return events.find((e) => e.name === name) as ParsedKocokEvent<T> | undefined;
}

export type ContributionDepositedEvent = {
  group: PublicKey | string;
  member: PublicKey | string;
  round: number;
  amount: unknown;
  paidCount?: number;
  paid_count?: number;
};

/**
 * Verify a contribution deposit tx against program + ContributionDeposited event.
 */
export async function verifyContributionTransaction(input: {
  signature: string;
  memberWallet: string;
  groupPda: string;
  round: number;
  /** Expected amount (group.contributionAmount). Compared with event amount. */
  minAmount: bigint;
  expectedMint?: string;
}) {
  const programId = requireProgramId();
  const tx = await fetchConfirmedTransaction(input.signature);
  assertInvokesProgram(tx, programId);
  assertSignedByWallet(tx, input.memberWallet);

  const events = parseKocokEventsFromLogs(tx.meta?.logMessages, programId);
  const deposited = findEvent<ContributionDepositedEvent>(
    events,
    "ContributionDeposited"
  );
  if (!deposited) {
    throw badRequest("Event ContributionDeposited tidak ditemukan di log transaksi");
  }

  const data = deposited.data;
  const eventGroup = pkStr(data.group);
  const eventMember = pkStr(data.member);
  const eventRound = Number(data.round);
  const eventAmount = BigInt(asBnString(data.amount));

  if (eventGroup !== input.groupPda) {
    throw badRequest("Group PDA pada event tidak cocok");
  }
  if (eventMember !== input.memberWallet) {
    throw badRequest("Member pada event tidak cocok dengan dompet terhubung");
  }
  if (eventRound !== input.round) {
    throw badRequest("Round pada event tidak cocok");
  }
  if (eventAmount !== input.minAmount) {
    throw badRequest(
      `Jumlah kontribusi on-chain (${eventAmount}) tidak sama dengan iuran grup (${input.minAmount})`
    );
  }

  return {
    signature: input.signature,
    slot: BigInt(tx.slot),
    event: {
      group: eventGroup,
      member: eventMember,
      round: eventRound,
      amount: eventAmount.toString(),
    },
    verified: true as const,
  };
}

export type MemberJoinedEvent = {
  group: PublicKey | string;
  member: PublicKey | string;
  member_count?: number;
  memberCount?: number;
};

/**
 * Verify a join_group tx against program + MemberJoined event.
 */
export async function verifyMemberJoinedTransaction(input: {
  signature: string;
  memberWallet: string;
  groupPda: string;
}) {
  const programId = requireProgramId();
  const tx = await fetchConfirmedTransaction(input.signature);
  assertInvokesProgram(tx, programId);
  assertSignedByWallet(tx, input.memberWallet);

  const events = parseKocokEventsFromLogs(tx.meta?.logMessages, programId);
  const joined = findEvent<MemberJoinedEvent>(events, "MemberJoined");
  if (!joined) {
    throw badRequest("Event MemberJoined tidak ditemukan di log transaksi");
  }

  const data = joined.data;
  const eventGroup = pkStr(data.group);
  const eventMember = pkStr(data.member);
  const memberCount = Number(data.memberCount ?? data.member_count ?? 0);

  if (eventGroup !== input.groupPda) {
    throw badRequest("Group PDA pada event MemberJoined tidak cocok");
  }
  if (eventMember !== input.memberWallet) {
    throw badRequest("Member pada event MemberJoined tidak cocok dengan dompet terhubung");
  }

  return {
    signature: input.signature,
    slot: BigInt(tx.slot),
    event: {
      group: eventGroup,
      member: eventMember,
      memberCount,
    },
    verified: true as const,
  };
}

export type GroupStartedEvent = {
  group: PublicKey | string;
  total_rounds?: number;
  totalRounds?: number;
  round_deadline?: unknown;
  roundDeadline?: unknown;
  turn_order?: Array<PublicKey | string>;
  turnOrder?: Array<PublicKey | string>;
};

export async function verifyGroupStartedTransaction(input: {
  signature: string;
  organizerWallet: string;
  groupPda: string;
}) {
  const programId = requireProgramId();
  const tx = await fetchConfirmedTransaction(input.signature);
  assertInvokesProgram(tx, programId);
  assertSignedByWallet(tx, input.organizerWallet);

  const events = parseKocokEventsFromLogs(tx.meta?.logMessages, programId);
  const started = findEvent<GroupStartedEvent>(events, "GroupStarted");
  if (!started) {
    throw badRequest("Event GroupStarted tidak ditemukan di log transaksi");
  }

  const data = started.data;
  const eventGroup = pkStr(data.group);
  if (eventGroup !== input.groupPda) {
    throw badRequest("Group PDA pada event GroupStarted tidak cocok");
  }

  const turnOrderRaw = data.turnOrder ?? data.turn_order ?? [];
  const turnOrder = turnOrderRaw.map((p) => pkStr(p));
  const totalRounds = Number(data.totalRounds ?? data.total_rounds ?? turnOrder.length);
  const roundDeadline = Number(
    asBnString(data.roundDeadline ?? data.round_deadline)
  );

  return {
    signature: input.signature,
    slot: BigInt(tx.slot),
    totalRounds,
    roundDeadline,
    turnOrder,
    verified: true as const,
  };
}

export type RoundClosedEvent = {
  group: PublicKey | string;
  round: number;
  group_status?: number;
  groupStatus?: number;
  round_deadline?: unknown;
  roundDeadline?: unknown;
};

export async function verifyRoundClosedTransaction(input: {
  signature: string;
  organizerWallet: string;
  groupPda: string;
}) {
  const programId = requireProgramId();
  const tx = await fetchConfirmedTransaction(input.signature);
  assertInvokesProgram(tx, programId);
  assertSignedByWallet(tx, input.organizerWallet);

  const events = parseKocokEventsFromLogs(tx.meta?.logMessages, programId);
  const closed = findEvent<RoundClosedEvent>(events, "RoundClosed");
  if (!closed) {
    throw badRequest("Event RoundClosed tidak ditemukan di log transaksi");
  }

  const data = closed.data;
  const eventGroup = pkStr(data.group);
  if (eventGroup !== input.groupPda) {
    throw badRequest("Group PDA pada event RoundClosed tidak cocok");
  }

  const round = Number(data.round);
  const groupStatus = Number(data.groupStatus ?? data.group_status ?? 0);
  const roundDeadline = Number(
    asBnString(data.roundDeadline ?? data.round_deadline)
  );

  return {
    signature: input.signature,
    slot: BigInt(tx.slot),
    round,
    groupStatus,
    roundDeadline,
    /** On-chain GroupStatus::Completed discriminant */
    completed: groupStatus === 2,
    verified: true as const,
  };
}

export type DrawSettledEvent = {
  group: PublicKey | string;
  round: number;
  winner: PublicKey | string;
};

export async function verifyDrawSettledTransaction(input: {
  signature: string;
  signerWallet: string;
  groupPda: string;
  round: number;
}) {
  const programId = requireProgramId();
  const tx = await fetchConfirmedTransaction(input.signature);
  assertInvokesProgram(tx, programId);
  assertSignedByWallet(tx, input.signerWallet);

  const events = parseKocokEventsFromLogs(tx.meta?.logMessages, programId);
  const settled = findEvent<DrawSettledEvent>(events, "DrawSettled");
  if (!settled) {
    throw badRequest("Event DrawSettled tidak ditemukan di log transaksi");
  }

  const eventGroup = pkStr(settled.data.group);
  const eventWinner = pkStr(settled.data.winner);
  const eventRound = Number(settled.data.round);

  if (eventGroup !== input.groupPda) {
    throw badRequest("Group PDA pada event DrawSettled tidak cocok");
  }
  if (eventRound !== input.round) {
    throw badRequest("Round pada event DrawSettled tidak cocok");
  }

  return {
    signature: input.signature,
    slot: BigInt(tx.slot),
    winner: eventWinner,
    round: eventRound,
    verified: true as const,
  };
}

export type PayoutCompletedEvent = {
  group: PublicKey | string;
  round: number;
  winner: PublicKey | string;
  amount: unknown;
};

export async function verifyPayoutCompletedTransaction(input: {
  signature: string;
  signerWallet: string;
  groupPda: string;
  round: number;
  expectedWinner?: string;
}) {
  const programId = requireProgramId();
  const tx = await fetchConfirmedTransaction(input.signature);
  assertInvokesProgram(tx, programId);
  assertSignedByWallet(tx, input.signerWallet);

  const events = parseKocokEventsFromLogs(tx.meta?.logMessages, programId);
  const payout = findEvent<PayoutCompletedEvent>(events, "PayoutCompleted");
  if (!payout) {
    throw badRequest("Event PayoutCompleted tidak ditemukan di log transaksi");
  }

  const eventGroup = pkStr(payout.data.group);
  const eventWinner = pkStr(payout.data.winner);
  const eventRound = Number(payout.data.round);
  const eventAmount = asBnString(payout.data.amount);

  if (eventGroup !== input.groupPda) {
    throw badRequest("Group PDA pada event PayoutCompleted tidak cocok");
  }
  if (eventRound !== input.round) {
    throw badRequest("Round pada event PayoutCompleted tidak cocok");
  }
  if (input.expectedWinner && eventWinner !== input.expectedWinner) {
    throw badRequest("Winner pada event PayoutCompleted tidak cocok");
  }

  return {
    signature: input.signature,
    slot: BigInt(tx.slot),
    winner: eventWinner,
    amount: eventAmount,
    round: eventRound,
    verified: true as const,
  };
}
