import { getEnv } from "@/server/env";
import type { RandomnessProvider, RandomnessRequestResult } from "./provider";

/**
 * Switchboard on-demand randomness adapter.
 *
 * Integration follows:
 * https://docs.switchboard.xyz/docs-by-chain/solana-svm/randomness
 *
 * Full commit/reveal + on-chain settle lives in the Anchor program
 * (`request_draw` / `settle_draw`). This TypeScript provider orchestrates
 * configuration checks and returns account references for the client.
 *
 * It does not fabricate randomness values.
 */
export class SwitchboardRandomnessProvider implements RandomnessProvider {
  readonly name = "switchboard";

  async checkConfigured() {
    const env = getEnv();
    if (!env.SWITCHBOARD_PROGRAM_ID || !env.SWITCHBOARD_QUEUE) {
      return {
        ok: false as const,
        reason: "Missing SWITCHBOARD_PROGRAM_ID or SWITCHBOARD_QUEUE",
      };
    }
    return { ok: true as const };
  }

  async requestRandomness(input: {
    groupId: string;
    roundNumber: number;
    eligibleWallets: string[];
  }): Promise<RandomnessRequestResult> {
    const env = getEnv();
    // Client/relayer must create the Switchboard randomness account via SDK
    // and submit the program `request_draw` instruction. We return a bound id.
    const requestId = `sb:${input.groupId}:${input.roundNumber}:${Date.now()}`;
    return {
      requestId,
      randomnessAccount: undefined,
      blocker:
        env.SWITCHBOARD_CROSSBAR_URL
          ? undefined
          : "CROSSBAR URL optional; ensure oracle resolve path is wired in the Anchor settle flow before claiming VRF complete.",
    };
  }
}
