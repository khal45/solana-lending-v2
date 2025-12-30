use crate::error::LendingError;
use crate::helpers::transfer_from_user_token_account;
use crate::state::{Bank, User};
use crate::{MAXIMUM_AGE, SOL_USD_FEED_ID, USDC_USD_FEED_ID};
use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken,
    token_interface::{Mint, TokenAccount, TokenInterface},
};
use pyth_solana_receiver_sdk::price_update::{get_feed_id_from_hex, PriceUpdateV2};
use std::f64::consts::E;

#[derive(Accounts)]
pub struct Borrow<'info> {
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
    pub user: Account<'info, User>,

    #[account(
        mut,
        seeds = [b"treasury", mint.key().as_ref()],
        bump
    )]
    pub bank_token_account: InterfaceAccount<'info, TokenAccount>,

    #[account(
        init_if_needed,
        payer = signer,
        associated_token::mint = mint,
        associated_token::authority = signer,
        associated_token::token_program = token_program,
    )]
    pub user_token_account: InterfaceAccount<'info, TokenAccount>,

    pub price_update: Account<'info, PriceUpdateV2>,
    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
    pub associated_token_program: Program<'info, AssociatedToken>,
}

pub fn process_borrow(context: Context<Borrow>, amount: u64) -> Result<()> {
    let bank = &mut context.accounts.bank;
    let user = &mut context.accounts.user;
    let price_update = &context.accounts.price_update;
    let total_collateral_in_usd: u64;
    let user_mint = context.accounts.mint.to_account_info().key();
    let amount_to_borrow_in_usd: u64;
    let sol_feed_id = get_feed_id_from_hex(SOL_USD_FEED_ID)?;
    let sol_price =
        price_update.get_price_no_older_than(&Clock::get()?, MAXIMUM_AGE, &sol_feed_id)?;
    let usdc_feed_id = get_feed_id_from_hex(USDC_USD_FEED_ID)?;
    let usdc_price =
        price_update.get_price_no_older_than(&Clock::get()?, MAXIMUM_AGE, &usdc_feed_id)?;

    match user_mint {
        // because the user passed in the USDC address it means they want to borrow USDC and their collateral is in SOL
        key if key == user.usdc_address => {
            let new_sol = calculate_accrued_interest(
                user.borrowed_sol,
                bank.interest_rate,
                user.last_updated,
            )?;
            total_collateral_in_usd = new_sol
                .checked_mul(sol_price.price as u64)
                .ok_or(LendingError::MathError)?;
            amount_to_borrow_in_usd = amount
                .checked_mul(usdc_price.price as u64)
                .ok_or(LendingError::MathError)?;
        }
        _ => {
            // else the user wants to borrow SOL and their collateral is USDC
            let new_usdc = calculate_accrued_interest(
                user.borrowed_usdc,
                bank.interest_rate,
                user.last_updated,
            )?;
            total_collateral_in_usd = new_usdc
                .checked_mul(usdc_price.price as u64)
                .ok_or(LendingError::MathError)?;
            amount_to_borrow_in_usd = amount
                .checked_mul(sol_price.price as u64)
                .ok_or(LendingError::MathError)?;
        }
    }

    let borrowable_amount_in_usd = (total_collateral_in_usd as f64 * bank.max_ltv) as u64;

    require!(
        amount_to_borrow_in_usd <= borrowable_amount_in_usd,
        LendingError::OverBorrowableAmount
    );

    transfer_from_user_token_account(
        &context.accounts.user_token_account,
        &context.accounts.bank_token_account,
        amount,
        &context.accounts.mint,
        &context.accounts.signer,
        &context.accounts.token_program,
    )?;

    if bank.total_borrowed == 0 {
        bank.total_borrowed = amount;
        bank.total_borrowed_shares = amount;

        apply_user_borrow(user, user_mint, amount, amount)?;
    } else {
        // borrow_ratio = 40 / 100 = 0.4
        let borrow_ratio: f64 = amount as f64 / bank.total_borrowed as f64;
        // say total_shares is 200
        // user_shares = 200 * 0.4 = 80
        let user_shares = (bank.total_borrowed_shares as f64 * borrow_ratio as f64) as u64;

        apply_user_borrow(user, user_mint, amount, user_shares)?;
    }

    user.last_updated_borrow = Clock::get()?.unix_timestamp;

    Ok(())
}

pub fn calculate_accrued_interest(
    value: u64,
    interest_rate: f64,
    last_updated: i64,
) -> Result<u64> {
    let current_time = Clock::get()?.unix_timestamp;
    let time_difference = current_time
        .checked_sub(last_updated)
        .ok_or(LendingError::MathError)?;
    let num_of_seconds_in_a_year = 31_536_000;

    let time_in_years = time_difference as f64 / num_of_seconds_in_a_year as f64;
    let new_value = (value as f64 * E.powf(interest_rate * time_in_years)) as u64;
    Ok(new_value)
}

// helper function to update user borrow and shares
fn apply_user_borrow(user: &mut User, mint_key: Pubkey, amount: u64, shares: u64) -> Result<()> {
    if mint_key == user.usdc_address {
        user.borrowed_usdc = user
            .borrowed_usdc
            .checked_add(amount)
            .ok_or(LendingError::MathError)?;

        user.borrowed_usdc_shares = user
            .borrowed_usdc_shares
            .checked_add(shares)
            .ok_or(LendingError::MathError)?;
    } else {
        user.borrowed_sol = user
            .borrowed_sol
            .checked_add(amount)
            .ok_or(LendingError::MathError)?;

        user.borrowed_sol_shares = user
            .borrowed_sol_shares
            .checked_add(shares)
            .ok_or(LendingError::MathError)?;
    }

    Ok(())
}
