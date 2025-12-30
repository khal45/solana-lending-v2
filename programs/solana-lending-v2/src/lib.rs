pub mod constants;
pub mod error;
pub mod instructions;
pub mod state;

use anchor_lang::prelude::*;

pub use constants::*;
pub use instructions::*;
pub use state::*;

declare_id!("FC6AerHH29BR8W5aoePwAv2UfRfASJvfrJjGN6yJgQPE");

#[program]
pub mod solana_lending_v2 {
    use super::*;

    pub fn initialize_bank(
        context: Context<InitializeBank>,
        liquidation_threshold: f64,
        max_ltv: f64,
        liquidation_close_factor: f64,
    ) -> Result<()> {
        process_initialize_bank(
            context,
            liquidation_threshold,
            max_ltv,
            liquidation_close_factor,
        )
    }

    pub fn initialize_user(context: Context<InitializeUser>, usdc_address: Pubkey) -> Result<()> {
        process_initialize_user(context, usdc_address)
    }

    pub fn deposit(context: Context<Deposit>, amount: u64) -> Result<()> {
        processs_deposit(context, amount)
    }

    pub fn withdraw(context: Context<Withdraw>, amount: u64) -> Result<()> {
        process_withdraw(context, amount)
    }

    pub fn borrow(context: Context<Borrow>, amount: u64) -> Result<()> {
        process_borrow(context, amount)
    }

    pub fn repay(context: Context<Repay>, amount: u64) -> Result<()> {
        process_repay(context, amount)
    }

    pub fn liquidate_validate(context: Context<LiquidateValidate>) -> Result<u64> {
        process_liquidate_validate(context)
    }

    pub fn liquidate_repay(
        context: Context<LiquidateRepay>,
        total_borrowed_usd: u64,
    ) -> Result<u64> {
        process_liquidate_repay(context, total_borrowed_usd)
    }

    pub fn liquidate_claim_collateral(
        context: Context<LiquidateClaimCollateral>,
        liquidation_amount: u64,
    ) -> Result<()> {
        process_liquidate_claim_collateral(context, liquidation_amount)
    }
}
