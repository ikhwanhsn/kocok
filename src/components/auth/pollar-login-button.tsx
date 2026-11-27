"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Sparkles, Wallet } from "lucide-react";
import { toast } from "sonner";
import { usePollar } from "@pollar/react";
import type { PollarClient } from "@pollar/core";
import { Button } from "@/components/ui/button";
import {
  createPhantomWalletSigner,
  createPollarWalletSigner,
  encodeWalletSignature,
} from "@/lib/solana";
import { linkWallet, requestWalletNonce } from "@/services/auth/auth.api";
import { setActiveWalletSigner } from "@/services/blockchain/blockchain.api";
import { useAuthStore } from "@/store/auth-store";
import { ApiClientError } from "@/lib/api-client";
import { usePollarMounted } from "@/components/providers/pollar-provider";

function pollarDisplayName(client: PollarClient, fallbackAddress: string) {
  const profile = client.getUserProfile();
  if (profile) {
    const full = [profile.first_name, profile.last_name]
      .filter(Boolean)
      .join(" ")
      .trim();
    if (full) return full;
    if (profile.mail) return profile.mail;
  }
  return `Pollar ${fallbackAddress.slice(0, 4)}`;
}

async function waitForSolanaWallet(
  client: PollarClient,
  preferExternal: boolean,
  timeoutMs = 60_000
) {
  const started = Date.now();
  let authenticatedAt: number | null = null;
  while (Date.now() - started < timeoutMs) {
    const state = client.getAuthState();
    if (state.step === "authenticated") {
      authenticatedAt ??= Date.now();
      const sol = client.getWallets().find((w) => w.chain === "SOLANA");
      if (sol?.address) {
        if (!preferExternal || sol.custody === "external") {
          return sol;
        }
      }
      // Signed in but Pollar never provisioned a Solana wallet: the app's
      // Pollar dashboard has no Solana chain / wallet provisioning enabled.
      if (!preferExternal && Date.now() - authenticatedAt > 15_000) {
        throw new Error(
          "Login Pollar berhasil, tapi dompet Solana tidak dibuat. Aktifkan chain Solana & wallet provisioning di dashboard Pollar, atau gunakan opsi lain."
        );
      }
    }
    if (state.step === "error") {
      throw new Error(
        "Login Pollar gagal. Coba lagi atau gunakan opsi lain."
      );
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error("Waktu tunggu login Pollar habis.");
}

/**
 * Login CTAs: Google via Pollar (identity + managed USDC top-up) and external
 * Solana wallet for on-chain program actions.
 */
export function PollarLoginButton() {
  const mounted = usePollarMounted();

  if (!mounted) {
    return (
      <div className="space-y-3">
        <Button type="button" className="w-full" disabled>
          <Sparkles className="h-4 w-4" />
          Memuat Pollar...
        </Button>
        <Button type="button" variant="outline" className="w-full" disabled>
          <Wallet className="h-4 w-4" />
          Hubungkan dompet Solana
        </Button>
      </div>
    );
  }

  return <PollarLoginButtonReady />;
}

function PollarLoginButtonReady() {
  const router = useRouter();
  const setUser = useAuthStore((s) => s.setUser);
  const { login, isAuthenticated, wallets, verified, getClient } = usePollar();
  const [busy, setBusy] = useState<"google" | "solana" | null>(null);

  const solana = wallets.find((w) => w.chain === "SOLANA");
  const solanaAddress = solana?.address;
  const canLink = Boolean(isAuthenticated && verified && solanaAddress);

  const linkSolanaToKocok = async (address: string) => {
    const client = getClient();
    const signer = createPollarWalletSigner(client);
    setActiveWalletSigner(signer);
    const nonce = await requestWalletNonce(signer.publicKey.toBase58());
    const sigBytes = await signer.signMessage(
      new TextEncoder().encode(nonce.message)
    );
    const user = await linkWallet({
      walletAddress: signer.publicKey.toBase58(),
      signature: encodeWalletSignature(sigBytes),
      message: nonce.message,
      name: pollarDisplayName(client, address),
    });
    setUser(user);
    return user;
  };

  const onGoogle = async () => {
    setBusy("google");
    try {
      if (canLink && solana?.custody !== "external" && solanaAddress) {
        await linkSolanaToKocok(solanaAddress);
        toast.success("Masuk dengan Pollar berhasil.");
        router.push("/app");
        return;
      }
      login({ provider: "google" });
      const wallet = await waitForSolanaWallet(getClient(), false);
      await linkSolanaToKocok(wallet.address);
      toast.success("Masuk dengan Pollar berhasil.");
      router.push("/app");
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : error instanceof Error
            ? error.message
            : "Gagal masuk dengan Pollar."
      );
    } finally {
      setBusy(null);
    }
  };

  const onSolanaWallet = async () => {
    setBusy("solana");
    try {
      if (canLink && solana?.custody === "external" && solanaAddress) {
        await linkSolanaToKocok(solanaAddress);
        toast.success("Dompet Solana terhubung.");
        router.push("/app");
        return;
      }

      const adapters = getClient()
        .listWalletAdapters()
        .filter((a) => a.chain === "SOLANA");
      const preferred =
        adapters.find((a) => /phantom/i.test(String(a.id))) ??
        adapters.find((a) => /solflare/i.test(String(a.id))) ??
        adapters[0];

      if (preferred) {
        login({ provider: preferred.id });
        const wallet = await waitForSolanaWallet(getClient(), true);
        await linkSolanaToKocok(wallet.address);
        toast.success("Dompet Solana terhubung.");
        router.push("/app");
        return;
      }

      const signer = await createPhantomWalletSigner();
      setActiveWalletSigner(signer);
      const nonce = await requestWalletNonce(signer.publicKey.toBase58());
      const sigBytes = await signer.signMessage(
        new TextEncoder().encode(nonce.message)
      );
      const user = await linkWallet({
        walletAddress: signer.publicKey.toBase58(),
        signature: encodeWalletSignature(sigBytes),
        message: nonce.message,
        name: `Wallet ${signer.publicKey.toBase58().slice(0, 4)}`,
      });
      setUser(user);
      toast.success("Dompet Solana terhubung.");
      router.push("/app");
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : error instanceof Error
            ? error.message
            : "Gagal menghubungkan dompet Solana."
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-3">
      <Button
        type="button"
        className="w-full"
        onClick={() => void onGoogle()}
        disabled={busy !== null}
      >
        {busy === "google" ? (
          <Loader2 className="animate-spin" />
        ) : (
          <Sparkles className="h-4 w-4" />
        )}
        {busy === "google"
          ? "Menunggu Pollar..."
          : canLink && solana?.custody !== "external"
            ? "Tautkan akun Pollar & masuk"
            : "Masuk dengan Google (Pollar)"}
      </Button>
      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={() => void onSolanaWallet()}
        disabled={busy !== null}
      >
        {busy === "solana" ? (
          <Loader2 className="animate-spin" />
        ) : (
          <Wallet className="h-4 w-4" />
        )}
        {busy === "solana"
          ? "Menunggu dompet..."
          : canLink && solana?.custody === "external"
            ? "Tautkan dompet & masuk"
            : "Hubungkan dompet Solana"}
      </Button>
    </div>
  );
}

/** Fallback when Pollar publishable key is missing. */
export function PollarLoginUnavailable() {
  return (
    <div className="space-y-3">
      <Button type="button" className="w-full" disabled>
        <Sparkles className="h-4 w-4" />
        Pollar belum dikonfigurasi
      </Button>
      <Button type="button" variant="outline" className="w-full" disabled>
        <Wallet className="h-4 w-4" />
        Hubungkan dompet Solana
      </Button>
    </div>
  );
}
