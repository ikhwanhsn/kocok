export type RandomnessRequestResult = {
  requestId: string;
  randomnessAccount?: string;
  /** Present when the provider cannot complete on-chain request yet */
  blocker?: string;
};

export type RandomnessSettleResult = {
  value: Uint8Array;
  proofRef?: string;
  winnerWallet: string;
};

export interface RandomnessProvider {
  readonly name: string;
  checkConfigured(): Promise<{ ok: boolean; reason?: string }>;
  requestRandomness(input: {
    groupId: string;
    roundNumber: number;
    eligibleWallets: string[];
  }): Promise<RandomnessRequestResult>;
  /**
   * Settle must verify provider proof on-chain in production.
   * Implementations must never invent a verifiable proof.
   */
  settle?(input: {
    requestId: string;
    eligibleWallets: string[];
  }): Promise<RandomnessSettleResult>;
}
