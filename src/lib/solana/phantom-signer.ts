import { PublicKey, Transaction, VersionedTransaction } from "@solana/web3.js";
import type { WalletSigner } from "./wallet-signer";
import { t } from "@/i18n";

type PhantomProvider = {
  isPhantom?: boolean;
  publicKey?: { toBytes(): Uint8Array; toString(): string };
  connect(): Promise<{ publicKey: { toBytes(): Uint8Array; toString(): string } }>;
  disconnect(): Promise<void>;
  signMessage(message: Uint8Array, display?: string): Promise<{ signature: Uint8Array }>;
  signTransaction?<T extends Transaction | VersionedTransaction>(tx: T): Promise<T>;
  signAllTransactions?<T extends Transaction | VersionedTransaction>(
    txs: T[]
  ): Promise<T[]>;
};

function getPhantom(): PhantomProvider {
  if (typeof window === "undefined" || !window.solana) {
    throw new Error("Install Phantom (atau wallet Solana) untuk melanjutkan.");
  }
  return window.solana as PhantomProvider;
}

export async function createPhantomWalletSigner(): Promise<WalletSigner> {
  const phantom = getPhantom();
  const resp = await phantom.connect();
  const publicKey = new PublicKey(resp.publicKey.toString());

  return {
    provider: "phantom",
    publicKey,
    canSignProgramTx: true,
    async signTransaction(tx) {
      if (!phantom.signTransaction) {
        throw new Error(t("This wallet doesn't support signTransaction.", "Wallet tidak mendukung signTransaction."));
      }
      return phantom.signTransaction(tx);
    },
    async signAllTransactions(txs) {
      if (phantom.signAllTransactions) {
        return phantom.signAllTransactions(txs);
      }
      if (!phantom.signTransaction) {
        throw new Error(t("This wallet doesn't support signTransaction.", "Wallet tidak mendukung signTransaction."));
      }
      const out = [];
      for (const tx of txs) {
        out.push(await phantom.signTransaction(tx));
      }
      return out;
    },
    async signMessage(message) {
      const signed = await phantom.signMessage(message, "utf8");
      return signed.signature;
    },
    async disconnect() {
      await phantom.disconnect?.();
    },
  };
}
