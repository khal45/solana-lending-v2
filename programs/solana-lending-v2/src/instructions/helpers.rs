use anchor_lang::prelude::*;
use anchor_spl::token_interface::{
    transfer_checked, Mint, TokenAccount, TokenInterface, TransferChecked,
};

/// Transfers SPL tokens from a **user-owned token account**.
///
/// This should be used when the authority is a regular signer
/// (i.e. a wallet / externally owned account).
///
/// Internally performs a `transfer_checked` CPI to the SPL Token program.
pub fn transfer_from_user_token_account<'info>(
    from: &InterfaceAccount<'info, TokenAccount>,
    to: &InterfaceAccount<'info, TokenAccount>,
    amount: u64,
    mint: &InterfaceAccount<'info, Mint>,
    authority: &Signer<'info>,
    token_program: &Interface<'info, TokenInterface>,
) -> Result<()> {
    let transfer_cpi_accounts = TransferChecked {
        from: from.to_account_info(),
        to: to.to_account_info(),
        authority: authority.to_account_info(),
        mint: mint.to_account_info(),
    };

    let cpi_program = token_program.to_account_info();
    let cpi_context = CpiContext::new(cpi_program, transfer_cpi_accounts);

    transfer_checked(cpi_context, amount, mint.decimals)
}

/// Transfers SPL tokens from a **PDA-owned token account**.
///
/// This should be used when the authority is a program-derived address (PDA),
/// such as a vault or bank account owned by the program.
///
/// The caller must provide the correct `signer_seeds` for the PDA.
/// Internally performs a `transfer_checked` CPI with signer seeds.
pub fn transfer_from_pda_token_account<'info>(
    from: &InterfaceAccount<'info, TokenAccount>,
    to: &InterfaceAccount<'info, TokenAccount>,
    amount: u64,
    mint: &InterfaceAccount<'info, Mint>,
    authority: &impl AsRef<AccountInfo<'info>>,
    token_program: &Interface<'info, TokenInterface>,
    signer_seeds: &[&[&[u8]]],
) -> Result<()> {
    let transfer_cpi_accounts = TransferChecked {
        from: from.to_account_info(),
        to: to.to_account_info(),
        authority: authority.as_ref().clone(),
        mint: mint.to_account_info(),
    };

    let cpi_program = token_program.to_account_info();
    let cpi_context = CpiContext::new_with_signer(cpi_program, transfer_cpi_accounts, signer_seeds);

    transfer_checked(cpi_context, amount, mint.decimals)
}
