import type { ArisanGroup, ExploreArisan } from "@/types/arisan";
import type { OnChainArisanGroup } from "@/lib/solana";

export interface CreateArisanInput {
  name: string;
  description: string;
  category: string;
  maxMembers: number;
  contributionAmountUsdc: string;
  frequency: string;
  totalPeriods: number;
  startDate: string;
  drawMethod: string;
  eligibilityNotes?: string;
  rules?: string[];
}

export type ChainActionResult = {
  signature: string;
  explorerUrl: string;
  group?: ArisanGroup;
};

export interface ArisanService {
  listMyArisan(): Promise<ArisanGroup[]>;
  getById(id: string): Promise<ArisanGroup | null>;
  explore(filters?: {
    search?: string;
    category?: string;
    location?: string;
  }): Promise<ExploreArisan[]>;
  create(input: CreateArisanInput): Promise<ArisanGroup & ChainActionResult>;
  requestJoin(id: string): Promise<{
    success: boolean;
    message: string;
    signature?: string;
    explorerUrl?: string;
  }>;
  startGroup(id: string): Promise<ChainActionResult>;
  closeRound(id: string): Promise<ChainActionResult & { completed?: boolean }>;
  fetchOnChainState(id: string): Promise<OnChainArisanGroup | null>;
}
