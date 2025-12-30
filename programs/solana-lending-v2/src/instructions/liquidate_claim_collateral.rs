use crate::state::Bank;
use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken,
    token_interface::{Mint, TokenAccount, TokenInterface},
};

#[derive(Accounts)]
pub struct LiquidateClaimCollateral<'info> {
    #[account(mut)]
    pub liquidator: Signer<'info>,
    pub collateral_mint: InterfaceAccount<'info, Mint>,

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
        init_if_needed,
        payer = liquidator,
        associated_token::mint = collateral_mint,
        associated_token::authority = liquidator,
        associated_token::token_program = token_program,
    )]
    pub liquidator_collateral_token_account: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Interface<'info, TokenInterface>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

pub fn process_liquidate_claim_collateral(
    context: Context<LiquidateClaimCollateral>,
    liquidation_amount: u64,
) -> Result<()> {
    let liquidator_amount = ((liquidation_amount as f64
        * context.accounts.collateral_bank.liquidation_bonus)
        + liquidation_amount as f64) as u64;

    let mint_key = context.accounts.collateral_mint.key();
    let signer_seeds: &[&[&[u8]]] = &[&[
        b"treasury",
        mint_key.as_ref(),
        &[context.bumps.collateral_bank_token_account],
    ]];

    crate::helpers::transfer_from_pda_token_account(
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
