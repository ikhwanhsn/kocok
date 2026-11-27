use anchor_lang::prelude::*;

#[account]
#[derive(InitSpace)]
pub struct ArisanGroup {
    pub organizer: Pubkey,
    pub group_seed: [u8; 32],
    pub contribution_amount: u64,
    /// Collateral required from each member (including organizer). May equal contribution_amount.
    pub collateral_amount: u64,
    pub token_mint: Pubkey,
    pub max_members: u16,
    pub member_count: u16,
    pub current_round: u16,
    /// Set in `start_group` to `member_count` (one payout turn per member).
    pub total_rounds: u16,
    pub status: GroupStatus,
    pub round_status: RoundStatus,
    pub eligible_pool: u64,
    pub paid_count: u16,
    /// Members expected to pay or be covered this round (active + coverable
    /// defaulted). Reduced when a defaulted member has insufficient collateral.
    pub expected_payers: u16,
    pub winner: Pubkey,
    /// Unix timestamp after which unpaid members may be slashed.
    pub round_deadline: i64,
    pub round_duration_secs: i64,
    /// Join-order member wallets; optionally shuffled once at `start_group`.
    /// Pseudo-random via SlotHashes; Switchboard VRF on roadmap.
    #[max_len(20)]
    pub turn_order: Vec<Pubkey>,
    /// Index into `turn_order` for the next payout candidate. Advanced by
    /// `settle_draw`, which skips Defaulted (and already-won) members.
    pub turn_cursor: u16,
    pub bump: u8,
    pub vault_bump: u8,
    pub vault_authority_bump: u8,
    pub created_at: i64,
}

#[account]
#[derive(InitSpace)]
pub struct Member {
    pub group: Pubkey,
    pub wallet: Pubkey,
    pub status: MemberStatus,
    pub has_won: bool,
    pub won_round: u16,
    pub last_paid_round: u16,
    pub collateral_locked: u64,
    pub collateral_slashed: bool,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Contribution {
    pub group: Pubkey,
    pub member: Pubkey,
    pub round: u16,
    pub amount: u64,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace)]
pub enum GroupStatus {
    Open,
    Active,
    Completed,
    CancelledRefundable,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace)]
pub enum RoundStatus {
    Open,
    Collecting,
    ContributionsComplete,
    DrawSettled,
    PayoutCompleted,
    Completed,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace)]
pub enum MemberStatus {
    Active,
    Inactive,
    Defaulted,
}
