export type ArisanStatus = "active" | "completed" | "pending" | "draft";
export type MemberPaymentStatus = "paid" | "pending" | "overdue" | "exempt";
export type DrawMethod = "random" | "fixed";
export type Frequency = "mingguan" | "bulanan" | "dua-mingguan";

export interface ArisanMember {
  id: string;
  userId: string;
  name: string;
  avatar: string;
  role: "organizer" | "member";
  paymentStatus: MemberPaymentStatus;
  contributionsPaid: number;
  totalDue: number;
  eligible: boolean;
  joinedAt: string;
  hasWon: boolean;
  wonPeriod?: number;
  walletAddress?: string;
}

export interface Contribution {
  id: string;
  arisanId: string;
  memberId: string;
  memberName: string;
  period: number;
  /** USDC base units (6 decimals) as decimal string */
  amount: string | number;
  date: string;
  status: MemberPaymentStatus;
  reference: string;
  display?: string;
  approxIdr?: string;
}

export interface DrawRecord {
  id: string;
  arisanId: string;
  period: number;
  winnerId: string;
  winnerName: string;
  winnerAvatar: string;
  /** USDC base units as string */
  amount: string | number;
  date: string;
  method: DrawMethod;
  verified: boolean;
  requestId: string;
  txSignature: string;
  isDemo: boolean;
  display?: string;
  approxIdr?: string;
}

export interface ActivityItem {
  id: string;
  arisanId: string;
  type: "payment" | "draw" | "join" | "invite" | "update" | "reminder";
  title: string;
  description: string;
  date: string;
  actorName?: string;
}

export interface ArisanGroup {
  id: string;
  name: string;
  description: string;
  category: string;
  location: string;
  avatar: string;
  status: ArisanStatus;
  organizerId: string;
  organizerName: string;
  organizerVerified: boolean;
  memberCount: number;
  maxMembers: number;
  /** USDC base units as string */
  contributionAmount: string | number;
  frequency: Frequency;
  totalPeriods: number;
  currentPeriod: number;
  startDate: string;
  nextDrawDate: string;
  /** USDC base units as string */
  totalCollected: string | number;
  paidMembersThisPeriod: number;
  drawMethod: DrawMethod;
  isPublic: boolean;
  rules: string[];
  onChainGroupAddress?: string | null;
  tokenMint?: string | null;
  members: ArisanMember[];
  contributions: Contribution[];
  drawHistory: DrawRecord[];
  activities: ActivityItem[];
  display?: {
    contributionAmount: string;
    contributionAmountApproxIdr?: string;
    totalCollected: string;
    totalCollectedApproxIdr?: string;
    poolPerDraw?: string;
    poolPerDrawApproxIdr?: string;
  };
}

export interface ExploreArisan {
  id: string;
  name: string;
  description: string;
  category: string;
  location: string;
  avatar: string;
  memberCount: number;
  maxMembers: number;
  /** USDC base units as string */
  contributionAmount: string | number;
  frequency: Frequency;
  organizerName: string;
  organizerVerified: boolean;
  spotsLeft: number;
  display?: {
    contributionAmount: string;
    contributionAmountApproxIdr?: string;
  };
}
