export interface DrawSession {
  arisanId: string;
  period: number;
  eligibleMembers: { id: string; name: string; avatar: string }[];
  /** USDC base units */
  poolAmount: string | number;
  status: "ready" | "drawing" | "completed";
  winnerId?: string;
  verification?: DrawVerification;
}

export interface DrawVerification {
  provider: string;
  requestId: string;
  txSignature: string;
  explorerUrl: string;
  status: "verified" | "pending" | "demo";
  isDemo: boolean;
}
