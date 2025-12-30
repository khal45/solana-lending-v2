use anchor_lang::prelude::*;

#[account]
#[derive(InitSpace)]

pub struct Bank {
    pub authority: Pubkey,
    pub mint_address: Pubkey,
    pub total_deposits: u64,
    pub total_deposit_shares: u64,
    pub liquidation_threshold: f64,
    pub liquidation_bonus: f64,
    pub liquidation_close_factor: f64,
    pub max_ltv: f64,
    pub last_updated: i64,
    pub interest_rate: f64,
    pub total_borrowed: u64,
    pub total_borrowed_shares: u64,
}
