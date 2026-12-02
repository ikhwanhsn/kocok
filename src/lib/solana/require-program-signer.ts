import {
  getActiveWalletSigner,
  setActiveWalletSigner,
} from "@/services/blockchain/active-signer";
import { getExternalWalletPrompt } from "./external-wallet-prompt";
import { linkProgramSignerToAccount } from "./link-program-signer";
import {
  isProgramSigner,
  PollarManagedCannotSignError,
} from "./pollar-signer";
import type { WalletSigner } from "./wallet-signer";
import { t } from "@/i18n";

/**
 * Ensure the active signer can sign program txs. If not, open the external
 * wallet dialog (Phantom via createPhantomWalletSigner — never Pollar
 * login({ provider }), which would replace a Google managed session).
 * Then link the signer to the KOCOK account as `walletAddress` before any tx.
 */
export async function requireProgramSigner(): Promise<WalletSigner> {
  let signer = getActiveWalletSigner();
  if (!isProgramSigner(signer)) {
    const prompt = getExternalWalletPrompt();
    if (!prompt) {
      throw new PollarManagedCannotSignError(
        t("Connect Phantom/Solflare for on-chain transactions", "Hubungkan Phantom/Solflare untuk transaksi on-chain")
      );
    }

    const connected = await prompt();
    if (!isProgramSigner(connected)) {
      throw new PollarManagedCannotSignError(
        t("Connect Phantom/Solflare for on-chain transactions", "Hubungkan Phantom/Solflare untuk transaksi on-chain")
      );
    }
    setActiveWalletSigner(connected);
    signer = connected;
  }

  await linkProgramSignerToAccount(signer!);
  return signer!;
}
