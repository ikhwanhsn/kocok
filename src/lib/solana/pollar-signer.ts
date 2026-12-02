import {
  PublicKey,
  Transaction,
  VersionedTransaction,
} from "@solana/web3.js";
import type { PollarClient, WalletInfo } from "@pollar/core";
import bs58 from "bs58";
import type { WalletSigner } from "./wallet-signer";
import { t } from "@/i18n";

export const POLLAR_MANAGED_CANNOT_SIGN_PROGRAM_TX =
  "POLLAR_MANAGED_CANNOT_SIGN_PROGRAM_TX" as const;

export class PollarManagedCannotSignError extends Error {
  readonly code = POLLAR_MANAGED_CANNOT_SIGN_PROGRAM_TX;

  constructor(
    message = t("The managed Pollar wallet can't sign program transactions. Connect Phantom/Solflare.", "Dompet Pollar managed tidak dapat menandatangani transaksi program. Hubungkan Phantom/Solflare.")
  ) {
    super(message);
    this.name = "PollarManagedCannotSignError";
  }
}

function solanaWallet(client: PollarClient): WalletInfo {
  const wallets = client.getWallets();
  const sol = wallets.find((w) => w.chain === "SOLANA");
  if (!sol?.address) {
    throw new Error(
      t("The Pollar Solana wallet isn't ready. Enable Solana in the Pollar dashboard.", "Dompet Solana Pollar belum siap. Aktifkan Solana di dashboard Pollar.")
    );
  }
  return sol;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

function pollarAccessToken(client: PollarClient): string | null {
  const state = client.getAuthState();
  if (state.step !== "authenticated") return null;
  return state.session.token.accessToken || null;
}

function throwManagedCannotSign(): never {
  throw new PollarManagedCannotSignError();
}

/**
 * True when the signer can approve arbitrary Anchor / program transactions.
 * Phantom (and Pollar external SIWS) can; Pollar managed (Google/email) cannot.
 */
export function isProgramSigner(
  signer: WalletSigner | null | undefined
): signer is WalletSigner {
  if (!signer) return false;
  if (signer.canSignProgramTx === false) return false;
  if (signer.canSignProgramTx === true) return true;
  // Phantom / unknown external wallets default to program-capable.
  return signer.provider !== "pollar";
}

/**
 * Pollar-backed WalletSigner.
 * Docs (@pollar/core 0.12): `signSolanaTransaction` only for EXTERNAL Solana
 * wallets (Phantom/Solflare SIWS). Managed (Google/email) wallets use
 * `sendPayment({ chain: 'SOLANA', ... })` for sponsored SPL transfers only.
 */
export function createPollarWalletSigner(client: PollarClient): WalletSigner {
  const wallet = solanaWallet(client);
  const publicKey = new PublicKey(wallet.address);
  const canSignProgramTx = wallet.custody === "external";

  return {
    provider: "pollar",
    publicKey,
    canSignProgramTx,
    async signTransaction(tx) {
      if (!canSignProgramTx) {
        throwManagedCannotSign();
      }
      try {
        const serialized =
          tx instanceof VersionedTransaction
            ? tx.serialize()
            : tx.serialize({
                requireAllSignatures: false,
                verifySignatures: false,
              });
        const signedB64 = await client.signSolanaTransaction(
          bytesToBase64(serialized)
        );
        const signedBytes = base64ToBytes(signedB64);
        if (tx instanceof VersionedTransaction) {
          return VersionedTransaction.deserialize(signedBytes) as typeof tx;
        }
        return Transaction.from(signedBytes) as typeof tx;
      } catch (error) {
        if (
          error instanceof PollarManagedCannotSignError ||
          (error instanceof Error &&
            "code" in error &&
            (error as { code?: string }).code ===
              POLLAR_MANAGED_CANNOT_SIGN_PROGRAM_TX)
        ) {
          throw error;
        }
        const msg =
          error instanceof Error ? error.message : t("Pollar signTransaction failed", "Pollar signTransaction gagal");
        throw new Error(
          `${msg}. Gunakan Phantom/Solflare (SIWS via Pollar) untuk transaksi program.`
        );
      }
    },
    async signAllTransactions(txs) {
      if (!canSignProgramTx) {
        throwManagedCannotSign();
      }
      const out = [];
      for (const tx of txs) {
        out.push(await this.signTransaction(tx));
      }
      return out;
    },
    async signMessage(message) {
      // External browser wallet connected alongside Pollar (SIWS).
      if (
        wallet.custody === "external" &&
        typeof window !== "undefined" &&
        window.solana?.signMessage
      ) {
        const signed = await window.solana.signMessage(message, "utf8");
        return signed.signature;
      }

      // Managed / co-signed Pollar wallet: no ed25519 signMessage — attest
      // server-side after proving the Pollar session owns this Solana address.
      const accessToken = pollarAccessToken(client);
      if (!accessToken) {
        throw new Error(
          t("No Pollar session found. Sign in with Pollar before linking a wallet.", "Sesi Pollar tidak ditemukan. Login Pollar dulu sebelum menautkan dompet.")
        );
      }
      const text = new TextDecoder().decode(message);
      const res = await fetch("/api/auth/wallet/pollar-attest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          walletAddress: publicKey.toBase58(),
          message: text,
          accessToken,
        }),
      });
      const payload = (await res.json()) as {
        data?: { signature: string };
        error?: { message?: string };
      };
      if (!res.ok || !payload.data?.signature) {
        throw new Error(
          payload.error?.message ??
            t("Couldn't sign the message with Pollar (set POLLAR_SECRET_KEY).", "Gagal menandatangani pesan dengan Pollar (atur POLLAR_SECRET_KEY).")
        );
      }
      return new TextEncoder().encode(payload.data.signature);
    },
    async disconnect() {
      client.logout();
    },
  };
}

/** Encode attestation / ed25519 signature bytes for the wallet-link API. */
export function encodeWalletSignature(bytes: Uint8Array): string {
  const asText = new TextDecoder().decode(bytes);
  if (asText.startsWith("pollar.")) return asText;
  return bs58.encode(bytes);
}
