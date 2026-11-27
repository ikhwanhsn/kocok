import { Connection, PublicKey } from "@solana/web3.js";
import { getProgram, getKocokProgramId, readOnlyWallet } from "./program";

let clientConnection: Connection | null = null;

export function getClientConnection(): Connection {
  if (!clientConnection) {
    const url =
      process.env.NEXT_PUBLIC_SOLANA_RPC_URL?.trim() ||
      (process.env.NEXT_PUBLIC_SOLANA_CLUSTER === "mainnet-beta"
        ? "https://api.mainnet-beta.solana.com"
        : "https://api.devnet.solana.com");
    clientConnection = new Connection(url, "confirmed");
  }
  return clientConnection;
}

export function getClientUsdcMint(): PublicKey {
  const mint =
    process.env.NEXT_PUBLIC_USDC_MINT?.trim() ||
    "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";
  return new PublicKey(mint);
}

export function explorerTxUrl(signature: string): string {
  const cluster = process.env.NEXT_PUBLIC_SOLANA_CLUSTER ?? "devnet";
  const q = cluster === "mainnet-beta" ? "" : `?cluster=${cluster}`;
  return `https://explorer.solana.com/tx/${signature}${q}`;
}

export type OnChainGroupStatus =
  | "open"
  | "active"
  | "completed"
  | "cancelledRefundable"
  | "unknown";

export type OnChainRoundStatus =
  | "open"
  | "collecting"
  | "contributionsComplete"
  | "drawSettled"
  | "payoutCompleted"
  | "completed"
  | "unknown";

export type OnChainArisanGroup = {
  organizer: string;
  contributionAmount: string;
  collateralAmount: string;
  tokenMint: string;
  maxMembers: number;
  memberCount: number;
  currentRound: number;
  totalRounds: number;
  status: OnChainGroupStatus;
  roundStatus: OnChainRoundStatus;
  paidCount: number;
  expectedPayers: number;
  winner: string;
  roundDeadline: number;
  turnOrder: string[];
  turnCursor: number;
};

function enumKey(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "object") {
    const keys = Object.keys(value as object);
    return keys[0] ?? "";
  }
  return String(value);
}

function mapGroupStatus(raw: unknown): OnChainGroupStatus {
  const key = enumKey(raw);
  switch (key) {
    case "open":
    case "Open":
      return "open";
    case "active":
    case "Active":
      return "active";
    case "completed":
    case "Completed":
      return "completed";
    case "cancelledRefundable":
    case "CancelledRefundable":
      return "cancelledRefundable";
    default:
      return "unknown";
  }
}

function mapRoundStatus(raw: unknown): OnChainRoundStatus {
  const key = enumKey(raw);
  switch (key) {
    case "open":
    case "Open":
      return "open";
    case "collecting":
    case "Collecting":
      return "collecting";
    case "contributionsComplete":
    case "ContributionsComplete":
      return "contributionsComplete";
    case "drawSettled":
    case "DrawSettled":
      return "drawSettled";
    case "payoutCompleted":
    case "PayoutCompleted":
      return "payoutCompleted";
    case "completed":
    case "Completed":
      return "completed";
    default:
      return "unknown";
  }
}

function asBnString(value: unknown): string {
  if (typeof value === "bigint") return value.toString();
  if (typeof value === "number") return Math.trunc(value).toString();
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && "toString" in value) {
    return (value as { toString(): string }).toString();
  }
  return "0";
}

function asPubkey(value: unknown): string {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (value instanceof PublicKey) return value.toBase58();
  if (typeof value === "object" && value !== null && "toBase58" in value) {
    return (value as PublicKey).toBase58();
  }
  return String(value);
}

/** Fetch on-chain ArisanGroup account via Anchor. */
export async function fetchOnChainArisanGroup(
  groupPda: string | PublicKey
): Promise<OnChainArisanGroup | null> {
  const pda =
    typeof groupPda === "string" ? new PublicKey(groupPda) : groupPda;
  const connection = getClientConnection();
  const program = getProgram(connection, readOnlyWallet(), getKocokProgramId());
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const account = await (program.account as any).arisanGroup.fetch(pda);
    const turnOrder = Array.isArray(account.turnOrder)
      ? account.turnOrder.map((p: unknown) => asPubkey(p))
      : [];
    return {
      organizer: asPubkey(account.organizer),
      contributionAmount: asBnString(account.contributionAmount),
      collateralAmount: asBnString(account.collateralAmount),
      tokenMint: asPubkey(account.tokenMint),
      maxMembers: Number(account.maxMembers),
      memberCount: Number(account.memberCount),
      currentRound: Number(account.currentRound),
      totalRounds: Number(account.totalRounds),
      status: mapGroupStatus(account.status),
      roundStatus: mapRoundStatus(account.roundStatus),
      paidCount: Number(account.paidCount),
      expectedPayers: Number(account.expectedPayers ?? account.paidCount),
      winner: asPubkey(account.winner),
      roundDeadline: Number(asBnString(account.roundDeadline)),
      turnOrder,
      turnCursor: Number(account.turnCursor ?? 0),
    };
  } catch {
    return null;
  }
}

export function roundDurationSecsFromFrequency(frequency: string): number {
  switch (frequency) {
    case "mingguan":
      return 7 * 24 * 3600;
    case "dua-mingguan":
      return 14 * 24 * 3600;
    default:
      return 30 * 24 * 3600;
  }
}
