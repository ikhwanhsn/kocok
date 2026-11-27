use anchor_lang::prelude::*;

#[error_code]
pub enum KocokError {
    #[msg("Invalid contribution or collateral amount")]
    InvalidAmount,
    #[msg("Invalid group parameters")]
    InvalidParams,
    #[msg("Group is not open for joining")]
    GroupNotOpen,
    #[msg("Group member capacity exceeded")]
    GroupFull,
    #[msg("Invalid group status for this instruction")]
    InvalidGroupStatus,
    #[msg("Round is not collecting contributions")]
    RoundNotCollecting,
    #[msg("Invalid round number")]
    InvalidRound,
    #[msg("Token mint mismatch")]
    InvalidMint,
    #[msg("Member is inactive or defaulted")]
    MemberInactive,
    #[msg("Duplicate contribution for this round")]
    DuplicateContribution,
    #[msg("Not all required contributions are complete")]
    ContributionsIncomplete,
    #[msg("Unauthorized")]
    Unauthorized,
    #[msg("Invalid round status for this instruction")]
    InvalidRoundStatus,
    #[msg("No eligible members / empty turn order")]
    NoEligibleMembers,
    #[msg("Winner does not match settled draw")]
    InvalidWinner,
    #[msg("Pool is empty")]
    EmptyPool,
    #[msg("Cannot cancel group in current state")]
    CannotCancel,
    #[msg("Contribution or collateral already refunded")]
    AlreadyRefunded,
    #[msg("Arithmetic overflow")]
    MathOverflow,
    #[msg("Group is not full; cannot start")]
    GroupNotFull,
    #[msg("Round deadline has not passed")]
    DeadlineNotPassed,
    #[msg("Member already paid this round")]
    AlreadyPaid,
    #[msg("Member has no locked collateral or already slashed")]
    NoCollateral,
    #[msg("Refund only allowed for the current round contribution")]
    InvalidRefundRound,
    #[msg("Member already won a round")]
    AlreadyWon,
}
