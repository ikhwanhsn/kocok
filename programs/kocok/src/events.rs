use anchor_lang::prelude::*;

#[event]
pub struct GroupInitialized {
    pub group: Pubkey,
    pub organizer: Pubkey,
    pub contribution_amount: u64,
    pub collateral_amount: u64,
    pub max_members: u16,
    pub round_duration_secs: i64,
}

#[event]
pub struct MemberJoined {
    pub group: Pubkey,
    pub member: Pubkey,
    pub member_count: u16,
}

#[event]
pub struct GroupStarted {
    pub group: Pubkey,
    pub total_rounds: u16,
    pub round_deadline: i64,
    pub turn_order: Vec<Pubkey>,
}

#[event]
pub struct ContributionDeposited {
    pub group: Pubkey,
    pub member: Pubkey,
    pub round: u16,
    pub amount: u64,
    pub paid_count: u16,
}

#[event]
pub struct DrawSettled {
    pub group: Pubkey,
    pub round: u16,
    pub winner: Pubkey,
}

#[event]
pub struct PayoutCompleted {
    pub group: Pubkey,
    pub round: u16,
    pub winner: Pubkey,
    pub amount: u64,
}

#[event]
pub struct RoundClosed {
    pub group: Pubkey,
    pub round: u16,
    pub group_status: u8,
    pub round_deadline: i64,
}

#[event]
pub struct MemberSlashed {
    pub group: Pubkey,
    pub member: Pubkey,
    pub round: u16,
    pub cover_amount: u64,
    pub paid_count: u16,
}

#[event]
pub struct CollateralWithdrawn {
    pub group: Pubkey,
    pub member: Pubkey,
    pub amount: u64,
}

#[event]
pub struct GroupCancelled {
    pub group: Pubkey,
    pub refundable: bool,
}

#[event]
pub struct RefundClaimed {
    pub group: Pubkey,
    pub member: Pubkey,
    pub contribution_amount: u64,
    pub collateral_amount: u64,
}
