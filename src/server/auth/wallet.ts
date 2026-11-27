import nacl from "tweetnacl";
import bs58 from "bs58";
import { prisma } from "@/server/db/prisma";
import { badRequest, unauthorized } from "@/server/http/errors";
import { verifyPollarAttestation } from "@/server/auth/pollar";

const NONCE_TTL_MS = 5 * 60 * 1000;

export function buildWalletAuthMessage(walletAddress: string, nonce: string) {
  return [
    "KOCOK Authentication",
    `Wallet: ${walletAddress}`,
    `Nonce: ${nonce}`,
    "Sign this message to prove wallet ownership. No funds will be transferred.",
  ].join("\n");
}

export async function createWalletNonce(walletAddress: string) {
  if (!walletAddress || walletAddress.length < 32) {
    throw badRequest("Alamat dompet tidak valid");
  }

  const nonce = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + NONCE_TTL_MS);

  await prisma.walletNonce.create({
    data: { walletAddress, nonce, expiresAt },
  });

  return {
    nonce,
    expiresAt: expiresAt.toISOString(),
    message: buildWalletAuthMessage(walletAddress, nonce),
  };
}

export type WalletVerifyResult = {
  ok: true;
  /** Present when the signature was a Pollar managed-wallet attestation. */
  pollarUserId?: string;
};

export async function verifyWalletSignature(input: {
  walletAddress: string;
  signature: string;
  message: string;
}): Promise<WalletVerifyResult> {
  // Pollar attestation already consumed the nonce at issue time; HMAC binds it.
  if (input.signature.startsWith("pollar.")) {
    const attested = verifyPollarAttestation(input);
    if (!attested) {
      throw unauthorized("Attestasi Pollar tidak valid");
    }
    return { ok: true, pollarUserId: attested.pollarUserId };
  }

  const record = await prisma.walletNonce.findFirst({
    where: {
      walletAddress: input.walletAddress,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });

  if (!record) {
    throw unauthorized("Nonce tidak valid atau kedaluwarsa");
  }

  const expected = buildWalletAuthMessage(input.walletAddress, record.nonce);
  if (input.message !== expected) {
    throw badRequest("Pesan autentikasi tidak cocok");
  }

  let signatureBytes: Uint8Array;
  let publicKeyBytes: Uint8Array;
  try {
    signatureBytes = bs58.decode(input.signature);
    publicKeyBytes = bs58.decode(input.walletAddress);
  } catch {
    throw badRequest("Format signature atau pubkey tidak valid");
  }

  const messageBytes = new TextEncoder().encode(input.message);
  const ok = nacl.sign.detached.verify(
    messageBytes,
    signatureBytes,
    publicKeyBytes
  );

  if (!ok) {
    throw unauthorized("Verifikasi tanda tangan gagal");
  }

  await prisma.walletNonce.deleteMany({
    where: { walletAddress: input.walletAddress },
  });

  return { ok: true };
}
