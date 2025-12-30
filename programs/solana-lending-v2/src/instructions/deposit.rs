use crate::error::LendingError;
use crate::helpers::transfer_from_user_token_account;
use crate::state::{Bank, User};
use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken,
    token_interface::{Mint, TokenAccount, TokenInterface},
};

#[derive(Accounts)]
pub struct Deposit<'info> {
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
        seeds = [b"treasury", mint.key().as_ref()],
        bump
    )]
    pub bank_token_account: InterfaceAccount<'info, TokenAccount>,

    #[account(
        mut,
        seeds = [signer.key().as_ref()],
        bump
    )]
    pub user_account: Account<'info, User>,

    #[account(
        init_if_needed,
        payer = signer,
        associated_token::mint = mint,
        associated_token::authority = signer,
        associated_token::token_program = token_program,
    )]
    pub user_token_account: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
    pub associated_token_program: Program<'info, AssociatedToken>,
}

pub fn processs_deposit(context: Context<Deposit>, amount: u64) -> Result<()> {
    transfer_from_user_token_account(
        &context.accounts.user_token_account,
        &context.accounts.bank_token_account,
        amount,
        &context.accounts.mint,
        &context.accounts.signer,
        &context.accounts.token_program,
    )?;

    let bank = &mut context.accounts.bank;
    let user = &mut context.accounts.user_account;

    if bank.total_deposits == 0 {
        bank.total_deposits = amount;
        bank.total_deposit_shares = amount;

        apply_user_deposit(
            user,
            context.accounts.mint.to_account_info().key(),
            amount,
            amount,
        )?;
    } else {
        // what is the depsoit ratio?
        // say we deposit 40 USDC and total deposits is 100 USDC
        // deposit_ratio = 40 / 100 = 0.4
        let deposit_ratio = amount as f64 / bank.total_deposits as f64;
        // say total_shares is 200
        // user_shares = 200 * 0.4 = 80
        let user_shares = (bank.total_deposit_shares as f64 * deposit_ratio as f64) as u64;

        apply_user_deposit(
            user,
            context.accounts.mint.to_account_info().key(),
            amount,
            user_shares,
        )?;

        bank.total_deposits = bank
            .total_deposits
            .checked_add(amount)
            .ok_or(LendingError::MathError)?;
        bank.total_deposit_shares = bank
            .total_deposit_shares
            .checked_add(user_shares)
            .ok_or(LendingError::MathError)?;
    }
    user.last_updated = Clock::get()?.unix_timestamp;

    Ok(())
}

// helper function to update user deposits and shares
fn apply_user_deposit(user: &mut User, mint_key: Pubkey, amount: u64, shares: u64) -> Result<()> {
    if mint_key == user.usdc_address {
        user.deposited_usdc = user
            .deposited_usdc
            .checked_add(amount)
            .ok_or(LendingError::MathError)?;

        user.deposited_usdc_shares = user
            .deposited_usdc_shares
            .checked_add(shares)
            .ok_or(LendingError::MathError)?;
    } else {
        user.deposited_sol = user
            .deposited_sol
            .checked_add(amount)
            .ok_or(LendingError::MathError)?;

        user.deposited_sol_shares = user
            .deposited_sol_shares
            .checked_add(shares)
            .ok_or(LendingError::MathError)?;
    }

    Ok(())
}
