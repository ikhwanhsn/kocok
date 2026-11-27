use anchor_lang::prelude::*;
use anchor_lang::solana_program::sysvar::slot_hashes;
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::token::{self, Mint, Token, TokenAccount, Transfer};

declare_id!("F8eSDVcr233fHdzkENbfoBpoWPXyeMGvNJd7n86DNY7c");

pub mod errors;
pub mod events;
pub mod state;

use errors::KocokError;
use events::*;
use state::*;

/// Max members matches `turn_order` `#[max_len(20)]`.
const MAX_MEMBERS_CAP: u16 = 20;

#[program]
pub mod kocok {
    use super::*;

    pub fn initialize_group(
        ctx: Context<InitializeGroup>,
        group_seed: [u8; 32],
        contribution_amount: u64,
        collateral_amount: u64,
        max_members: u16,
        round_duration_secs: i64,
    ) -> Result<()> {
        require!(contribution_amount > 0, KocokError::InvalidAmount);
        require!(collateral_amount > 0, KocokError::InvalidAmount);
        require!(
            max_members >= 3 && max_members <= MAX_MEMBERS_CAP,
            KocokError::InvalidParams
        );
        require!(round_duration_secs > 0, KocokError::InvalidParams);

        let collateral = collateral_amount;
        let cpi = CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            Transfer {
                from: ctx.accounts.organizer_ata.to_account_info(),
                to: ctx.accounts.vault.to_account_info(),
                authority: ctx.accounts.organizer.to_account_info(),
            },
        );
        token::transfer(cpi, collateral)?;

        let group_key = ctx.accounts.group.key();
        let organizer_key = ctx.accounts.organizer.key();
        let mint_key = ctx.accounts.token_mint.key();
        let group_bump = ctx.bumps.group;
        let vault_bump = ctx.bumps.vault;
        let vault_authority_bump = ctx.bumps.vault_authority;
        let member_bump = ctx.bumps.member;
        let now = Clock::get()?.unix_timestamp;

        let group = &mut ctx.accounts.group;
        group.organizer = organizer_key;
        group.group_seed = group_seed;
        group.contribution_amount = contribution_amount;
        group.collateral_amount = collateral_amount;
        group.token_mint = mint_key;
        group.max_members = max_members;
        group.member_count = 1;
        group.current_round = 0;
        group.total_rounds = 0;
        group.status = GroupStatus::Open;
        group.round_status = RoundStatus::Open;
        group.eligible_pool = 0;
        group.paid_count = 0;
        group.expected_payers = 0;
        group.winner = Pubkey::default();
        group.round_deadline = 0;
        group.round_duration_secs = round_duration_secs;
        group.turn_order = vec![organizer_key];
        group.turn_cursor = 0;
        group.bump = group_bump;
        group.vault_bump = vault_bump;
        group.vault_authority_bump = vault_authority_bump;
        group.created_at = now;

        let member = &mut ctx.accounts.member;
        member.group = group_key;
        member.wallet = organizer_key;
        member.status = MemberStatus::Active;
        member.has_won = false;
        member.won_round = 0;
        member.last_paid_round = 0;
        member.collateral_locked = collateral;
        member.collateral_slashed = false;
        member.bump = member_bump;

        emit!(GroupInitialized {
            group: group_key,
            organizer: organizer_key,
            contribution_amount,
            collateral_amount,
            max_members,
            round_duration_secs,
        });
        Ok(())
    }

    pub fn join_group(ctx: Context<JoinGroup>) -> Result<()> {
        let group = &mut ctx.accounts.group;
        require!(group.status == GroupStatus::Open, KocokError::GroupNotOpen);
        require!(
            group.member_count < group.max_members,
            KocokError::GroupFull
        );
        require!(
            ctx.accounts.token_mint.key() == group.token_mint,
            KocokError::InvalidMint
        );

        let collateral = group.collateral_amount;
        let cpi = CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            Transfer {
                from: ctx.accounts.member_ata.to_account_info(),
                to: ctx.accounts.vault.to_account_info(),
                authority: ctx.accounts.member_wallet.to_account_info(),
            },
        );
        token::transfer(cpi, collateral)?;

        let group_key = group.key();
        let wallet = ctx.accounts.member_wallet.key();
        let member_bump = ctx.bumps.member;

        group
            .turn_order
            .push(wallet);
        group.member_count = group
            .member_count
            .checked_add(1)
            .ok_or(KocokError::MathOverflow)?;

        let member_count = group.member_count;

        let member = &mut ctx.accounts.member;
        member.group = group_key;
        member.wallet = wallet;
        member.status = MemberStatus::Active;
        member.has_won = false;
        member.won_round = 0;
        member.last_paid_round = 0;
        member.collateral_locked = collateral;
        member.collateral_slashed = false;
        member.bump = member_bump;

        emit!(MemberJoined {
            group: group_key,
            member: wallet,
            member_count,
        });
        Ok(())
    }

    /// Lock membership, set `total_rounds = member_count`, optionally shuffle
    /// `turn_order` with SlotHashes entropy (pseudo-random; Switchboard VRF on roadmap).
    pub fn start_group(ctx: Context<StartGroup>) -> Result<()> {
        let group = &mut ctx.accounts.group;
        require!(
            ctx.accounts.organizer.key() == group.organizer,
            KocokError::Unauthorized
        );
        require!(group.status == GroupStatus::Open, KocokError::InvalidGroupStatus);
        require!(
            group.member_count == group.max_members,
            KocokError::GroupNotFull
        );
        require!(
            group.turn_order.len() == group.member_count as usize,
            KocokError::InvalidParams
        );

        // Pseudo-random Fisher–Yates using SlotHashes sysvar.
        // Documented: not VRF; Switchboard VRF on roadmap.
        let slot_hashes_ai = ctx.accounts.slot_hashes.to_account_info();
        let data = slot_hashes_ai.try_borrow_data()?;
        shuffle_turn_order(&mut group.turn_order, &data)?;

        let now = Clock::get()?.unix_timestamp;
        let deadline = now
            .checked_add(group.round_duration_secs)
            .ok_or(KocokError::MathOverflow)?;

        group.status = GroupStatus::Active;
        group.total_rounds = group.member_count;
        group.current_round = 1;
        group.round_status = RoundStatus::Collecting;
        group.paid_count = 0;
        group.expected_payers = group.member_count;
        group.eligible_pool = 0;
        group.winner = Pubkey::default();
        group.turn_cursor = 0;
        group.round_deadline = deadline;

        emit!(GroupStarted {
            group: group.key(),
            total_rounds: group.total_rounds,
            round_deadline: deadline,
            turn_order: group.turn_order.clone(),
        });
        Ok(())
    }

    pub fn deposit_contribution(ctx: Context<DepositContribution>, round: u16) -> Result<()> {
        let group = &mut ctx.accounts.group;
        require!(
            group.status == GroupStatus::Active,
            KocokError::InvalidGroupStatus
        );
        require!(
            group.round_status == RoundStatus::Collecting
                || group.round_status == RoundStatus::Open,
            KocokError::RoundNotCollecting
        );
        require!(round == group.current_round, KocokError::InvalidRound);
        require!(
            ctx.accounts.token_mint.key() == group.token_mint,
            KocokError::InvalidMint
        );
        require!(
            ctx.accounts.member.status == MemberStatus::Active,
            KocokError::MemberInactive
        );
        require!(
            ctx.accounts.member.last_paid_round < round,
            KocokError::DuplicateContribution
        );

        let amount = group.contribution_amount;
        let cpi = CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            Transfer {
                from: ctx.accounts.member_ata.to_account_info(),
                to: ctx.accounts.vault.to_account_info(),
                authority: ctx.accounts.member_wallet.to_account_info(),
            },
        );
        token::transfer(cpi, amount)?;

        let group_key = group.key();
        let member_wallet = ctx.accounts.member_wallet.key();
        let contribution_bump = ctx.bumps.contribution;

        let contribution = &mut ctx.accounts.contribution;
        contribution.group = group_key;
        contribution.member = member_wallet;
        contribution.round = round;
        contribution.amount = amount;
        contribution.bump = contribution_bump;

        ctx.accounts.member.last_paid_round = round;
        group.eligible_pool = group
            .eligible_pool
            .checked_add(amount)
            .ok_or(KocokError::MathOverflow)?;
        group.paid_count = group
            .paid_count
            .checked_add(1)
            .ok_or(KocokError::MathOverflow)?;

        if group.paid_count >= group.expected_payers {
            group.round_status = RoundStatus::ContributionsComplete;
        }

        emit!(ContributionDeposited {
            group: group_key,
            member: member_wallet,
            round,
            amount,
            paid_count: group.paid_count,
        });
        Ok(())
    }

    /// Deterministic rotation with default skip.
    ///
    /// Rule (see `docs/SMART_CONTRACT.md`): start at `turn_cursor`, walk
    /// `turn_order`, skip Defaulted (and already-won) members, pick the next
    /// Active member who has not won. Advance `turn_cursor` past the winner.
    /// Caller passes Member PDAs in `remaining_accounts` from the cursor
    /// through the chosen winner (inclusive), in turn order.
    pub fn settle_draw(ctx: Context<SettleDraw>) -> Result<()> {
        let group = &mut ctx.accounts.group;
        require!(
            group.status == GroupStatus::Active,
            KocokError::InvalidGroupStatus
        );
        require!(
            group.round_status == RoundStatus::ContributionsComplete,
            KocokError::InvalidRoundStatus
        );
        require!(group.current_round >= 1, KocokError::InvalidRound);

        let mut cursor = group.turn_cursor as usize;
        require!(
            cursor < group.turn_order.len(),
            KocokError::NoEligibleMembers
        );

        let group_key = group.key();
        let program_id = *ctx.program_id;
        let mut winner_key: Option<Pubkey> = None;
        let mut remaining_idx = 0usize;

        while cursor < group.turn_order.len() {
            let expected_wallet = group.turn_order[cursor];
            let acc_info = ctx
                .remaining_accounts
                .get(remaining_idx)
                .ok_or(KocokError::NoEligibleMembers)?;
            remaining_idx = remaining_idx
                .checked_add(1)
                .ok_or(KocokError::MathOverflow)?;

            let (expected_pda, _) = Pubkey::find_program_address(
                &[b"member", group_key.as_ref(), expected_wallet.as_ref()],
                &program_id,
            );
            require_keys_eq!(acc_info.key(), expected_pda);

            let data = acc_info.try_borrow_data()?;
            let member = Member::try_deserialize(&mut &data[..])
                .map_err(|_| error!(KocokError::NoEligibleMembers))?;
            require_keys_eq!(member.group, group_key);
            require_keys_eq!(member.wallet, expected_wallet);

            let eligible =
                member.status == MemberStatus::Active && !member.has_won;
            cursor = cursor
                .checked_add(1)
                .ok_or(KocokError::MathOverflow)?;

            if eligible {
                winner_key = Some(expected_wallet);
                break;
            }
            // Defaulted or already-won: forfeit / skip this slot.
        }

        let winner_key = winner_key.ok_or(KocokError::NoEligibleMembers)?;
        group.winner = winner_key;
        group.turn_cursor = cursor as u16;
        group.round_status = RoundStatus::DrawSettled;

        emit!(DrawSettled {
            group: group.key(),
            round: group.current_round,
            winner: winner_key,
        });
        Ok(())
    }

    pub fn payout_winner(ctx: Context<PayoutWinner>) -> Result<()> {
        let group = &mut ctx.accounts.group;
        require!(
            group.round_status == RoundStatus::DrawSettled,
            KocokError::InvalidRoundStatus
        );
        require!(
            ctx.accounts.winner.key() == group.winner,
            KocokError::InvalidWinner
        );
        require!(
            ctx.accounts.winner_member.wallet == group.winner,
            KocokError::InvalidWinner
        );
        require!(!ctx.accounts.winner_member.has_won, KocokError::AlreadyWon);
        require!(
            ctx.accounts.winner_member.status == MemberStatus::Active,
            KocokError::MemberInactive
        );
        require!(group.eligible_pool > 0, KocokError::EmptyPool);

        let amount = group.eligible_pool;
        let group_key = group.key();
        let bump = group.vault_authority_bump;
        let seeds: &[&[u8]] = &[b"vault_authority", group_key.as_ref(), &[bump]];
        let signer = &[seeds];

        let cpi = CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            Transfer {
                from: ctx.accounts.vault.to_account_info(),
                to: ctx.accounts.winner_ata.to_account_info(),
                authority: ctx.accounts.vault_authority.to_account_info(),
            },
            signer,
        );
        token::transfer(cpi, amount)?;

        let round = group.current_round;
        let winner = group.winner;
        group.eligible_pool = 0;
        group.round_status = RoundStatus::PayoutCompleted;

        let winner_member = &mut ctx.accounts.winner_member;
        winner_member.has_won = true;
        winner_member.won_round = round;

        emit!(PayoutCompleted {
            group: group_key,
            round,
            winner,
            amount,
        });
        Ok(())
    }

    pub fn close_round(ctx: Context<CloseRound>) -> Result<()> {
        let group = &mut ctx.accounts.group;
        require!(
            group.round_status == RoundStatus::PayoutCompleted,
            KocokError::InvalidRoundStatus
        );
        require!(
            ctx.accounts.organizer.key() == group.organizer,
            KocokError::Unauthorized
        );

        let mut deadline = group.round_deadline;
        // Finish when all scheduled rounds are done, or when turn_cursor has
        // walked past every turn_order slot (remaining members are defaulted
        // or already won — no further payouts possible).
        let turns_exhausted =
            (group.turn_cursor as usize) >= group.turn_order.len();
        if group.current_round >= group.total_rounds || turns_exhausted {
            group.status = GroupStatus::Completed;
            group.round_status = RoundStatus::Completed;
        } else {
            group.current_round = group
                .current_round
                .checked_add(1)
                .ok_or(KocokError::MathOverflow)?;
            group.round_status = RoundStatus::Collecting;
            group.paid_count = 0;
            group.expected_payers = group.member_count;
            group.winner = Pubkey::default();
            group.eligible_pool = 0;
            let now = Clock::get()?.unix_timestamp;
            deadline = now
                .checked_add(group.round_duration_secs)
                .ok_or(KocokError::MathOverflow)?;
            group.round_deadline = deadline;
        }

        emit!(RoundClosed {
            group: group.key(),
            round: group.current_round,
            group_status: group.status as u8,
            round_deadline: deadline,
        });
        Ok(())
    }

    /// After `round_deadline`, anyone may cover an unpaid member from collateral.
    ///
    /// Allowed for `Active` and already-`Defaulted` members each round while
    /// `collateral_locked >= contribution_amount`. If collateral is insufficient,
    /// they are counted as covered with 0 and `expected_payers` is reduced so the
    /// round can still complete.
    pub fn slash_and_cover(ctx: Context<SlashAndCover>) -> Result<()> {
        let group = &mut ctx.accounts.group;
        require!(
            group.status == GroupStatus::Active,
            KocokError::InvalidGroupStatus
        );
        require!(
            group.round_status == RoundStatus::Collecting
                || group.round_status == RoundStatus::Open,
            KocokError::RoundNotCollecting
        );

        let now = Clock::get()?.unix_timestamp;
        require!(now >= group.round_deadline, KocokError::DeadlineNotPassed);

        let member = &mut ctx.accounts.member;
        require!(
            member.status == MemberStatus::Active
                || member.status == MemberStatus::Defaulted,
            KocokError::MemberInactive
        );
        require!(
            member.last_paid_round < group.current_round,
            KocokError::AlreadyPaid
        );

        let cover = group.contribution_amount;
        let mut cover_amount = 0u64;

        if member.collateral_locked >= cover {
            member.collateral_locked = member
                .collateral_locked
                .checked_sub(cover)
                .ok_or(KocokError::MathOverflow)?;
            cover_amount = cover;
            group.eligible_pool = group
                .eligible_pool
                .checked_add(cover)
                .ok_or(KocokError::MathOverflow)?;
            group.paid_count = group
                .paid_count
                .checked_add(1)
                .ok_or(KocokError::MathOverflow)?;
        } else {
            // Insufficient collateral: covered with 0; drop from expected payers.
            group.expected_payers = group
                .expected_payers
                .checked_sub(1)
                .ok_or(KocokError::MathOverflow)?;
        }

        member.collateral_slashed = true;
        member.last_paid_round = group.current_round;
        let first_default = member.status != MemberStatus::Defaulted;
        member.status = MemberStatus::Defaulted;
        // Forfeit an unwon defaulted member's payout slot so later rounds are
        // not reserved for them (settle_draw also skips Defaulted via turn_cursor).
        if first_default && !member.has_won && group.total_rounds > group.current_round {
            group.total_rounds = group.total_rounds.saturating_sub(1);
        }

        if group.paid_count >= group.expected_payers {
            group.round_status = RoundStatus::ContributionsComplete;
        }

        emit!(MemberSlashed {
            group: group.key(),
            member: member.wallet,
            round: group.current_round,
            cover_amount,
            paid_count: group.paid_count,
        });
        Ok(())
    }

    /// After group Completed, members withdraw any remaining `collateral_locked`
    /// (including leftover after partial slashing).
    pub fn withdraw_collateral(ctx: Context<WithdrawCollateral>) -> Result<()> {
        let group = &ctx.accounts.group;
        require!(
            group.status == GroupStatus::Completed,
            KocokError::InvalidGroupStatus
        );

        let member = &mut ctx.accounts.member;
        require!(member.collateral_locked > 0, KocokError::NoCollateral);

        let amount = member.collateral_locked;
        let group_key = group.key();
        let bump = group.vault_authority_bump;
        let seeds: &[&[u8]] = &[b"vault_authority", group_key.as_ref(), &[bump]];
        let signer = &[seeds];

        let cpi = CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            Transfer {
                from: ctx.accounts.vault.to_account_info(),
                to: ctx.accounts.member_ata.to_account_info(),
                authority: ctx.accounts.vault_authority.to_account_info(),
            },
            signer,
        );
        token::transfer(cpi, amount)?;

        member.collateral_locked = 0;

        emit!(CollateralWithdrawn {
            group: group_key,
            member: member.wallet,
            amount,
        });
        Ok(())
    }

    /// Cancel is allowed only while `status == Open` (before `start_group`).
    /// After the group has started, cancellation is rejected so members who have
    /// not yet won cannot lose earlier-round contributions via organizer cancel.
    /// Members then `claim_refund` for contribution (if any) + remaining collateral.
    /// Organizer cannot sweep the vault.
    pub fn cancel_group(ctx: Context<CancelGroup>) -> Result<()> {
        let group = &mut ctx.accounts.group;
        require!(
            ctx.accounts.organizer.key() == group.organizer,
            KocokError::Unauthorized
        );
        require!(
            group.status == GroupStatus::Open,
            KocokError::CannotCancel
        );

        // Collateral remains locked until claim_refund.
        let refundable = true;
        group.status = GroupStatus::CancelledRefundable;

        emit!(GroupCancelled {
            group: group.key(),
            refundable,
        });
        Ok(())
    }

    /// Refund current-round contribution (if present) and locked collateral.
    /// Rejects contribution PDAs for older rounds; prevents double refund.
    pub fn claim_refund(ctx: Context<ClaimRefund>) -> Result<()> {
        let group = &mut ctx.accounts.group;
        require!(
            group.status == GroupStatus::CancelledRefundable,
            KocokError::InvalidGroupStatus
        );

        let member = &mut ctx.accounts.member;
        require!(
            member.wallet == ctx.accounts.member_wallet.key(),
            KocokError::Unauthorized
        );

        let mut contribution_refund = 0u64;
        if let Some(contribution) = ctx.accounts.contribution.as_mut() {
            require!(
                contribution.member == ctx.accounts.member_wallet.key(),
                KocokError::Unauthorized
            );
            require!(
                contribution.group == group.key(),
                KocokError::Unauthorized
            );
            require!(
                contribution.round == group.current_round,
                KocokError::InvalidRefundRound
            );
            require!(contribution.amount > 0, KocokError::AlreadyRefunded);

            let round_bytes = group.current_round.to_le_bytes();
            let (expected, bump) = Pubkey::find_program_address(
                &[
                    b"contribution",
                    group.key().as_ref(),
                    ctx.accounts.member_wallet.key().as_ref(),
                    round_bytes.as_ref(),
                ],
                ctx.program_id,
            );
            require_keys_eq!(contribution.key(), expected);
            require!(contribution.bump == bump, KocokError::Unauthorized);

            contribution_refund = contribution.amount;
            contribution.amount = 0;
            group.eligible_pool = group
                .eligible_pool
                .checked_sub(contribution_refund)
                .ok_or(KocokError::MathOverflow)?;
        }

        // Return any remaining locked collateral, including leftovers after slash.
        let collateral_refund = member.collateral_locked;
        require!(
            contribution_refund > 0 || collateral_refund > 0,
            KocokError::AlreadyRefunded
        );

        member.collateral_locked = 0;

        let total = contribution_refund
            .checked_add(collateral_refund)
            .ok_or(KocokError::MathOverflow)?;

        let group_key = group.key();
        let bump = group.vault_authority_bump;
        let seeds: &[&[u8]] = &[b"vault_authority", group_key.as_ref(), &[bump]];
        let signer = &[seeds];

        let cpi = CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            Transfer {
                from: ctx.accounts.vault.to_account_info(),
                to: ctx.accounts.member_ata.to_account_info(),
                authority: ctx.accounts.vault_authority.to_account_info(),
            },
            signer,
        );
        token::transfer(cpi, total)?;

        emit!(RefundClaimed {
            group: group_key,
            member: ctx.accounts.member_wallet.key(),
            contribution_amount: contribution_refund,
            collateral_amount: collateral_refund,
        });
        Ok(())
    }
}

/// Fisher–Yates shuffle seeded from SlotHashes account bytes.
fn shuffle_turn_order(order: &mut [Pubkey], slot_hashes_data: &[u8]) -> Result<()> {
    let n = order.len();
    if n <= 1 {
        return Ok(());
    }

    let mut entropy = [0u8; 32];
    // SlotHashes layout: u64 len + entries of (u64 slot, Hash 32 bytes).
    if slot_hashes_data.len() >= 48 {
        entropy.copy_from_slice(&slot_hashes_data[16..48]);
    } else if slot_hashes_data.len() >= 32 {
        entropy.copy_from_slice(&slot_hashes_data[slot_hashes_data.len() - 32..]);
    } else {
        return err!(KocokError::InvalidParams);
    }

    for i in (1..n).rev() {
        let mut buf = [0u8; 8];
        for j in 0..8 {
            buf[j] = entropy[(i + j) % 32] ^ (i as u8).wrapping_mul(31);
        }
        let val = u64::from_le_bytes(buf);
        let j = (val as usize) % (i + 1);
        order.swap(i, j);
        for k in 0..32 {
            entropy[k] = entropy[k]
                .wrapping_add(buf[k % 8])
                .wrapping_mul(17)
                .wrapping_add(i as u8);
        }
    }
    Ok(())
}

#[derive(Accounts)]
#[instruction(group_seed: [u8; 32])]
pub struct InitializeGroup<'info> {
    #[account(mut)]
    pub organizer: Signer<'info>,
    pub token_mint: Account<'info, Mint>,
    #[account(
        init,
        payer = organizer,
        space = 8 + ArisanGroup::INIT_SPACE,
        seeds = [b"group", organizer.key().as_ref(), group_seed.as_ref()],
        bump
    )]
    pub group: Account<'info, ArisanGroup>,
    /// CHECK: PDA authority for vault
    #[account(
        seeds = [b"vault_authority", group.key().as_ref()],
        bump
    )]
    pub vault_authority: UncheckedAccount<'info>,
    #[account(
        init,
        payer = organizer,
        seeds = [b"vault", group.key().as_ref()],
        bump,
        token::mint = token_mint,
        token::authority = vault_authority
    )]
    pub vault: Account<'info, TokenAccount>,
    #[account(
        init,
        payer = organizer,
        space = 8 + Member::INIT_SPACE,
        seeds = [b"member", group.key().as_ref(), organizer.key().as_ref()],
        bump
    )]
    pub member: Account<'info, Member>,
    #[account(
        mut,
        constraint = organizer_ata.owner == organizer.key() @ KocokError::Unauthorized,
        constraint = organizer_ata.mint == token_mint.key() @ KocokError::InvalidMint
    )]
    pub organizer_ata: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
    pub rent: Sysvar<'info, Rent>,
}

#[derive(Accounts)]
pub struct JoinGroup<'info> {
    #[account(mut)]
    pub member_wallet: Signer<'info>,
    #[account(mut)]
    pub group: Account<'info, ArisanGroup>,
    #[account(
        init,
        payer = member_wallet,
        space = 8 + Member::INIT_SPACE,
        seeds = [b"member", group.key().as_ref(), member_wallet.key().as_ref()],
        bump
    )]
    pub member: Account<'info, Member>,
    #[account(constraint = token_mint.key() == group.token_mint @ KocokError::InvalidMint)]
    pub token_mint: Account<'info, Mint>,
    #[account(
        mut,
        constraint = member_ata.owner == member_wallet.key() @ KocokError::Unauthorized,
        constraint = member_ata.mint == group.token_mint @ KocokError::InvalidMint
    )]
    pub member_ata: Account<'info, TokenAccount>,
    #[account(
        mut,
        seeds = [b"vault", group.key().as_ref()],
        bump = group.vault_bump
    )]
    pub vault: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct StartGroup<'info> {
    pub organizer: Signer<'info>,
    #[account(mut, has_one = organizer)]
    pub group: Account<'info, ArisanGroup>,
    /// CHECK: SlotHashes sysvar for pseudo-random turn_order shuffle
    #[account(address = slot_hashes::ID)]
    pub slot_hashes: UncheckedAccount<'info>,
}

#[derive(Accounts)]
#[instruction(round: u16)]
pub struct DepositContribution<'info> {
    #[account(mut)]
    pub member_wallet: Signer<'info>,
    #[account(mut)]
    pub group: Account<'info, ArisanGroup>,
    #[account(
        mut,
        seeds = [b"member", group.key().as_ref(), member_wallet.key().as_ref()],
        bump = member.bump,
        has_one = group,
        constraint = member.wallet == member_wallet.key() @ KocokError::Unauthorized
    )]
    pub member: Account<'info, Member>,
    #[account(
        init,
        payer = member_wallet,
        space = 8 + Contribution::INIT_SPACE,
        seeds = [
            b"contribution",
            group.key().as_ref(),
            member_wallet.key().as_ref(),
            &round.to_le_bytes()
        ],
        bump
    )]
    pub contribution: Account<'info, Contribution>,
    #[account(constraint = token_mint.key() == group.token_mint @ KocokError::InvalidMint)]
    pub token_mint: Account<'info, Mint>,
    #[account(
        mut,
        constraint = member_ata.owner == member_wallet.key() @ KocokError::Unauthorized,
        constraint = member_ata.mint == group.token_mint @ KocokError::InvalidMint
    )]
    pub member_ata: Account<'info, TokenAccount>,
    #[account(
        mut,
        seeds = [b"vault", group.key().as_ref()],
        bump = group.vault_bump
    )]
    pub vault: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct SettleDraw<'info> {
    pub settler: Signer<'info>,
    #[account(mut)]
    pub group: Account<'info, ArisanGroup>,
}

#[derive(Accounts)]
pub struct PayoutWinner<'info> {
    pub payer: Signer<'info>,
    #[account(mut)]
    pub group: Account<'info, ArisanGroup>,
    /// CHECK: must equal settled winner
    #[account(constraint = winner.key() == group.winner @ KocokError::InvalidWinner)]
    pub winner: UncheckedAccount<'info>,
    #[account(
        mut,
        seeds = [b"member", group.key().as_ref(), winner.key().as_ref()],
        bump = winner_member.bump,
        constraint = winner_member.wallet == winner.key() @ KocokError::InvalidWinner,
        constraint = winner_member.group == group.key() @ KocokError::InvalidWinner
    )]
    pub winner_member: Account<'info, Member>,
    /// CHECK: vault authority PDA
    #[account(
        seeds = [b"vault_authority", group.key().as_ref()],
        bump = group.vault_authority_bump
    )]
    pub vault_authority: UncheckedAccount<'info>,
    #[account(
        mut,
        seeds = [b"vault", group.key().as_ref()],
        bump = group.vault_bump
    )]
    pub vault: Account<'info, TokenAccount>,
    #[account(constraint = token_mint.key() == group.token_mint @ KocokError::InvalidMint)]
    pub token_mint: Account<'info, Mint>,
    #[account(
        mut,
        associated_token::mint = token_mint,
        associated_token::authority = winner
    )]
    pub winner_ata: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
}

#[derive(Accounts)]
pub struct CloseRound<'info> {
    pub organizer: Signer<'info>,
    #[account(mut, has_one = organizer)]
    pub group: Account<'info, ArisanGroup>,
}

#[derive(Accounts)]
pub struct SlashAndCover<'info> {
    pub caller: Signer<'info>,
    #[account(mut)]
    pub group: Account<'info, ArisanGroup>,
    #[account(
        mut,
        seeds = [b"member", group.key().as_ref(), member.wallet.as_ref()],
        bump = member.bump,
        has_one = group
    )]
    pub member: Account<'info, Member>,
}

#[derive(Accounts)]
pub struct WithdrawCollateral<'info> {
    #[account(mut)]
    pub member_wallet: Signer<'info>,
    #[account(mut)]
    pub group: Account<'info, ArisanGroup>,
    #[account(
        mut,
        seeds = [b"member", group.key().as_ref(), member_wallet.key().as_ref()],
        bump = member.bump,
        has_one = group,
        constraint = member.wallet == member_wallet.key() @ KocokError::Unauthorized
    )]
    pub member: Account<'info, Member>,
    /// CHECK: vault authority PDA
    #[account(
        seeds = [b"vault_authority", group.key().as_ref()],
        bump = group.vault_authority_bump
    )]
    pub vault_authority: UncheckedAccount<'info>,
    #[account(
        mut,
        seeds = [b"vault", group.key().as_ref()],
        bump = group.vault_bump
    )]
    pub vault: Account<'info, TokenAccount>,
    #[account(
        mut,
        constraint = member_ata.owner == member_wallet.key() @ KocokError::Unauthorized,
        constraint = member_ata.mint == group.token_mint @ KocokError::InvalidMint
    )]
    pub member_ata: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct CancelGroup<'info> {
    pub organizer: Signer<'info>,
    #[account(mut, has_one = organizer)]
    pub group: Account<'info, ArisanGroup>,
}

#[derive(Accounts)]
pub struct ClaimRefund<'info> {
    #[account(mut)]
    pub member_wallet: Signer<'info>,
    #[account(mut)]
    pub group: Account<'info, ArisanGroup>,
    #[account(
        mut,
        seeds = [b"member", group.key().as_ref(), member_wallet.key().as_ref()],
        bump = member.bump,
        has_one = group,
        constraint = member.wallet == member_wallet.key() @ KocokError::Unauthorized
    )]
    pub member: Account<'info, Member>,
    /// Optional current-round contribution PDA — ownership/round/PDA checked in handler.
    #[account(mut)]
    pub contribution: Option<Account<'info, Contribution>>,
    /// CHECK: vault authority
    #[account(
        seeds = [b"vault_authority", group.key().as_ref()],
        bump = group.vault_authority_bump
    )]
    pub vault_authority: UncheckedAccount<'info>,
    #[account(
        mut,
        seeds = [b"vault", group.key().as_ref()],
        bump = group.vault_bump
    )]
    pub vault: Account<'info, TokenAccount>,
    #[account(
        mut,
        constraint = member_ata.owner == member_wallet.key() @ KocokError::Unauthorized,
        constraint = member_ata.mint == group.token_mint @ KocokError::InvalidMint
    )]
    pub member_ata: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}
