use crate::calculate_accrued_interest;
use crate::error::LendingError;
use crate::state::{Bank, User};
use crate::{MAXIMUM_AGE, SOL_USD_FEED_ID, USDC_USD_FEED_ID};
use anchor_lang::prelude::*;
use pyth_solana_receiver_sdk::price_update::{get_feed_id_from_hex, PriceUpdateV2};

pub fn compute_health_factor(
    borrower: &User,
    collateral_bank: &Bank,
    borrowed_bank: &Bank,
    price_update: &PriceUpdateV2,
    collateral_mint: Pubkey,
) -> Result<(f64, u64)> {
    let sol_feed_id = get_feed_id_from_hex(SOL_USD_FEED_ID)?;
    let usdc_feed_id = get_feed_id_from_hex(USDC_USD_FEED_ID)?;

    let sol_price =
        price_update.get_price_no_older_than(&Clock::get()?, MAXIMUM_AGE, &sol_feed_id)?;
    let usdc_price =
        price_update.get_price_no_older_than(&Clock::get()?, MAXIMUM_AGE, &usdc_feed_id)?;

    let (total_collateral_usd, total_borrowed_usd) = if collateral_mint == borrower.usdc_address {
        let collateral = calculate_accrued_interest(
            borrower.deposited_usdc,
            collateral_bank.interest_rate,
            borrower.last_updated,
        )?;

        let borrowed = calculate_accrued_interest(
            borrower.borrowed_sol,
            borrowed_bank.interest_rate,
            borrower.last_updated_borrow,
        )?;

        (
            collateral
                .checked_mul(usdc_price.price as u64)
                .ok_or(LendingError::MathError)?,
            borrowed
                .checked_mul(sol_price.price as u64)
                .ok_or(LendingError::MathError)?,
        )
    } else {
        let collateral = calculate_accrued_interest(
            borrower.deposited_sol,
            collateral_bank.interest_rate,
            borrower.last_updated,
        )?;

        let borrowed = calculate_accrued_interest(
            borrower.borrowed_usdc,
            borrowed_bank.interest_rate,
            borrower.last_updated_borrow,
        )?;

        (
            collateral
                .checked_mul(sol_price.price as u64)
                .ok_or(LendingError::MathError)?,
            borrowed
                .checked_mul(usdc_price.price as u64)
                .ok_or(LendingError::MathError)?,
        )
    };

    let risk_adjusted = total_collateral_usd as f64 * collateral_bank.liquidation_threshold;

    let health_factor = risk_adjusted / total_borrowed_usd as f64;

    Ok((health_factor, total_borrowed_usd))
}
