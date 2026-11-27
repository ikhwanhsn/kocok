import { arisanGroups } from "@/lib/mock-data/arisan";
import { currentUser } from "@/lib/mock-data/users";
import type { DrawSession, DrawVerification } from "@/types/draw";
import type { BlockchainService } from "./blockchain.interface";

const WALLET_KEY = "kocok_wallet_connected";

function delay(ms = 600) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function makeRequestId() {
  return `vrf-demo-${Date.now().toString(36)}`;
}

function makeTxSig() {
  return `demo${Date.now().toString(36)}ABCDEFGHIJKLMNOPQRSTUVWXYZ123456`.slice(
    0,
    44
  );
}

export const blockchainMockService: BlockchainService = {
  async prepareDraw(arisanId: string, period: number): Promise<DrawSession> {
    await delay(300);
    const group = arisanGroups.find((g) => g.id === arisanId);
    if (!group) throw new Error("Grup tidak ditemukan");
    const eligible = group.members
      .filter((m) => m.eligible && !m.hasWon)
      .map((m) => ({ id: m.id, name: m.name, avatar: m.avatar }));
    return {
      arisanId,
      period,
      eligibleMembers: eligible.length
        ? eligible
        : group.members
            .filter((m) => !m.hasWon)
            .map((m) => ({ id: m.id, name: m.name, avatar: m.avatar })),
      poolAmount: (() => {
        const collected = BigInt(String(group.totalCollected || "0"));
        if (collected > 0n) return collected.toString();
        return (
          BigInt(String(group.contributionAmount)) * BigInt(group.memberCount)
        ).toString();
      })(),
      status: "ready",
    };
  },

  async executeDraw(session: DrawSession): Promise<DrawSession> {
    await delay(2500);
    const list = session.eligibleMembers;
    const winner = list[Math.floor(Math.random() * list.length)] ?? list[0];
    const requestId = makeRequestId();
    const txSignature = makeTxSig();
    return {
      ...session,
      status: "completed",
      winnerId: winner.id,
      verification: {
        provider: "Switchboard VRF",
        requestId,
        txSignature,
        explorerUrl: `https://explorer.solana.com/tx/${txSignature}?cluster=devnet`,
        status: "demo",
        isDemo: true,
      },
    };
  },

  async settleDraw(arisanId: string) {
    await delay(800);
    const group = arisanGroups.find((g) => g.id === arisanId);
    const winner = group?.members.find((m) => m.eligible) ?? group?.members[0];
    const signature = makeTxSig();
    return {
      signature,
      explorerUrl: `https://explorer.solana.com/tx/${signature}?cluster=devnet`,
      winnerWallet: undefined,
      winnerId: winner?.id,
      period: group?.currentPeriod,
    };
  },

  async payoutWinner(arisanId: string) {
    void arisanId;
    await delay(800);
    const signature = makeTxSig();
    return {
      signature,
      explorerUrl: `https://explorer.solana.com/tx/${signature}?cluster=devnet`,
    };
  },

  async getVerification(requestId: string): Promise<DrawVerification> {
    await delay(200);
    return {
      provider: "Switchboard VRF",
      requestId,
      txSignature: makeTxSig(),
      explorerUrl: "#",
      status: "demo",
      isDemo: true,
    };
  },

  async fetchOnChainGroup() {
    await delay(100);
    return null;
  },

  async getWalletStatus() {
    await delay(100);
    const connected =
      typeof window !== "undefined" &&
      localStorage.getItem(WALLET_KEY) === "true";
    return {
      connected,
      address: connected ? currentUser.walletAddress : undefined,
      network: "Solana Devnet (Demo)",
    };
  },

  async connectWallet() {
    await delay(800);
    if (typeof window !== "undefined") {
      localStorage.setItem(WALLET_KEY, "true");
    }
    return {
      address: currentUser.walletAddress!,
      network: "Solana Devnet (Demo)",
    };
  },

  async disconnectWallet() {
    await delay(300);
    if (typeof window !== "undefined") {
      localStorage.removeItem(WALLET_KEY);
    }
  },
};
