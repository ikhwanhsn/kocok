import type { RandomnessProvider, RandomnessRequestResult } from "./provider";

/**
 * Safe stub when Switchboard env vars are missing.
 * Does NOT produce fake VRF proofs or winners.
 */
export class UnconfiguredRandomnessProvider implements RandomnessProvider {
  readonly name = "switchboard-unconfigured";

  async checkConfigured() {
    return {
      ok: false as const,
      reason:
        "Set SWITCHBOARD_PROGRAM_ID and SWITCHBOARD_QUEUE from current Switchboard Solana docs, then redeploy.",
    };
  }

  async requestRandomness(): Promise<RandomnessRequestResult> {
    return {
      requestId: `blocked-${Date.now()}`,
      blocker:
        "Switchboard VRF not configured. Draw request recorded as blocked; no winner selected.",
    };
  }
}
