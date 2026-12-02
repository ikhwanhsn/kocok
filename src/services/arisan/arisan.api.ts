import { PublicKey } from "@solana/web3.js";
import { apiFetch } from "@/lib/api-client";
import {
  explorerTxUrl,
  fetchOnChainArisanGroup,
  getClientConnection,
  getClientUsdcMint,
  initializeGroup,
  joinGroup as joinGroupOnChain,
  requireProgramSigner,
  roundDurationSecsFromFrequency,
  startGroup as startGroupOnChain,
  closeRound as closeRoundOnChain,
} from "@/lib/solana";
import type { ArisanGroup, ExploreArisan } from "@/types/arisan";
import type {
  ArisanService,
  ChainActionResult,
  CreateArisanInput,
} from "./arisan.interface";
import { t } from "@/i18n";

type CreateResponse = ArisanGroup & {
  groupSeed?: string | null;
  groupPda?: string | null;
  vaultPda?: string | null;
  tokenMint?: string | null;
  note?: string;
};

export const arisanApiService: ArisanService = {
  async listMyArisan(): Promise<ArisanGroup[]> {
    return apiFetch<ArisanGroup[]>("/api/groups?mine=1");
  },

  async getById(id: string): Promise<ArisanGroup | null> {
    try {
      return await apiFetch<ArisanGroup>(`/api/groups/${id}`);
    } catch {
      return null;
    }
  },

  async explore(filters): Promise<ExploreArisan[]> {
    const params = new URLSearchParams({ public: "1" });
    if (filters?.search) params.set("search", filters.search);
    if (filters?.category) params.set("category", filters.category);
    if (filters?.location) params.set("location", filters.location);
    return apiFetch<ExploreArisan[]>(`/api/groups?${params.toString()}`);
  },

  async create(input: CreateArisanInput) {
    // Link Phantom/Solflare before POST so requireWalletUser can derive the PDA.
    const signer = await requireProgramSigner();

    const created = await apiFetch<CreateResponse>("/api/groups", {
      method: "POST",
      body: JSON.stringify({
        name: input.name,
        description: input.description,
        category: input.category,
        maxMembers: input.maxMembers,
        contributionAmountUsdc: input.contributionAmountUsdc,
        frequency: input.frequency,
        totalPeriods: input.totalPeriods,
        startDate: input.startDate,
        drawMethod: input.drawMethod,
        eligibilityNotes: input.eligibilityNotes,
        rules: input.rules,
      }),
    });

    if (!created.groupSeed || !created.groupPda) {
      return {
        ...created,
        signature: "",
        explorerUrl: "",
      };
    }

    const connection = getClientConnection();
    const groupSeed = Buffer.from(created.groupSeed, "base64");
    const contributionAmount = BigInt(String(created.contributionAmount));
    const tokenMint = created.tokenMint
      ? new PublicKey(created.tokenMint)
      : getClientUsdcMint();

    const sent = await initializeGroup(connection, signer, {
      groupSeed,
      contributionAmount,
      collateralAmount: contributionAmount,
      maxMembers: created.maxMembers,
      roundDurationSecs: roundDurationSecsFromFrequency(input.frequency),
      tokenMint,
    });

    const confirmed = await apiFetch<ArisanGroup & { signature?: string }>(
      "/api/groups",
      {
        method: "POST",
        body: JSON.stringify({
          groupId: created.id,
          signature: sent.signature,
          groupPda: sent.groupPda,
        }),
      }
    );

    return {
      ...confirmed,
      signature: sent.signature,
      explorerUrl: explorerTxUrl(sent.signature),
    };
  },

  async requestJoin(id: string) {
    const group = await this.getById(id);
    if (!group?.onChainGroupAddress) {
      throw new Error(t("This group hasn't been initialized on-chain", "Grup belum diinisialisasi on-chain"));
    }

    const signer = await requireProgramSigner();
    const connection = getClientConnection();
    const tokenMint = group.tokenMint
      ? new PublicKey(group.tokenMint)
      : getClientUsdcMint();

    const sent = await joinGroupOnChain(connection, signer, {
      groupPda: new PublicKey(group.onChainGroupAddress),
      tokenMint,
    });

    const result = await apiFetch<{
      success: boolean;
      message: string;
      signature?: string;
      explorerUrl?: string;
    }>(`/api/groups/${id}/join`, {
      method: "POST",
      body: JSON.stringify({ signature: sent.signature }),
    });

    return {
      ...result,
      signature: sent.signature,
      explorerUrl: result.explorerUrl ?? explorerTxUrl(sent.signature),
    };
  },

  async startGroup(id: string): Promise<ChainActionResult> {
    const group = await this.getById(id);
    if (!group?.onChainGroupAddress) {
      throw new Error(t("This group has no on-chain address yet", "Grup belum punya alamat on-chain"));
    }

    const signer = await requireProgramSigner();
    const connection = getClientConnection();
    const sent = await startGroupOnChain(connection, signer, {
      groupPda: new PublicKey(group.onChainGroupAddress),
    });

    const result = await apiFetch<{
      signature: string;
      explorerUrl: string;
      group?: ArisanGroup;
    }>(`/api/groups/${id}/start`, {
      method: "POST",
      body: JSON.stringify({ signature: sent.signature }),
    });

    return {
      signature: sent.signature,
      explorerUrl: result.explorerUrl ?? explorerTxUrl(sent.signature),
      group: result.group,
    };
  },

  async closeRound(id: string) {
    const group = await this.getById(id);
    if (!group?.onChainGroupAddress) {
      throw new Error(t("This group has no on-chain address yet", "Grup belum punya alamat on-chain"));
    }

    const signer = await requireProgramSigner();
    const connection = getClientConnection();
    const sent = await closeRoundOnChain(connection, signer, {
      groupPda: new PublicKey(group.onChainGroupAddress),
    });

    const result = await apiFetch<{
      signature: string;
      explorerUrl: string;
      completed?: boolean;
      group?: ArisanGroup;
    }>(`/api/groups/${id}/rounds/close`, {
      method: "POST",
      body: JSON.stringify({ signature: sent.signature }),
    });

    return {
      signature: sent.signature,
      explorerUrl: result.explorerUrl ?? explorerTxUrl(sent.signature),
      completed: result.completed,
      group: result.group,
    };
  },

  async fetchOnChainState(id: string) {
    const group = await this.getById(id);
    if (!group?.onChainGroupAddress) return null;
    return fetchOnChainArisanGroup(group.onChainGroupAddress);
  },
};
