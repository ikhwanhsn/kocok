import type { WalletSigner } from "@/lib/solana/wallet-signer";

let activeSigner: WalletSigner | null = null;

/** Active WalletSigner used for Anchor tx signing (Phantom or Pollar external). */
export function getActiveWalletSigner(): WalletSigner | null {
  return activeSigner;
}

export function setActiveWalletSigner(signer: WalletSigner | null) {
  activeSigner = signer;
}
