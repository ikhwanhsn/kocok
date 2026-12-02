"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { usePollarMounted } from "@/components/providers/pollar-provider";
import {
  createPhantomWalletSigner,
  linkProgramSignerToAccount,
  registerExternalWalletPrompt,
  type WalletSigner,
} from "@/lib/solana";
import { setActiveWalletSigner } from "@/services/blockchain/blockchain.api";
import { ApiClientError } from "@/lib/api-client";
import { t } from "@/i18n";

/**
 * Host that services call via `requireProgramSigner` when the active Pollar
 * session is managed and cannot sign Anchor program transactions.
 *
 * Uses Phantom/window.solana directly — do NOT call Pollar `login({ provider })`
 * here; that replaces the Google managed session needed for USDC top-up.
 */
export function ExternalWalletDialogHost() {
  const mounted = usePollarMounted();
  if (!mounted) {
    return <ExternalWalletDialogHostFallback />;
  }
  return <ExternalWalletDialogHostReady />;
}

async function connectAndLinkPhantom(): Promise<WalletSigner | null> {
  const signer = await createPhantomWalletSigner();
  setActiveWalletSigner(signer);
  await linkProgramSignerToAccount(signer);
  return signer;
}

function ExternalWalletDialogHostFallback() {
  useEffect(() => {
    registerExternalWalletPrompt(async () => {
      try {
        return await connectAndLinkPhantom();
      } catch (error) {
        toast.error(
          error instanceof ApiClientError
            ? error.message
            : error instanceof Error
              ? error.message
              : t("Couldn't connect Phantom.", "Gagal menghubungkan Phantom.")
        );
        return null;
      }
    });
    return () => registerExternalWalletPrompt(null);
  }, []);
  return null;
}

function ExternalWalletDialogHostReady() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const resolveRef = useRef<((signer: WalletSigner | null) => void) | null>(
    null
  );

  const finish = useCallback((signer: WalletSigner | null) => {
    resolveRef.current?.(signer);
    resolveRef.current = null;
    setOpen(false);
    setBusy(false);
  }, []);

  const prompt = useCallback(() => {
    return new Promise<WalletSigner | null>((resolve) => {
      resolveRef.current = resolve;
      setOpen(true);
    });
  }, []);

  useEffect(() => {
    registerExternalWalletPrompt(prompt);
    return () => registerExternalWalletPrompt(null);
  }, [prompt]);

  const connectPhantom = async () => {
    setBusy(true);
    try {
      const signer = await connectAndLinkPhantom();
      toast.success(t("Phantom connected and linked to your account.", "Phantom terhubung dan ditautkan ke akun."));
      finish(signer);
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : error instanceof Error
            ? error.message
            : t("Couldn't connect Phantom.", "Gagal menghubungkan Phantom.")
      );
      setBusy(false);
    }
  };

  const onOpenChange = (next: boolean) => {
    if (!next) {
      finish(null);
    } else {
      setOpen(true);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-primary" />
            {t("Connect Phantom/Solflare for on-chain transactions", "Hubungkan Phantom/Solflare untuk transaksi on-chain")}
          </DialogTitle>
          <DialogDescription>
            {t(
              "The managed Pollar wallet (Google/email) is only for sponsored USDC top-ups. KOCOK program transactions need Phantom/Solflare — your Google Pollar session stays active for top-ups.",
              "Dompet Pollar managed (Google/email) hanya untuk top-up USDC bersponsor. Transaksi program KOCOK membutuhkan Phantom/Solflare — sesi Google Pollar tetap aktif untuk top-up."
            )}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:flex-col sm:space-x-0">
          <Button
            type="button"
            onClick={() => void connectPhantom()}
            disabled={busy}
            className="w-full"
          >
            {busy ? (
              <Loader2 className="animate-spin" />
            ) : (
              <Wallet className="h-4 w-4" />
            )}
            {t("Connect Phantom/Solflare", "Hubungkan Phantom/Solflare")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => finish(null)}
            disabled={busy}
            className="w-full"
          >
            {t("Cancel", "Batal")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
