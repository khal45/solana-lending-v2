use crate::state::User;
use crate::ANCHOR_DISCRIMINATOR;
use anchor_lang::prelude::*;

#[derive(Accounts)]
pub struct InitializeUser<'info> {
    #[account(mut)]
    pub signer: Signer<'info>,

    #[account(
        init,
        payer = signer,
        space = ANCHOR_DISCRIMINATOR + User::INIT_SPACE,
        seeds = [signer.key().as_ref()],
        bump
    )]
    pub user_account: Account<'info, User>,
    pub system_program: Program<'info, System>,
}

pub fn process_initialize_user(
    context: Context<InitializeUser>,
    usdc_address: Pubkey,
) -> Result<()> {
    let user_account = &mut context.accounts.user_account;
    user_account.owner = context.accounts.signer.key();
    user_account.usdc_address = usdc_address;
    Ok(())
}
