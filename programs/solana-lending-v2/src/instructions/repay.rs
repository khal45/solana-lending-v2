use crate::calculate_accrued_interest;
use crate::error::LendingError;
use crate::helpers::transfer_from_user_token_account;
use crate::state::{Bank, User};
use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken,
    token_interface::{Mint, TokenAccount, TokenInterface},
};

#[derive(Accounts)]
pub struct Repay<'info> {
    #[account(mut)]
    pub signer: Signer<'info>,
    pub mint: InterfaceAccount<'info, Mint>,

    #[account(
        mut,
        seeds = [mint.key().as_ref()],
        bump
    )]
    pub bank: Account<'info, Bank>,

    #[account(
        mut,
         seeds = [signer.key().as_ref()],
        bump
    )]
    pub user_account: Account<'info, User>,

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

pub fn process_repay(context: Context<Repay>, amount: u64) -> Result<()> {
    let user = &mut context.accounts.user_account;
    let borrow_value: u64;
    let bank = &mut context.accounts.bank;

    if context.accounts.mint.to_account_info().key() == user.usdc_address {
        borrow_value = user.borrowed_usdc;
    } else {
        borrow_value = user.borrowed_sol;
    }

    bank.total_borrowed = calculate_accrued_interest(
        bank.total_borrowed,
        bank.interest_rate,
        user.last_updated_borrow,
    )?;

    let value_per_share = bank.total_borrowed as f64 / bank.total_borrowed_shares as f64;
    let user_value = borrow_value as f64 / value_per_share;
    require!(amount as f64 <= user_value, LendingError::OverRepay);

    transfer_from_user_token_account(
        &context.accounts.user_token_account,
        &context.accounts.bank_token_account,
        amount,
        &context.accounts.mint,
        &context.accounts.signer,
        &context.accounts.token_program,
    )?;

    let borrow_ratio = amount as f64 / bank.total_borrowed as f64;
    let user_shares = (bank.total_borrowed_shares as f64 * borrow_ratio as f64) as u64;
    match context.accounts.mint.to_account_info().key() {
        key if key == user.usdc_address => {
            user.borrowed_usdc = user
                .borrowed_usdc
                .checked_sub(amount)
                .ok_or(LendingError::MathError)?;
            user.borrowed_usdc_shares = user
                .borrowed_usdc_shares
                .checked_sub(user_shares)
                .ok_or(LendingError::MathError)?;
        }
        _ => {
            user.borrowed_sol = user
                .borrowed_sol
                .checked_sub(amount)
                .ok_or(LendingError::MathError)?;
            user.borrowed_sol_shares = user
                .borrowed_sol_shares
                .checked_sub(user_shares)
                .ok_or(LendingError::MathError)?;
        }
    }

    bank.total_borrowed = bank
        .total_borrowed
        .checked_sub(amount)
        .ok_or(LendingError::MathError)?;
    bank.total_borrowed_shares = bank
        .total_borrowed_shares
        .checked_sub(user_shares)
        .ok_or(LendingError::MathError)?;

    Ok(())
}
