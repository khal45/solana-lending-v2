use crate::error::LendingError;
use crate::helpers::{transfer_from_pda_token_account, transfer_from_user_token_account};
use crate::state::{Bank, User};
use crate::{calculate_accrued_interest, MAXIMUM_AGE, SOL_USD_FEED_ID, USDC_USD_FEED_ID};
use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken,
    token_interface::{Mint, TokenAccount, TokenInterface},
};
use pyth_solana_receiver_sdk::price_update::{get_feed_id_from_hex, PriceUpdateV2};

#[derive(Accounts)]
pub struct Liquidate<'info> {
    #[account(mut)]
    pub liquidator: Signer<'info>,

    #[account(mut)]
    pub borrower: Account<'info, User>, // The user being liquidated

    pub price_update: Account<'info, PriceUpdateV2>,
    pub collateral_mint: InterfaceAccount<'info, Mint>,
    pub borrowed_mint: InterfaceAccount<'info, Mint>,

    #[account(
        mut,
        seeds = [collateral_mint.key().as_ref()],
        bump,
    )]
    pub collateral_bank: Account<'info, Bank>,

    #[account(
        mut,
        seeds = [b"treasury", collateral_mint.key().as_ref()],
        bump,
    )]
    pub collateral_bank_token_account: InterfaceAccount<'info, TokenAccount>,

    #[account(
        mut,
        seeds = [borrowed_mint.key().as_ref()],
        bump,
    )]
    pub borrowed_bank: Account<'info, Bank>,

    #[account(
        mut,
        seeds = [b"treasury", borrowed_mint.key().as_ref()],
        bump,
    )]
    pub borrowed_bank_token_account: InterfaceAccount<'info, TokenAccount>,

    #[account(
        mut,
        seeds = [liquidator.key().as_ref()],
        bump,
    )]
    pub liquidator_account: Account<'info, User>,

    #[account(
        mut,
        seeds = [borrower.key().as_ref()],
        bump,
    )]
    pub borrower_account: Account<'info, User>,

    #[account(
        init_if_needed,
        payer = liquidator,
        associated_token::mint = collateral_mint,
        associated_token::authority = liquidator,
        associated_token::token_program = token_program,
    )]
    pub liquidator_collateral_token_account: InterfaceAccount<'info, TokenAccount>,

    #[account(
        init_if_needed,
        payer = liquidator,
        associated_token::mint = borrowed_mint,
        associated_token::authority = liquidator,
        associated_token::token_program = token_program,
    )]
    pub liquidator_borrowed_token_account: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Interface<'info, TokenInterface>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

pub fn process_liquidate(context: Context<Liquidate>) -> Result<()> {
    let collateral_bank = &mut context.accounts.collateral_bank;
    let borrowed_bank = &mut context.accounts.borrowed_bank;

    let borrower = &mut context.accounts.borrower_account;

    let price_update = &mut context.accounts.price_update;

    let sol_feed_id = get_feed_id_from_hex(SOL_USD_FEED_ID)?;
    let sol_price =
        price_update.get_price_no_older_than(&Clock::get()?, MAXIMUM_AGE, &sol_feed_id)?;

    let usdc_feed_id = get_feed_id_from_hex(USDC_USD_FEED_ID)?;
    let usdc_price =
        price_update.get_price_no_older_than(&Clock::get()?, MAXIMUM_AGE, &usdc_feed_id)?;

    let total_collateral_in_usd: u64;
    let total_borrowed_in_usd: u64;

    // this matches the collateral mint to determine the borrowed token
    match context.accounts.collateral_mint.to_account_info().key() {
        // the liquidator wants to pay off a sol loan with usdc collateral on behalf of the borrower
        key if key == borrower.usdc_address => {
            // this is wrong, this assumes that all of the user's deposited usdc is collateral for the user's position
            let collateral_usdc = calculate_accrued_interest(
                borrower.deposited_usdc,
                collateral_bank.interest_rate,
                borrower.last_updated,
            )?;

            total_collateral_in_usd = collateral_usdc
                .checked_mul(usdc_price.price as u64)
                .ok_or(LendingError::MathError)?;

            // the token borrowed after calculating interest
            let borrowed_sol = calculate_accrued_interest(
                borrower.borrowed_sol,
                borrowed_bank.interest_rate,
                borrower.last_updated_borrow,
            )?;
            total_borrowed_in_usd = borrowed_sol
                .checked_mul(sol_price.price as u64)
                .ok_or(LendingError::MathError)?;
        }
        _ => {
            // the liquidator wants to pay off a usdc loan with sol collateral on behalf of the borrower
            let collateral_sol = calculate_accrued_interest(
                borrower.deposited_sol,
                collateral_bank.interest_rate,
                borrower.last_updated,
            )?;

            total_collateral_in_usd = collateral_sol
                .checked_mul(usdc_price.price as u64)
                .ok_or(LendingError::MathError)?;

            // the token borrowed after calculating interest
            let borrowed_usdc = calculate_accrued_interest(
                borrower.borrowed_usdc,
                borrowed_bank.interest_rate,
                borrower.last_updated_borrow,
            )?;
            total_borrowed_in_usd = borrowed_usdc
                .checked_mul(usdc_price.price as u64)
                .ok_or(LendingError::MathError)?;
        }
    }

    let health_factor = (total_collateral_in_usd as f64 * collateral_bank.liquidation_threshold)
        / total_borrowed_in_usd as f64;

    require!(health_factor < 1.0, LendingError::NotUnderCollateralized);

    let liquidation_amount =
        (total_borrowed_in_usd as f64 * borrowed_bank.liquidation_close_factor) as u64;

    // liquidator pays back borrowed amount to the bank
    transfer_from_user_token_account(
        &context.accounts.liquidator_borrowed_token_account,
        &context.accounts.borrowed_bank_token_account,
        liquidation_amount,
        &context.accounts.borrowed_mint,
        &context.accounts.liquidator,
        &context.accounts.token_program,
    )?;

    // amount to pay back to the liquidator
    let liquidator_amount = ((liquidation_amount as f64 * collateral_bank.liquidation_bonus)
        + liquidation_amount as f64) as u64;

    // liquidator is payed the amount
    let mint_key = context.accounts.collateral_mint.key();
    let signer_seeds: &[&[&[u8]]] = &[&[
        b"treasury",
        mint_key.as_ref(),
        &[context.bumps.collateral_bank_token_account],
    ]];

    transfer_from_pda_token_account(
        &context.accounts.collateral_bank_token_account,
        &context.accounts.liquidator_collateral_token_account,
        liquidator_amount,
        &context.accounts.collateral_mint,
        &context.accounts.collateral_bank_token_account,
        &context.accounts.token_program,
        signer_seeds,
    )?;

    Ok(())
}
