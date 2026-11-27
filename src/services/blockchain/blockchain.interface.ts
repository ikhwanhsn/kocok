import type { DrawSession, DrawVerification } from "@/types/draw";
import type { OnChainArisanGroup } from "@/lib/solana";

export type ChainTxResult = {
  signature: string;
  explorerUrl: string;
};

export interface BlockchainService {
  prepareDraw(arisanId: string, period: number): Promise<DrawSession>;
  executeDraw(session: DrawSession): Promise<DrawSession>;
  /** On-chain settle_draw + POST /draw/settle */
  settleDraw(arisanId: string): Promise<
    ChainTxResult & {
      winnerWallet?: string;
      winnerId?: string;
      period?: number;
    }
  >;
  /** On-chain payout_winner + POST /draw/payout */
  payoutWinner(arisanId: string): Promise<ChainTxResult>;
  getVerification(requestId: string): Promise<DrawVerification>;
  fetchOnChainGroup(groupPda: string): Promise<OnChainArisanGroup | null>;
  getWalletStatus(): Promise<{
    connected: boolean;
    address?: string;
    network: string;
  }>;
  connectWallet(): Promise<{ address: string; network: string }>;
  disconnectWallet(): Promise<void>;
}
