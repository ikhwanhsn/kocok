import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "@prisma/client";
import { createHmac } from "crypto";
import nacl from "tweetnacl";
import bs58 from "bs58";

const AUTH_SECRET = "test-auth-secret-at-least-32-characters-long";
const WALLET_A = "AeL2QjrUDdCGkG6SoSZnZU4AG9M4zxvruxbvAJ56wg8o";
const WALLET_B = "DdMugEaZ75zwFy6tetxbNCBsHx81SFBRoJsvsCxmKyjr";
const POLLAR_USER_A = "pollar_user_a";
const POLLAR_USER_B = "pollar_user_b";

const keypairA = nacl.sign.keyPair.fromSeed(
  new Uint8Array(32).fill(7)
);
const EXTERNAL_WALLET = bs58.encode(keypairA.publicKey);

const { prismaMock, getSessionMock, clearSessionCookieMock } = vi.hoisted(() => ({
  prismaMock: {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    arisanMember: {
      count: vi.fn(),
    },
    walletNonce: {
      findFirst: vi.fn(),
      deleteMany: vi.fn(),
    },
  },
  getSessionMock: vi.fn(async () => null as { userId: string } | null),
  clearSessionCookieMock: vi.fn(async () => undefined),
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

vi.mock("@/server/auth/session", () => ({
  getSession: getSessionMock,
  createSessionToken: vi.fn(async () => "session-token"),
  setSessionCookie: vi.fn(async () => undefined),
  clearSessionCookie: clearSessionCookieMock,
}));

vi.mock("@/server/http/rate-limit", () => ({
  rateLimit: () => ({ ok: true }),
}));

vi.mock("@/server/http/client-ip", () => ({
  getClientIp: () => "127.0.0.1",
}));

vi.mock("@/server/audit/log", () => ({
  writeAuditLog: vi.fn(async () => undefined),
}));

import { buildWalletAuthMessage } from "@/server/auth/wallet";

function pollarAttestation(wallet: string, message: string, pollarUserId: string) {
  const issuedAt = Date.now();
  const nonceLine = message.split("\n").find((l) => l.startsWith("Nonce: "));
  const nonce = nonceLine?.slice("Nonce: ".length)?.trim() ?? "";
  const payload = [wallet, message, nonce, pollarUserId, String(issuedAt)].join(
    "\n"
  );
  const mac = createHmac("sha256", AUTH_SECRET).update(payload).digest("base64url");
  return `pollar.${issuedAt}.${pollarUserId}.${mac}`;
}

function baseUser(overrides: Record<string, unknown> = {}) {
  return {
    id: "user_1",
    name: "Ada Lovelace",
    email: null,
    phone: null,
    avatar: "AD",
    location: null,
    authProvider: AuthProvider.WALLET,
    pollarUserId: POLLAR_USER_A,
    pollarWalletAddress: WALLET_A,
    walletAddress: null as string | null,
    profilePublic: true,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    googleSub: null,
    passwordHash: null,
    ...overrides,
  };
}

describe("POST /api/auth/wallet/verify Pollar managed vs external", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getSessionMock.mockResolvedValue(null);
    clearSessionCookieMock.mockClear();
    prismaMock.user.findUnique.mockReset();
    prismaMock.user.create.mockReset();
    prismaMock.user.update.mockReset();
    prismaMock.arisanMember.count.mockReset();
    prismaMock.walletNonce.findFirst.mockReset();
    prismaMock.walletNonce.deleteMany.mockReset();
  });

  it("creates a user on first-time Pollar managed attestation with walletAddress null", async () => {
    const nonce = "nonce-first-signup";
    const message = buildWalletAuthMessage(WALLET_A, nonce);
    const signature = pollarAttestation(WALLET_A, message, POLLAR_USER_A);

    prismaMock.user.findUnique
      // pollarUserId lookup → none
      .mockResolvedValueOnce(null)
      // pollarWalletAddress conflict check → none
      .mockResolvedValueOnce(null);

    const created = baseUser({ id: "user_new", walletAddress: null });
    prismaMock.user.create.mockResolvedValueOnce(created);

    const { POST } = await import("@/app/api/auth/wallet/verify/route");
    const res = await POST(
      new Request("http://localhost/api/auth/wallet/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          walletAddress: WALLET_A,
          signature,
          message,
          name: "Ada Lovelace",
        }),
      })
    );

    expect(res.status).toBe(200);
    expect(prismaMock.user.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        name: "Ada Lovelace",
        authProvider: AuthProvider.WALLET,
        pollarUserId: POLLAR_USER_A,
        pollarWalletAddress: WALLET_A,
        walletAddress: null,
      }),
    });
    const body = await res.json();
    expect(body.data?.id).toBe("user_new");
    expect(body.data?.walletAddress).toBeUndefined();
    expect(body.data?.pollarWalletAddress).toBe(WALLET_A);
  });

  it("does not overwrite walletAddress on managed Pollar re-login", async () => {
    const nonce = "nonce-relogin";
    const message = buildWalletAuthMessage(WALLET_A, nonce);
    const signature = pollarAttestation(WALLET_A, message, POLLAR_USER_A);

    const existing = baseUser({
      walletAddress: EXTERNAL_WALLET,
      pollarWalletAddress: WALLET_A,
    });

    prismaMock.user.findUnique
      // pollarUserId lookup → existing
      .mockResolvedValueOnce(existing);

    const { POST } = await import("@/app/api/auth/wallet/verify/route");
    const res = await POST(
      new Request("http://localhost/api/auth/wallet/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          walletAddress: WALLET_A,
          signature,
          message,
          name: "Ada Lovelace",
        }),
      })
    );

    expect(res.status).toBe(200);
    expect(prismaMock.user.update).not.toHaveBeenCalled();
    expect(prismaMock.user.create).not.toHaveBeenCalled();
    const body = await res.json();
    expect(body.data?.walletAddress).toBe(EXTERNAL_WALLET);
    expect(body.data?.pollarWalletAddress).toBe(WALLET_A);
  });

  it("rejects when managed pollar wallet is already taken by another user", async () => {
    const nonce = "nonce-wallet-taken";
    const message = buildWalletAuthMessage(WALLET_B, nonce);
    const signature = pollarAttestation(WALLET_B, message, POLLAR_USER_A);

    prismaMock.user.findUnique
      // pollarUserId lookup → none
      .mockResolvedValueOnce(null)
      // pollarWalletAddress conflict → taken
      .mockResolvedValueOnce({
        id: "other_user",
        pollarWalletAddress: WALLET_B,
      });

    const { POST } = await import("@/app/api/auth/wallet/verify/route");
    const res = await POST(
      new Request("http://localhost/api/auth/wallet/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          walletAddress: WALLET_B,
          signature,
          message,
          name: "Someone",
        }),
      })
    );

    expect(res.status).toBe(409);
    expect(prismaMock.user.create).not.toHaveBeenCalled();
    const body = await res.json();
    expect(String(body.error?.message ?? "")).toMatch(/sudah terhubung/i);
  });

  it("links an external ed25519 wallet to the session user's walletAddress", async () => {
    getSessionMock.mockResolvedValue({ userId: "user_1" });
    const existing = baseUser({
      walletAddress: null,
      pollarWalletAddress: WALLET_A,
    });

    const nonce = "nonce-link-external";
    const message = buildWalletAuthMessage(EXTERNAL_WALLET, nonce);
    const signature = bs58.encode(
      nacl.sign.detached(new TextEncoder().encode(message), keypairA.secretKey)
    );

    prismaMock.user.findUnique
      // session user
      .mockResolvedValueOnce(existing)
      // walletAddress conflict → none
      .mockResolvedValueOnce(null);

    prismaMock.walletNonce.findFirst.mockResolvedValueOnce({
      id: "n1",
      walletAddress: EXTERNAL_WALLET,
      nonce,
      expiresAt: new Date(Date.now() + 60_000),
      createdAt: new Date(),
    });
    prismaMock.walletNonce.deleteMany.mockResolvedValueOnce({ count: 1 });

    const updated = baseUser({
      walletAddress: EXTERNAL_WALLET,
      pollarWalletAddress: WALLET_A,
    });
    prismaMock.user.update.mockResolvedValueOnce(updated);

    const { POST } = await import("@/app/api/auth/wallet/verify/route");
    const res = await POST(
      new Request("http://localhost/api/auth/wallet/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          walletAddress: EXTERNAL_WALLET,
          signature,
          message,
        }),
      })
    );

    expect(res.status).toBe(200);
    expect(prismaMock.user.update).toHaveBeenCalledWith({
      where: { id: "user_1" },
      data: { walletAddress: EXTERNAL_WALLET },
    });
    const body = await res.json();
    expect(body.data?.walletAddress).toBe(EXTERNAL_WALLET);
    expect(body.data?.pollarWalletAddress).toBe(WALLET_A);
  });

  it("does not merge when session user has pollarUserId A and attests Pollar user B", async () => {
    getSessionMock.mockResolvedValue({ userId: "user_a" });
    const sessionUser = baseUser({
      id: "user_a",
      pollarUserId: POLLAR_USER_A,
      pollarWalletAddress: WALLET_A,
    });
    const createdB = baseUser({
      id: "user_b",
      pollarUserId: POLLAR_USER_B,
      pollarWalletAddress: WALLET_B,
      name: "Pollar B",
      avatar: "PO",
    });

    const nonce = "nonce-switch-pollar";
    const message = buildWalletAuthMessage(WALLET_B, nonce);
    const signature = pollarAttestation(WALLET_B, message, POLLAR_USER_B);

    prismaMock.user.findUnique
      // session user
      .mockResolvedValueOnce(sessionUser)
      // pollarOwner for B → none
      .mockResolvedValueOnce(null)
      // resolveManagedPollarUser: pollarUserId B → none
      .mockResolvedValueOnce(null)
      // pollarWalletAddress conflict → none
      .mockResolvedValueOnce(null);

    prismaMock.user.create.mockResolvedValueOnce(createdB);

    const { POST } = await import("@/app/api/auth/wallet/verify/route");
    const res = await POST(
      new Request("http://localhost/api/auth/wallet/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          walletAddress: WALLET_B,
          signature,
          message,
          name: "Pollar B",
        }),
      })
    );

    expect(res.status).toBe(200);
    expect(clearSessionCookieMock).toHaveBeenCalled();
    expect(prismaMock.user.update).not.toHaveBeenCalled();
    expect(prismaMock.user.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        pollarUserId: POLLAR_USER_B,
        pollarWalletAddress: WALLET_B,
        walletAddress: null,
      }),
    });
    const body = await res.json();
    expect(body.data?.id).toBe("user_b");
    expect(body.data?.pollarWalletAddress).toBe(WALLET_B);
  });

  it("gives a new Pollar user their own account when a stale non-Pollar session exists", async () => {
    getSessionMock.mockResolvedValue({ userId: "google_user" });
    const staleGoogle = baseUser({
      id: "google_user",
      name: "Google User",
      authProvider: AuthProvider.GOOGLE,
      googleSub: "google-sub-1",
      email: "google@example.com",
      pollarUserId: null,
      pollarWalletAddress: null,
      walletAddress: null,
    });
    const createdPollar = baseUser({
      id: "user_new_pollar",
      pollarUserId: POLLAR_USER_A,
      pollarWalletAddress: WALLET_A,
    });

    const nonce = "nonce-stale-session";
    const message = buildWalletAuthMessage(WALLET_A, nonce);
    const signature = pollarAttestation(WALLET_A, message, POLLAR_USER_A);

    prismaMock.user.findUnique
      // session user
      .mockResolvedValueOnce(staleGoogle)
      // pollarOwner for A → none
      .mockResolvedValueOnce(null)
      // resolveManagedPollarUser: pollarUserId → none
      .mockResolvedValueOnce(null)
      // pollarWalletAddress conflict → none
      .mockResolvedValueOnce(null);

    prismaMock.user.create.mockResolvedValueOnce(createdPollar);

    const { POST } = await import("@/app/api/auth/wallet/verify/route");
    const res = await POST(
      new Request("http://localhost/api/auth/wallet/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          walletAddress: WALLET_A,
          signature,
          message,
          name: "Ada Lovelace",
        }),
      })
    );

    expect(res.status).toBe(200);
    expect(clearSessionCookieMock).toHaveBeenCalled();
    expect(prismaMock.user.update).not.toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "google_user" } })
    );
    expect(prismaMock.user.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        pollarUserId: POLLAR_USER_A,
        pollarWalletAddress: WALLET_A,
        walletAddress: null,
      }),
    });
    const body = await res.json();
    expect(body.data?.id).toBe("user_new_pollar");
  });

  it("blocks relink when the user already has group memberships", async () => {
    getSessionMock.mockResolvedValue({ userId: "user_1" });
    const existing = baseUser({
      walletAddress: WALLET_A,
      pollarWalletAddress: WALLET_A,
    });

    const nonce = "nonce-relink-blocked";
    const message = buildWalletAuthMessage(EXTERNAL_WALLET, nonce);
    const signature = bs58.encode(
      nacl.sign.detached(new TextEncoder().encode(message), keypairA.secretKey)
    );

    prismaMock.user.findUnique
      .mockResolvedValueOnce(existing)
      .mockResolvedValueOnce(null);

    prismaMock.walletNonce.findFirst.mockResolvedValueOnce({
      id: "n2",
      walletAddress: EXTERNAL_WALLET,
      nonce,
      expiresAt: new Date(Date.now() + 60_000),
      createdAt: new Date(),
    });
    prismaMock.arisanMember.count.mockResolvedValueOnce(2);

    const { POST } = await import("@/app/api/auth/wallet/verify/route");
    const res = await POST(
      new Request("http://localhost/api/auth/wallet/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          walletAddress: EXTERNAL_WALLET,
          signature,
          message,
        }),
      })
    );

    expect(res.status).toBe(409);
    expect(prismaMock.user.update).not.toHaveBeenCalled();
    const body = await res.json();
    expect(String(body.error?.message ?? "")).toMatch(/keanggotaan on-chain/i);
  });
});
