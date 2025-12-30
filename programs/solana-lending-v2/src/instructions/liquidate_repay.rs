use crate::state::{Bank, User};
use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken,
    token_interface::{Mint, TokenAccount, TokenInterface},
};

#[derive(Accounts)]
pub struct LiquidateRepay<'info> {
    #[account(mut)]
    pub liquidator: Signer<'info>,

    #[account(mut)]
    pub borrower: Account<'info, User>,
    pub borrowed_mint: InterfaceAccount<'info, Mint>,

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

pub fn process_liquidate_repay(
    context: Context<LiquidateRepay>,
    total_borrowed_usd: u64,
) -> Result<u64> {
    let liquidation_amount = (total_borrowed_usd as f64
        * context.accounts.borrowed_bank.liquidation_close_factor)
        as u64;

    crate::helpers::transfer_from_user_token_account(
        &context.accounts.liquidator_borrowed_token_account,
        &context.accounts.borrowed_bank_token_account,
        liquidation_amount,
        &context.accounts.borrowed_mint,
        &context.accounts.liquidator,
        &context.accounts.token_program,
    )?;

    Ok(liquidation_amount)
}
