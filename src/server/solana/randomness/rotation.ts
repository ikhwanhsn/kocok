import type {
  RandomnessProvider,
  RandomnessRequestResult,
  RandomnessSettleResult,
} from "./provider";

/**
 * Default demo / Devnet provider aligned with on-chain `settle_draw`
 * (walk `turn_order` from `turn_cursor`, skip Defaulted). Does not fabricate
 * Switchboard proofs.
 */
export class RotationRandomnessProvider implements RandomnessProvider {
  readonly name = "rotation";

  async checkConfigured() {
    return { ok: true as const };
  }

  async requestRandomness(input: {
    groupId: string;
    roundNumber: number;
    eligibleWallets: string[];
  }): Promise<RandomnessRequestResult> {
    return {
      requestId: `rotation:${input.groupId}:${input.roundNumber}`,
      randomnessAccount: undefined,
    };
  }

  async settle(input: {
    requestId: string;
    eligibleWallets: string[];
  }): Promise<RandomnessSettleResult> {
    if (input.eligibleWallets.length === 0) {
      throw new Error("No eligible wallets for rotation settle");
    }
    // On-chain settle_draw uses turn_cursor + skip-defaulted; eligible list here is informational.
    const winnerWallet = input.eligibleWallets[0]!;
    return {
      value: new Uint8Array(32),
      winnerWallet,
      proofRef: input.requestId,
    };
  }
}
