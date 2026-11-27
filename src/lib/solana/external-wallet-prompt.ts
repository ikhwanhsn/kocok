import type { WalletSigner } from "./wallet-signer";

type PromptHandler = () => Promise<WalletSigner | null>;

let promptHandler: PromptHandler | null = null;

/** Register a UI prompt (dialog) that connects an external Solana wallet. */
export function registerExternalWalletPrompt(handler: PromptHandler | null) {
  promptHandler = handler;
}

export function getExternalWalletPrompt(): PromptHandler | null {
  return promptHandler;
}
