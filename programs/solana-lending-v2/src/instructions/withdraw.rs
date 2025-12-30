use crate::borrow::calculate_accrued_interest;
use crate::error::LendingError;
use crate::helpers::transfer_from_pda_token_account;
use crate::state::{Bank, User};
use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken,
    token_interface::{Mint, TokenAccount, TokenInterface},
};

#[derive(Accounts)]
pub struct Withdraw<'info> {
    // what are the accounts I need for this instruction
    // user account ✅
    // user token account ✅
    // bank✅
    // bank token account✅
    // token program ✅
    // system program ✅
    // signer ✅
    // mint ✅
    // do we need anything else?
    pub signer: Signer<'info>,
    pub mint: InterfaceAccount<'info, Mint>,

    #[account(
        mut,
         seeds = [signer.key().as_ref()],
        bump
    )]
    pub user: Account<'info, User>,

    #[account(
        mut,
        seeds = [mint.key().as_ref()],
        bump
    )]
    pub bank: Account<'info, Bank>,

    #[account(
        mut,
        seeds = [b"treasury", mint.key().as_ref()],
        bump
    )]
    pub bank_token_account: InterfaceAccount<'info, TokenAccount>,

    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = signer,
        associated_token::token_program = token_program,
    )]
    pub user_token_account: InterfaceAccount<'info, TokenAccount>,

    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
    pub associated_token_program: Program<'info, AssociatedToken>,
}

// pub fn process_withdraw(context: Context<Withdraw>, amount: u64) -> Result<()> {
//     let bank = &mut context.accounts.bank;
//     let user = &mut context.accounts.user;
//     let user_token_account = &mut context.accounts.user_token_account;
//     let bank_token_account = &mut context.accounts.bank_token_account;

//     // perform cpi transfer
//     // calculate interest accrued
//     // withdraw amount and decrease user deposits
//     // update state

//     let deposited_value: u64;
//     if context.accounts.mint.to_account_info().key() == user.usdc_address {
//         deposited_value = user.deposited_usdc;
//     } else {
//         deposited_value = user.deposited_sol;
//     }

//     bank.total_deposits =
//         calculate_accrued_interest(bank.total_deposits, bank.interest_rate, user.last_updated)?;
//     let value_per_share = bank.total_deposits as f64 / bank.total_deposit_shares as f64;
//     let user_value = deposited_value as f64 / value_per_share;

//     require!(amount as f64 <= user_value, LendingError::InsufficientFunds);

//     let mint_key = context.accounts.mint.key();
//     let signer_seeds: &[&[&[u8]]] = &[&[
//         b"treasury",
//         mint_key.as_ref(),
//         &[context.bumps.bank_token_account],
//     ]];

//     transfer_from_pda_token_account(
//         bank_token_account,
//         user_token_account,
//         amount,
//         &context.accounts.mint,
//         bank_token_account,
//         &context.accounts.token_program,
//         signer_seeds,
//     )?;

//     let deposit_ratio = amount as f64 / bank.total_deposits as f64;
//     // say total_shares is 200
//     // user_shares = 200 * 0.4 = 80
//     let user_shares = (bank.total_deposit_shares as f64 * deposit_ratio as f64) as u64;

//     if context.accounts.mint.to_account_info().key() == user.usdc_address {
//         user.deposited_usdc = user
//             .deposited_usdc
//             .checked_sub(amount)
//             .ok_or(LendingError::MathError)?;
//         user.deposited_usdc_shares = user
//             .deposited_usdc_shares
//             .checked_sub(user_shares)
//             .ok_or(LendingError::MathError)?;
//     } else {
//         user.deposited_sol = user
//             .deposited_sol
//             .checked_sub(amount)
//             .ok_or(LendingError::MathError)?;
//         user.deposited_sol_shares = user
//             .deposited_sol_shares
//             .checked_sub(user_shares)
//             .ok_or(LendingError::MathError)?;
//     }

//     bank.total_deposits = bank
//         .total_deposits
//         .checked_sub(amount)
//         .ok_or(LendingError::MathError)?;
//     bank.total_deposit_shares = bank
//         .total_deposit_shares
//         .checked_sub(user_shares)
//         .ok_or(LendingError::MathError)?;
//     user.last_updated = Clock::get()?.unix_timestamp;

//     Ok(())
// }

pub fn process_withdraw(context: Context<Withdraw>, amount: u64) -> Result<()> {
    let bank = &mut context.accounts.bank;
    let user = &mut context.accounts.user;
    let user_token_account = &mut context.accounts.user_token_account;
    let bank_token_account = &mut context.accounts.bank_token_account;

    // Get user's shares based on the mint
    let user_shares: u64;
    if context.accounts.mint.to_account_info().key() == user.usdc_address {
        user_shares = user.deposited_usdc_shares;
    } else {
        user_shares = user.deposited_sol_shares;
    }

    // Calculate accrued interest
    bank.total_deposits =
        calculate_accrued_interest(bank.total_deposits, bank.interest_rate, user.last_updated)?;

    // Calculate value per share
    let value_per_share = bank.total_deposits as f64 / bank.total_deposit_shares as f64;

    // Calculate user's total value (shares * value per share)
    let user_value = user_shares as f64 * value_per_share;

    require!(amount as f64 <= user_value, LendingError::InsufficientFunds);

    let mint_key = context.accounts.mint.key();
    let signer_seeds: &[&[&[u8]]] = &[&[
        b"treasury",
        mint_key.as_ref(),
        &[context.bumps.bank_token_account],
    ]];

    transfer_from_pda_token_account(
        bank_token_account,
        user_token_account,
        amount,
        &context.accounts.mint,
        bank_token_account,
        &context.accounts.token_program,
        signer_seeds,
    )?;

    let deposit_ratio = amount as f64 / bank.total_deposits as f64;
    let shares_to_burn = (bank.total_deposit_shares as f64 * deposit_ratio) as u64;

    if context.accounts.mint.to_account_info().key() == user.usdc_address {
        user.deposited_usdc = user
            .deposited_usdc
            .checked_sub(amount)
            .ok_or(LendingError::MathError)?;
        user.deposited_usdc_shares = user
            .deposited_usdc_shares
            .checked_sub(shares_to_burn)
            .ok_or(LendingError::MathError)?;
    } else {
        user.deposited_sol = user
            .deposited_sol
            .checked_sub(amount)
            .ok_or(LendingError::MathError)?;
        user.deposited_sol_shares = user
            .deposited_sol_shares
            .checked_sub(shares_to_burn)
            .ok_or(LendingError::MathError)?;
    }

    bank.total_deposits = bank
        .total_deposits
        .checked_sub(amount)
        .ok_or(LendingError::MathError)?;
    bank.total_deposit_shares = bank
        .total_deposit_shares
        .checked_sub(shares_to_burn)
        .ok_or(LendingError::MathError)?;
    user.last_updated = Clock::get()?.unix_timestamp;

    Ok(())
}
