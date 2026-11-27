import { requestWalletNonce, linkWallet } from "@/services/auth/auth.api";
import { useAuthStore } from "@/store/auth-store";
import { encodeWalletSignature } from "./pollar-signer";
import type { WalletSigner } from "./wallet-signer";

/**
 * If the program-capable signer differs from the session user's
 * `walletAddress`, prove ownership (nonce + signMessage) and link via the
 * session verify path so server-side tx checks use the external wallet.
 */
export async function linkProgramSignerToAccount(
  signer: WalletSigner
): Promise<void> {
  const address = signer.publicKey.toBase58();
  const current = useAuthStore.getState().user;
  if (current?.walletAddress === address) {
    return;
  }

  const nonce = await requestWalletNonce(address);
  const sigBytes = await signer.signMessage(
    new TextEncoder().encode(nonce.message)
  );
  const user = await linkWallet({
    walletAddress: address,
    signature: encodeWalletSignature(sigBytes),
    message: nonce.message,
  });
  useAuthStore.getState().setUser(user);
}
