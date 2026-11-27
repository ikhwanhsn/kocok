import type { Wallet } from "@coral-xyz/anchor";
import type { PublicKey, Transaction, VersionedTransaction } from "@solana/web3.js";

/**
 * Browser wallet abstraction for KOCOK Anchor flows.
 * Compatible with Anchor's Wallet shape, plus `signMessage` for wallet-link.
 */
export interface WalletSigner {
  readonly publicKey: PublicKey;
  /** Human-readable provider id (`pollar` | `phantom` | …). */
  readonly provider: string;
  /**
   * Whether this signer can approve arbitrary program / Anchor transactions.
   * Pollar managed (Google/email) wallets set this to `false`.
   */
  readonly canSignProgramTx?: boolean;
  signTransaction<T extends Transaction | VersionedTransaction>(
    tx: T
  ): Promise<T>;
  signAllTransactions<T extends Transaction | VersionedTransaction>(
    txs: T[]
  ): Promise<T[]>;
  signMessage(message: Uint8Array): Promise<Uint8Array>;
  disconnect?(): Promise<void>;
}

/** Adapt WalletSigner to Anchor's Wallet interface. */
export function toAnchorWallet(signer: WalletSigner): Wallet {
  return {
    publicKey: signer.publicKey,
    signTransaction: <T extends Transaction | VersionedTransaction>(tx: T) =>
      signer.signTransaction(tx),
    signAllTransactions: <T extends Transaction | VersionedTransaction>(
      txs: T[]
    ) => signer.signAllTransactions(txs),
  } as Wallet;
}
