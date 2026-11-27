import { Connection, PublicKey } from "@solana/web3.js";
import { getEnv } from "@/server/env";

let connection: Connection | null = null;

export function getConnection(): Connection {
  if (!connection) {
    const env = getEnv();
    connection = new Connection(env.SOLANA_RPC_URL, "confirmed");
  }
  return connection;
}

export function getUsdcMint(): PublicKey {
  return new PublicKey(getEnv().USDC_MINT);
}

export function getProgramId(): PublicKey | null {
  const id = getEnv().KOCOK_PROGRAM_ID?.trim();
  if (!id) return null;
  // Placeholder declare_id from undeployed program — treat as unset
  if (id.startsWith("KocoK1111")) return null;
  try {
    return new PublicKey(id);
  } catch {
    return null;
  }
}

export function explorerTxUrl(signature: string): string {
  const cluster = getEnv().SOLANA_CLUSTER;
  const q = cluster === "mainnet-beta" ? "" : `?cluster=${cluster}`;
  return `https://explorer.solana.com/tx/${signature}${q}`;
}
