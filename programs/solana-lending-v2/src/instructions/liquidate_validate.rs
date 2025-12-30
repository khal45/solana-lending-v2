use crate::compute_health_factor;
use crate::error::LendingError;
use crate::state::{Bank, User};
use anchor_lang::prelude::*;
use anchor_spl::token_interface::Mint;
use pyth_solana_receiver_sdk::price_update::PriceUpdateV2;

#[derive(Accounts)]
pub struct LiquidateValidate<'info> {
    #[account(mut)]
    pub borrower: Account<'info, User>,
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
        seeds = [borrowed_mint.key().as_ref()],
        bump,
    )]
    pub borrowed_bank: Account<'info, Bank>,
    pub price_update: Account<'info, PriceUpdateV2>,
}

pub fn process_liquidate_validate(context: Context<LiquidateValidate>) -> Result<u64> {
    let price_update = &mut context.accounts.price_update;

    let (health_factor, total_borrowed_usd) = compute_health_factor(
        &context.accounts.borrower,
        &context.accounts.collateral_bank,
        &context.accounts.borrowed_bank,
        &price_update,
        context.accounts.collateral_mint.key(),
    )?;

    require!(health_factor < 1.0, LendingError::NotUnderCollateralized);
    Ok(total_borrowed_usd)
}
