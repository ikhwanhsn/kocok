import { PublicKey } from "@solana/web3.js";
import { apiFetch } from "@/lib/api-client";
import type { DrawSession, DrawVerification } from "@/types/draw";
import type { BlockchainService } from "./blockchain.interface";
import { requestWalletNonce, linkWallet } from "@/services/auth/auth.api";
import {
  createPhantomWalletSigner,
  encodeWalletSignature,
  explorerTxUrl,
  fetchOnChainArisanGroup,
  getClientConnection,
  getClientUsdcMint,
  payoutWinner as payoutWinnerOnChain,
  requireProgramSigner,
  settleDraw as settleDrawOnChain,
} from "@/lib/solana";
import {
  getActiveWalletSigner,
  setActiveWalletSigner,
} from "./active-signer";
import { t } from "@/i18n";

export { getActiveWalletSigner, setActiveWalletSigner };

declare global {
  interface Window {
    solana?: {
      isPhantom?: boolean;
      publicKey?: { toString(): string };
      connect(): Promise<{ publicKey: { toString(): string } }>;
      disconnect(): Promise<void>;
      signMessage(message: Uint8Array, display?: string): Promise<{
        signature: Uint8Array;
      }>;
    };
  }
}

export const blockchainApiService: BlockchainService = {
  async prepareDraw(arisanId: string, period: number): Promise<DrawSession> {
    const status = await apiFetch<{
      roundNumber: number;
      roundStatus: string | null;
      draw: unknown;
      switchboardConfigured: boolean;
    }>(`/api/groups/${arisanId}/draw/status`);

    const group = await apiFetch<{
      members: {
        id: string;
        name: string;
        avatar: string;
        eligible: boolean;
        hasWon: boolean;
        walletAddress?: string;
      }[];
      contributionAmount: number | string;
      memberCount: number;
      totalCollected: number | string;
      onChainGroupAddress?: string | null;
    }>(`/api/groups/${arisanId}`);

    const eligible = group.members
      .filter((m) => m.eligible && !m.hasWon)
      .map((m) => ({ id: m.id, name: m.name, avatar: m.avatar }));

    return {
      arisanId,
      period: status.roundNumber ?? period,
      eligibleMembers: eligible,
      poolAmount:
        group.totalCollected ||
        (
          BigInt(String(group.contributionAmount)) * BigInt(group.memberCount)
        ).toString(),
      status: "ready",
    };
  },

  async executeDraw(session: DrawSession): Promise<DrawSession> {
    const settled = await this.settleDraw(session.arisanId);
    return {
      ...session,
      status: "completed",
      winnerId: settled.winnerId,
      verification: {
        provider: "rotation",
        requestId: settled.signature,
        txSignature: settled.signature,
        explorerUrl: settled.explorerUrl,
        status: "verified",
        isDemo: false,
      },
    };
  },

  async settleDraw(arisanId: string) {
    const group = await apiFetch<{
      onChainGroupAddress?: string | null;
      currentPeriod: number;
      members: {
        id: string;
        walletAddress?: string;
      }[];
    }>(`/api/groups/${arisanId}`);

    if (!group.onChainGroupAddress) {
      throw new Error(t("This group has no on-chain address yet", "Grup belum punya alamat on-chain"));
    }

    const signer = await requireProgramSigner();
    const connection = getClientConnection();
    const sent = await settleDrawOnChain(connection, signer, {
      groupPda: new PublicKey(group.onChainGroupAddress),
    });

    const result = await apiFetch<{
      draw: { winnerWalletAddress?: string | null };
      verified: { winner: string; round: number };
    }>(`/api/groups/${arisanId}/draw/settle`, {
      method: "POST",
      body: JSON.stringify({ signature: sent.signature }),
    });

    const winnerWallet =
      result.verified.winner ?? result.draw.winnerWalletAddress ?? undefined;
    const winnerId = group.members.find(
      (m) => m.walletAddress === winnerWallet
    )?.id;

    return {
      signature: sent.signature,
      explorerUrl: explorerTxUrl(sent.signature),
      winnerWallet,
      winnerId,
      period: result.verified.round ?? group.currentPeriod,
    };
  },

  async payoutWinner(arisanId: string) {
    const group = await apiFetch<{
      onChainGroupAddress?: string | null;
      tokenMint?: string | null;
      members: { walletAddress?: string; hasWon: boolean }[];
      drawHistory: { winnerId: string; txSignature: string }[];
    }>(`/api/groups/${arisanId}`);

    if (!group.onChainGroupAddress) {
      throw new Error(t("This group has no on-chain address yet", "Grup belum punya alamat on-chain"));
    }

    const onChain = await fetchOnChainArisanGroup(group.onChainGroupAddress);
    const winnerWallet = onChain?.winner;
    if (!winnerWallet || winnerWallet === PublicKey.default.toBase58()) {
      throw new Error(t("On-chain winner not settled yet", "Pemenang on-chain belum ditetapkan"));
    }

    const signer = await requireProgramSigner();
    const connection = getClientConnection();
    const tokenMint = group.tokenMint
      ? new PublicKey(group.tokenMint)
      : getClientUsdcMint();

    const sent = await payoutWinnerOnChain(connection, signer, {
      groupPda: new PublicKey(group.onChainGroupAddress),
      winner: new PublicKey(winnerWallet),
      tokenMint,
    });

    await apiFetch(`/api/groups/${arisanId}/draw/payout`, {
      method: "POST",
      body: JSON.stringify({ signature: sent.signature }),
    });

    return {
      signature: sent.signature,
      explorerUrl: explorerTxUrl(sent.signature),
    };
  },

  async getVerification(requestId: string): Promise<DrawVerification> {
    return {
      provider: "rotation",
      requestId,
      txSignature: "",
      explorerUrl: "#",
      status: "pending",
      isDemo: false,
    };
  },

  async fetchOnChainGroup(groupPda: string) {
    return fetchOnChainArisanGroup(groupPda);
  },

  async getWalletStatus() {
    const active = getActiveWalletSigner();
    const address =
      active?.publicKey.toBase58() ?? window.solana?.publicKey?.toString();
    return {
      connected: Boolean(address),
      address,
      network:
        process.env.NEXT_PUBLIC_SOLANA_CLUSTER === "mainnet-beta"
          ? "Solana Mainnet"
          : "Solana Devnet",
    };
  },

  async connectWallet() {
    const active = getActiveWalletSigner();
    const signer =
      active?.provider === "pollar" && active.canSignProgramTx !== false
        ? active
        : await createPhantomWalletSigner();
    setActiveWalletSigner(signer);

    const address = signer.publicKey.toBase58();
    const nonce = await requestWalletNonce(address);
    const signed = await signer.signMessage(
      new TextEncoder().encode(nonce.message)
    );
    await linkWallet({
      walletAddress: address,
      signature: encodeWalletSignature(signed),
      message: nonce.message,
    });
    return {
      address,
      network:
        process.env.NEXT_PUBLIC_SOLANA_CLUSTER === "mainnet-beta"
          ? "Solana Mainnet"
          : "Solana Devnet",
    };
  },

  async disconnectWallet() {
    const active = getActiveWalletSigner();
    await active?.disconnect?.();
    setActiveWalletSigner(null);
    await window.solana?.disconnect?.();
  },
};
