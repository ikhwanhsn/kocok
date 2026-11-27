import { beforeEach, describe, expect, it, vi } from "vitest";

const callOrder: string[] = [];

const requireProgramSignerMock = vi.fn(async () => {
  callOrder.push("requireProgramSigner");
  return { publicKey: { toBase58: () => "signer" } };
});

const apiFetchMock = vi.fn(async (path: string, init?: RequestInit) => {
  callOrder.push(`apiFetch:${init?.method ?? "GET"}:${path}`);
  if (path === "/api/groups" && init?.method === "POST") {
    const body = JSON.parse(String(init.body ?? "{}")) as { groupId?: string };
    if (body.groupId) {
      return {
        id: "group_1",
        name: "Test",
        contributionAmount: "10000000",
        maxMembers: 5,
      };
    }
    return {
      id: "group_1",
      name: "Test",
      contributionAmount: "10000000",
      maxMembers: 5,
      groupSeed: Buffer.from("seed-bytes-32-chars-padding!!").toString("base64"),
      groupPda: "GroupPda111111111111111111111111111111111",
      tokenMint: null,
    };
  }
  throw new Error(`unexpected apiFetch ${path}`);
});

const initializeGroupMock = vi.fn(async () => {
  callOrder.push("initializeGroup");
  return {
    signature: "sig_init",
    groupPda: "GroupPda111111111111111111111111111111111",
  };
});

vi.mock("@/lib/api-client", () => ({
  apiFetch: (...args: unknown[]) =>
    apiFetchMock(...(args as [string, RequestInit?])),
}));

vi.mock("@/lib/solana", () => ({
  requireProgramSigner: () => requireProgramSignerMock(),
  getClientConnection: () => ({}),
  getClientUsdcMint: () => ({ toBase58: () => "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v" }),
  initializeGroup: (...args: unknown[]) => initializeGroupMock(...args),
  explorerTxUrl: (sig: string) => `https://explorer.solana.com/tx/${sig}`,
  roundDurationSecsFromFrequency: () => 604800,
  fetchOnChainArisanGroup: vi.fn(),
  joinGroup: vi.fn(),
  startGroup: vi.fn(),
  closeRound: vi.fn(),
}));

vi.mock("@solana/web3.js", () => ({
  PublicKey: class {
    constructor(public value: string) {}
    toBase58() {
      return this.value;
    }
  },
}));

describe("arisanApiService.create signer order", () => {
  beforeEach(() => {
    callOrder.length = 0;
    vi.clearAllMocks();
  });

  it("calls requireProgramSigner before POST /api/groups", async () => {
    const { arisanApiService } = await import(
      "@/services/arisan/arisan.api"
    );

    await arisanApiService.create({
      name: "Test",
      description: "Desc",
      category: "umum",
      maxMembers: 5,
      contributionAmountUsdc: "10",
      frequency: "mingguan",
      totalPeriods: 5,
      startDate: "2026-12-01",
      drawMethod: "acak",
    });

    const signerIdx = callOrder.indexOf("requireProgramSigner");
    const postIdx = callOrder.indexOf("apiFetch:POST:/api/groups");
    expect(signerIdx).toBeGreaterThanOrEqual(0);
    expect(postIdx).toBeGreaterThanOrEqual(0);
    expect(signerIdx).toBeLessThan(postIdx);
    expect(requireProgramSignerMock).toHaveBeenCalledTimes(1);
    expect(initializeGroupMock).toHaveBeenCalledTimes(1);
  });
});
