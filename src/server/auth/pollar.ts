import { createHmac, timingSafeEqual } from "crypto";
import { getEnv } from "@/server/env";
import { badRequest, unauthorized, unavailable } from "@/server/http/errors";
import { prisma } from "@/server/db/prisma";
import { buildWalletAuthMessage } from "@/server/auth/wallet";

const POLLAR_SERVER = "https://server.api.pollar.xyz";
const ATTEST_TTL_MS = 5 * 60 * 1000;

type PollarUserRow = {
  id: string;
  email?: string | null;
  wallets?: { network?: string; public_key?: string }[];
  wallet_public_key?: string | null;
};

type PollarTokenVerifyContent = {
  userId: string;
  applicationId: string;
  expiresAt?: number;
  network?: string;
  wallet?: { type?: string; address?: string } | null;
  profile?: unknown;
  authProvider?: string | null;
};

type PollarTokenVerifyResponse = {
  success?: boolean;
  code?: string;
  content?: PollarTokenVerifyContent;
};

function pollarSecret(): string {
  const secret = getEnv().POLLAR_SECRET_KEY;
  if (!secret) {
    throw unavailable(
      "POLLAR_SECRET_KEY belum dikonfigurasi untuk attestasi dompet Pollar."
    );
  }
  return secret;
}

async function pollarServerGet<T>(path: string): Promise<T> {
  const res = await fetch(`${POLLAR_SERVER}${path}`, {
    headers: {
      "x-pollar-api-key": pollarSecret(),
      Accept: "application/json",
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw unavailable(
      `Pollar Server API error (${res.status}): ${text.slice(0, 200)}`
    );
  }

  return (await res.json()) as T;
}

async function pollarServerPost<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${POLLAR_SERVER}${path}`, {
    method: "POST",
    headers: {
      "x-pollar-api-key": pollarSecret(),
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    if (res.status === 401 || res.status === 403) {
      throw unauthorized(
        "Token Pollar tidak valid atau kedaluwarsa."
      );
    }
    throw unavailable(
      `Pollar Server API error (${res.status}): ${text.slice(0, 200)}`
    );
  }

  return (await res.json()) as T;
}

function isSolanaWallet(
  network: string | undefined,
  publicKey: string | undefined,
  walletAddress: string
) {
  if (publicKey !== walletAddress) return false;
  return (
    network === "SOLANA" ||
    network === "solana" ||
    network === undefined
  );
}

function userHasSolanaWallet(user: PollarUserRow, walletAddress: string) {
  if (user.wallet_public_key === walletAddress) return true;
  return (user.wallets ?? []).some((w) =>
    isSolanaWallet(w.network, w.public_key, walletAddress)
  );
}

/**
 * Verify an SDK access token via Pollar Server API and confirm the Solana
 * wallet belongs to that authenticated Pollar user.
 */
export async function verifyPollarAccessToken(input: {
  accessToken: string;
  walletAddress: string;
}) {
  if (!input.accessToken?.trim()) {
    throw unauthorized("Token sesi Pollar wajib disertakan.");
  }

  const payload = await pollarServerPost<PollarTokenVerifyResponse>(
    "/v3/tokens/verify",
    { token: input.accessToken }
  );

  const content = payload.content;
  if (!payload.success || payload.code !== "SERVER_TOKEN_VERIFIED" || !content?.userId) {
    throw unauthorized("Token Pollar tidak valid atau kedaluwarsa.");
  }

  if (typeof content.expiresAt === "number") {
    const expiresMs =
      content.expiresAt < 1_000_000_000_000
        ? content.expiresAt * 1000
        : content.expiresAt;
    if (expiresMs <= Date.now()) {
      throw unauthorized("Token Pollar tidak valid atau kedaluwarsa.");
    }
  }

  // Primary wallet on the token may be Stellar; always confirm Solana ownership
  // for this verified userId via the users directory.
  const usersPayload = await pollarServerGet<{
    content?: { items?: PollarUserRow[] };
    items?: PollarUserRow[];
  }>(`/v3/users?q=${encodeURIComponent(input.walletAddress)}&limit=20`);

  const items = usersPayload.content?.items ?? usersPayload.items ?? [];
  const match = items.find(
    (u) => u.id === content.userId && userHasSolanaWallet(u, input.walletAddress)
  );

  if (!match) {
    // Fallback: token primary wallet is the Solana address (SIWS / Solana-first apps).
    const primary = content.wallet?.address;
    if (primary !== input.walletAddress) {
      throw unauthorized(
        "Alamat Solana tidak cocok dengan sesi Pollar yang terverifikasi."
      );
    }
  }

  return { pollarUserId: content.userId };
}

function attestPayload(input: {
  walletAddress: string;
  message: string;
  nonce: string;
  pollarUserId: string;
  issuedAt: number;
}) {
  return [
    input.walletAddress,
    input.message,
    input.nonce,
    input.pollarUserId,
    String(input.issuedAt),
  ].join("\n");
}

function hmacAttest(payload: string): string {
  return createHmac("sha256", getEnv().AUTH_SECRET)
    .update(payload)
    .digest("base64url");
}

/**
 * Issue a short-lived Pollar attestation signature for the wallet-link flow.
 * Format: `pollar.<issuedAt>.<pollarUserId>.<hmac>`
 *
 * Requires a verified Pollar SDK access token proving the caller is that user.
 * The nonce is bound into the HMAC and consumed (single-use).
 */
export async function issuePollarAttestation(input: {
  walletAddress: string;
  message: string;
  accessToken: string;
}) {
  if (!input.walletAddress || input.walletAddress.length < 32) {
    throw badRequest("Alamat dompet tidak valid");
  }

  const { pollarUserId } = await verifyPollarAccessToken({
    accessToken: input.accessToken,
    walletAddress: input.walletAddress,
  });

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

  const issuedAt = Date.now();
  const mac = hmacAttest(
    attestPayload({
      walletAddress: input.walletAddress,
      message: input.message,
      nonce: record.nonce,
      pollarUserId,
      issuedAt,
    })
  );

  // Single-use: consume nonce at attestation time (bound into the HMAC).
  await prisma.walletNonce.deleteMany({
    where: { walletAddress: input.walletAddress },
  });

  return {
    signature: `pollar.${issuedAt}.${pollarUserId}.${mac}`,
    expiresAt: new Date(issuedAt + ATTEST_TTL_MS).toISOString(),
    pollarUserId,
  };
}

export type PollarAttestationResult = {
  ok: true;
  pollarUserId: string;
};

/** Verify a Pollar attestation produced by {@link issuePollarAttestation}. */
export function verifyPollarAttestation(input: {
  walletAddress: string;
  signature: string;
  message: string;
}): PollarAttestationResult | false {
  if (!input.signature.startsWith("pollar.")) {
    return false;
  }
  const parts = input.signature.split(".");
  // pollar.<issuedAt>.<pollarUserId>.<hmac>
  if (parts.length !== 4) {
    throw unauthorized("Attestasi Pollar tidak valid");
  }
  const issuedAt = Number(parts[1]);
  const pollarUserId = parts[2];
  const mac = parts[3];
  if (!Number.isFinite(issuedAt) || !pollarUserId || !mac) {
    throw unauthorized("Attestasi Pollar tidak valid");
  }
  if (Date.now() - issuedAt > ATTEST_TTL_MS) {
    throw unauthorized("Attestasi Pollar kedaluwarsa");
  }

  // Nonce is embedded in the signed message (`Nonce: …` line).
  const nonceLine = input.message
    .split("\n")
    .find((line) => line.startsWith("Nonce: "));
  const nonce = nonceLine?.slice("Nonce: ".length)?.trim();
  if (!nonce) {
    throw unauthorized("Attestasi Pollar tidak valid");
  }

  const expected = hmacAttest(
    attestPayload({
      walletAddress: input.walletAddress,
      message: input.message,
      nonce,
      pollarUserId,
      issuedAt,
    })
  );
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw unauthorized("Attestasi Pollar tidak valid");
  }
  return { ok: true, pollarUserId };
}
