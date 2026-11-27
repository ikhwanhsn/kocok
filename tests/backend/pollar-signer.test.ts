import { beforeEach, describe, expect, it, vi } from "vitest";
import { PublicKey, Transaction } from "@solana/web3.js";
import type { PollarClient, WalletInfo } from "@pollar/core";

const WALLET = "AeL2QjrUDdCGkG6SoSZnZU4AG9M4zxvruxbvAJ56wg8o";

function mockClient(wallet: WalletInfo): PollarClient {
  return {
    getWallets: () => [wallet],
    signSolanaTransaction: vi.fn(async () => {
      throw new Error("should not be called for managed");
    }),
    getAuthState: () => ({ step: "unauthenticated" }),
    logout: vi.fn(),
  } as unknown as PollarClient;
}

describe("createPollarWalletSigner custody branching", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("throws POLLAR_MANAGED_CANNOT_SIGN_PROGRAM_TX for managed wallets", async () => {
    const { createPollarWalletSigner, isProgramSigner, POLLAR_MANAGED_CANNOT_SIGN_PROGRAM_TX } =
      await import("@/lib/solana/pollar-signer");

    const client = mockClient({
      custody: "internal",
      address: WALLET,
      provider: "google",
      chain: "SOLANA",
    });

    const signer = createPollarWalletSigner(client);
    expect(isProgramSigner(signer)).toBe(false);
    expect(signer.canSignProgramTx).toBe(false);

    await expect(signer.signTransaction(new Transaction())).rejects.toMatchObject({
      code: POLLAR_MANAGED_CANNOT_SIGN_PROGRAM_TX,
    });

    await expect(
      signer.signAllTransactions([new Transaction()])
    ).rejects.toMatchObject({
      code: POLLAR_MANAGED_CANNOT_SIGN_PROGRAM_TX,
    });
  });

  it("marks external custody as program-capable (signSolanaTransaction path)", async () => {
    const { createPollarWalletSigner, isProgramSigner } = await import(
      "@/lib/solana/pollar-signer"
    );

    const signSolanaTransaction = vi.fn(async () => "unused");
    const client = {
      getWallets: () => [
        {
          custody: "external" as const,
          address: WALLET,
          provider: "phantom",
          chain: "SOLANA" as const,
        },
      ],
      signSolanaTransaction,
      getAuthState: () => ({ step: "unauthenticated" }),
      logout: vi.fn(),
    } as unknown as PollarClient;

    const signer = createPollarWalletSigner(client);
    expect(isProgramSigner(signer)).toBe(true);
    expect(signer.canSignProgramTx).toBe(true);
    expect(signer.publicKey.equals(new PublicKey(WALLET))).toBe(true);
    // External path reaches client.signSolanaTransaction (not the managed code).
    expect(signer.signTransaction).toBeTypeOf("function");
    expect(signSolanaTransaction).not.toHaveBeenCalled();
  });

  it("isProgramSigner is true for phantom-like providers", async () => {
    const { isProgramSigner } = await import("@/lib/solana/pollar-signer");
    expect(
      isProgramSigner({
        provider: "phantom",
        publicKey: new PublicKey(WALLET),
        canSignProgramTx: true,
        signTransaction: async (t) => t,
        signAllTransactions: async (t) => t,
        signMessage: async () => new Uint8Array(),
      })
    ).toBe(true);
    expect(isProgramSigner(null)).toBe(false);
  });
});
