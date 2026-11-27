import { beforeEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "crypto";
import { AppError } from "@/server/http/errors";

const { prismaMock, AUTH_SECRET } = vi.hoisted(() => ({
  AUTH_SECRET: "test-auth-secret-at-least-32-characters-long",
  prismaMock: {
    walletNonce: {
      findFirst: vi.fn(),
      deleteMany: vi.fn(),
    },
  },
}));

vi.mock("@/server/db/prisma", () => ({
  prisma: prismaMock,
}));

vi.mock("@/server/env", () => ({
  getEnv: () => ({
    AUTH_SECRET,
    POLLAR_SECRET_KEY: "sec_testnet_fake",
  }),
}));

import { buildWalletAuthMessage } from "@/server/auth/wallet";

const WALLET_A = "AeL2QjrUDdCGkG6SoSZnZU4AG9M4zxvruxbvAJ56wg8o";
const WALLET_B = "DdMugEaZ75zwFy6tetxbNCBsHx81SFBRoJsvsCxmKyjr";
const POLLAR_USER_A = "pollar_user_a";
const POLLAR_USER_B = "pollar_user_b";

function hmacAttest(payload: string) {
  return createHmac("sha256", AUTH_SECRET).update(payload).digest("base64url");
}

describe("issuePollarAttestation security", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    prismaMock.walletNonce.findFirst.mockReset();
    prismaMock.walletNonce.deleteMany.mockReset();
    vi.stubGlobal("fetch", vi.fn());
  });

  it("rejects attestation without a valid Pollar token", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: false,
          code: "SDK_AUTH_INVALID_TOKEN",
        }),
        { status: 401 }
      )
    );

    const { issuePollarAttestation } = await import("@/server/auth/pollar");
    const nonce = "nonce-no-token";
    const message = buildWalletAuthMessage(WALLET_A, nonce);

    await expect(
      issuePollarAttestation({
        walletAddress: WALLET_A,
        message,
        accessToken: "invalid.token.value",
      })
    ).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    } satisfies Partial<AppError>);

    expect(prismaMock.walletNonce.findFirst).not.toHaveBeenCalled();
  });

  it("rejects a reused nonce after attestation consumes it", async () => {
    const nonce = "nonce-single-use";
    const message = buildWalletAuthMessage(WALLET_A, nonce);

    const fetchMock = vi.mocked(fetch);
    // tokens/verify
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          code: "SERVER_TOKEN_VERIFIED",
          content: {
            userId: POLLAR_USER_A,
            applicationId: "app_1",
            network: "testnet",
            wallet: { type: "internal", address: "GABCDEF" },
            profile: {},
            expiresAt: Math.floor(Date.now() / 1000) + 600,
          },
        }),
        { status: 200 }
      )
    );
    // users?q=wallet
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          content: {
            items: [
              {
                id: POLLAR_USER_A,
                wallets: [{ network: "SOLANA", public_key: WALLET_A }],
              },
            ],
          },
        }),
        { status: 200 }
      )
    );

    prismaMock.walletNonce.findFirst.mockResolvedValueOnce({
      id: "n1",
      walletAddress: WALLET_A,
      nonce,
      expiresAt: new Date(Date.now() + 60_000),
      createdAt: new Date(),
    });
    prismaMock.walletNonce.deleteMany.mockResolvedValueOnce({ count: 1 });

    const { issuePollarAttestation } = await import("@/server/auth/pollar");
    const first = await issuePollarAttestation({
      walletAddress: WALLET_A,
      message,
      accessToken: "valid.access.token",
    });
    expect(first.signature.startsWith("pollar.")).toBe(true);
    expect(prismaMock.walletNonce.deleteMany).toHaveBeenCalledWith({
      where: { walletAddress: WALLET_A },
    });

    // Second attempt: same token ownership, but nonce already gone.
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          code: "SERVER_TOKEN_VERIFIED",
          content: {
            userId: POLLAR_USER_A,
            applicationId: "app_1",
            network: "testnet",
            wallet: { type: "internal", address: "GABCDEF" },
            profile: {},
            expiresAt: Math.floor(Date.now() / 1000) + 600,
          },
        }),
        { status: 200 }
      )
    );
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          content: {
            items: [
              {
                id: POLLAR_USER_A,
                wallets: [{ network: "SOLANA", public_key: WALLET_A }],
              },
            ],
          },
        }),
        { status: 200 }
      )
    );
    prismaMock.walletNonce.findFirst.mockResolvedValueOnce(null);

    await expect(
      issuePollarAttestation({
        walletAddress: WALLET_A,
        message,
        accessToken: "valid.access.token",
      })
    ).rejects.toMatchObject({
      code: "UNAUTHORIZED",
      message: expect.stringMatching(/nonce/i),
    });
  });

  it("rejects a valid token for wallet A attesting wallet B", async () => {
    const nonce = "nonce-wallet-mismatch";
    const messageB = buildWalletAuthMessage(WALLET_B, nonce);

    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          code: "SERVER_TOKEN_VERIFIED",
          content: {
            userId: POLLAR_USER_A,
            applicationId: "app_1",
            network: "testnet",
            wallet: { type: "internal", address: "GABCDEF" },
            profile: {},
            expiresAt: Math.floor(Date.now() / 1000) + 600,
          },
        }),
        { status: 200 }
      )
    );
    // User A owns wallet A, not wallet B
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          content: {
            items: [
              {
                id: POLLAR_USER_A,
                wallets: [{ network: "SOLANA", public_key: WALLET_A }],
              },
              {
                id: POLLAR_USER_B,
                wallets: [{ network: "SOLANA", public_key: WALLET_B }],
              },
            ],
          },
        }),
        { status: 200 }
      )
    );

    const { issuePollarAttestation } = await import("@/server/auth/pollar");
    await expect(
      issuePollarAttestation({
        walletAddress: WALLET_B,
        message: messageB,
        accessToken: "token-for-user-a",
      })
    ).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });

    expect(prismaMock.walletNonce.findFirst).not.toHaveBeenCalled();
  });

  it("binds nonce into the HMAC payload", async () => {
    const nonce = "nonce-in-hmac";
    const message = buildWalletAuthMessage(WALLET_A, nonce);
    const issuedAt = Date.now();

    const payload = [WALLET_A, message, nonce, POLLAR_USER_A, String(issuedAt)].join(
      "\n"
    );
    const mac = hmacAttest(payload);
    const signature = `pollar.${issuedAt}.${POLLAR_USER_A}.${mac}`;

    const { verifyPollarAttestation } = await import("@/server/auth/pollar");
    const ok = verifyPollarAttestation({
      walletAddress: WALLET_A,
      message,
      signature,
    });
    expect(ok).toEqual({ ok: true, pollarUserId: POLLAR_USER_A });

    // Tampered nonce in message fails the MAC.
    const tampered = buildWalletAuthMessage(WALLET_A, "other-nonce");
    expect(() =>
      verifyPollarAttestation({
        walletAddress: WALLET_A,
        message: tampered,
        signature,
      })
    ).toThrow(/tidak valid/i);
  });
});
