"use client";

import { useMemo, useState } from "react";
import { Loader2, ArrowUpRight } from "lucide-react";
import { toast } from "sonner";
import { usePollar } from "@pollar/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePollarMounted } from "@/components/providers/pollar-provider";
import { getClientUsdcMint } from "@/lib/solana";
import { getActiveWalletSigner } from "@/services/blockchain/blockchain.api";

const USDC_DECIMALS = 6;

function usdcToBaseUnits(amount: string): string | null {
  const trimmed = amount.trim();
  if (!/^\d+(\.\d{1,6})?$/.test(trimmed)) return null;
  const [whole, frac = ""] = trimmed.split(".");
  const padded = (frac + "0".repeat(USDC_DECIMALS)).slice(0, USDC_DECIMALS);
  const raw = `${whole}${padded}`.replace(/^0+(?=\d)/, "");
  return raw || "0";
}

/**
 * Top up USDC from the managed Pollar wallet to a linked external Solana wallet
 * via `sendPayment` (sponsored SPL transfer).
 */
export function UsdcTopUpPanel({
  defaultDestination,
}: {
  defaultDestination?: string;
}) {
  const mounted = usePollarMounted();
  if (!mounted) {
    return (
      <p className="text-xs text-muted">
        Pollar belum siap — top-up USDC memerlukan sesi Pollar managed.
      </p>
    );
  }
  return <UsdcTopUpPanelReady defaultDestination={defaultDestination} />;
}

function UsdcTopUpPanelReady({
  defaultDestination,
}: {
  defaultDestination?: string;
}) {
  const { isAuthenticated, wallets, sendPayment, getClient } = usePollar();
  // Source is always the Pollar managed wallet; destination defaults to the
  // linked external signing wallet (`user.walletAddress`).
  const managed = wallets.find(
    (w) => w.chain === "SOLANA" && w.custody !== "external"
  );
  const externalPrefill = useMemo(() => {
    if (defaultDestination && defaultDestination.length >= 32) {
      return defaultDestination;
    }
    const active = getActiveWalletSigner();
    if (
      active &&
      active.canSignProgramTx !== false &&
      active.provider !== "pollar"
    ) {
      return active.publicKey.toBase58();
    }
    return "";
  }, [defaultDestination]);

  const [destination, setDestination] = useState(externalPrefill);
  const [amount, setAmount] = useState("10");
  const [busy, setBusy] = useState(false);

  const mint = useMemo(() => {
    try {
      return (
        process.env.NEXT_PUBLIC_USDC_MINT?.trim() ||
        getClientUsdcMint().toBase58()
      );
    } catch {
      return process.env.NEXT_PUBLIC_USDC_MINT?.trim() || "";
    }
  }, []);

  const onTopUp = async () => {
    if (!isAuthenticated || !managed?.address) {
      toast.error("Login Pollar (Google) dulu untuk top-up dari dompet managed.");
      return;
    }
    const dest = destination.trim();
    if (dest.length < 32) {
      toast.error("Masukkan alamat dompet Solana eksternal tujuan.");
      return;
    }
    if (dest === managed.address) {
      toast.error("Tujuan harus dompet eksternal, bukan dompet Pollar managed.");
      return;
    }
    const baseUnits = usdcToBaseUnits(amount);
    if (!baseUnits || baseUnits === "0") {
      toast.error("Jumlah USDC tidak valid.");
      return;
    }
    if (!mint) {
      toast.error("NEXT_PUBLIC_USDC_MINT belum dikonfigurasi.");
      return;
    }

    setBusy(true);
    try {
      // Prefer hook sendPayment; fall back to client if needed.
      const outcome =
        typeof sendPayment === "function"
          ? await sendPayment({
              chain: "SOLANA",
              destination: dest,
              amount: baseUnits,
              mint,
            })
          : await getClient().sendPayment({
              chain: "SOLANA",
              destination: dest,
              amount: baseUnits,
              mint,
            });

      if (outcome.status === "success" || outcome.status === "pending") {
        toast.success("Top-up USDC dikirim.", {
          description: outcome.hash
            ? `Tx: ${outcome.hash.slice(0, 12)}…`
            : undefined,
        });
      } else if (outcome.status === "error") {
        toast.error(
          outcome.message ||
            outcome.details ||
            "Top-up USDC gagal."
        );
      } else {
        toast.message("Top-up menunggu konfirmasi.");
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Top-up USDC gagal."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-border bg-[#F8F8F4] p-4">
      <div>
        <p className="text-sm font-medium">Top up USDC</p>
        <p className="text-xs text-muted">
          Kirim USDC dari dompet Pollar managed ke Phantom/Solflare (gas
          transfer SPL disponsori).
        </p>
      </div>
      {managed?.address ? (
        <p className="font-mono text-[11px] text-muted">
          Sumber: {managed.address.slice(0, 6)}…{managed.address.slice(-6)}
        </p>
      ) : (
        <p className="text-xs text-warning">
          Belum ada sesi Pollar managed — masuk dengan Google (Pollar) dulu.
        </p>
      )}
      <div className="space-y-2">
        <Label htmlFor="topup-dest">Dompet eksternal tujuan</Label>
        <Input
          id="topup-dest"
          value={destination}
          onChange={(e) => setDestination(e.target.value)}
          placeholder="Alamat Solana Phantom/Solflare"
          className="font-mono text-xs"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="topup-amount">Jumlah USDC</Label>
        <Input
          id="topup-amount"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="10"
        />
      </div>
      <Button
        type="button"
        onClick={() => void onTopUp()}
        disabled={busy || !managed?.address}
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <ArrowUpRight className="h-4 w-4" />
        )}
        Top up USDC
      </Button>
    </div>
  );
}
