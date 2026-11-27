import type { User, UserScoreBreakdown, ScoreHistoryPoint } from "@/types/user";

export const currentUser: User = {
  id: "user-nadia",
  name: "Nadia Putri",
  email: "nadia.putri@email.com",
  phone: "+62 812-3456-7890",
  avatar: "NP",
  location: "Semarang, Jawa Tengah",
  joinedAt: "2025-03-12",
  skorArisan: 92,
  walletAddress: "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU",
  walletConnected: false,
};

export const scoreBreakdown: UserScoreBreakdown = {
  overall: 92,
  punctuality: 96,
  consistency: 90,
  completion: 88,
  historyLength: 85,
};

export const scoreHistory: ScoreHistoryPoint[] = [
  { month: "Mei", score: 84 },
  { month: "Jun", score: 86 },
  { month: "Jul", score: 88 },
  { month: "Agu", score: 89 },
  { month: "Sep", score: 90 },
  { month: "Okt", score: 91 },
  { month: "Nov", score: 92 },
];

export const contributionTimeline = [
  { month: "Mei", paid: 500000, expected: 500000 },
  { month: "Jun", paid: 750000, expected: 750000 },
  { month: "Jul", paid: 750000, expected: 750000 },
  { month: "Agu", paid: 500000, expected: 500000 },
  { month: "Sep", paid: 1000000, expected: 1000000 },
  { month: "Okt", paid: 750000, expected: 750000 },
  { month: "Nov", paid: 500000, expected: 500000 },
];
