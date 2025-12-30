use anchor_lang::prelude::*;

#[error_code]
pub enum LendingError {
    #[msg("Overflow, underflow or some other math error occured")]
    MathError,

    #[msg("Can not withdraw more than deposited")]
    InsufficientFunds,

    #[msg("Can not borrow more than allowed")]
    OverBorrowableAmount,

    #[msg("Can not repay more than borrowed")]
    OverRepay,

    #[msg("Account not eligible for liquidation")]
    NotUnderCollateralized,
}
