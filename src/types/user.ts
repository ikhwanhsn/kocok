export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  avatar: string;
  location: string;
  joinedAt: string;
  skorArisan: number;
  walletAddress?: string;
  /** Pollar-managed wallet (USDC top-up source); not used for program txs. */
  pollarWalletAddress?: string;
  walletConnected: boolean;
  profilePublic?: boolean;
}

export interface UserScoreBreakdown {
  overall: number;
  punctuality: number;
  consistency: number;
  completion: number;
  historyLength: number;
}

export interface ScoreHistoryPoint {
  month: string;
  score: number;
}
