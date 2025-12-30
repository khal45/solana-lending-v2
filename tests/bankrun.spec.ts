// import IDL from "../target/idl/solana_lending_v2.json";
// import { SolanaLendingV2 } from "../target/types/solana_lending_v2";
// import { startAnchor, ProgramTestContext, BanksClient } from "solana-bankrun";
// import { Connection, PublicKey, Keypair } from "@solana/web3.js";
// import { BankrunProvider } from "anchor-bankrun";
// import { PythSolanaReceiver } from "@pythnetwork/pyth-solana-receiver";
// import { BankrunContextWrapper } from "../bankrun-utils/bankrunConnection";
// import { Program, BN } from "@coral-xyz/anchor";
// import {
//   createMint,
//   mintTo,
//   createAssociatedTokenAccount,
// } from "spl-token-bankrun";
// import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
// import { getAssociatedTokenAddressSync } from "@solana/spl-token";
// import { SYSVAR_CLOCK_PUBKEY } from "@solana/web3.js";
// import { Clock, start } from "solana-bankrun";

// describe("Lending Program Tests", () => {
//   // Constants
//   const TOKEN_BASE = 10 ** 9;
//   const SPL_TOKEN_DECIMALS = 9;

//   let context: ProgramTestContext;
//   let provider: BankrunProvider;
//   let bankrunContextWrapper: BankrunContextWrapper;
//   let program: Program<SolanaLendingV2>;
//   let banksClient: BanksClient;
//   let signer: Keypair;
//   let usdcBankTokenAccount: PublicKey;
//   let solBankTokenAccount: PublicKey;
//   let mintUSDC: PublicKey;
//   let mintSOL: PublicKey;
//   let programId: PublicKey;
//   let solUsdPriceFeedAccount: PublicKey;

//   beforeAll(async () => {
//     programId = new PublicKey(IDL.address);
//     const pythAddress = new PublicKey(
//       "7UVimffxr9ow1uXYxsr4LHAcV58mLzhmwaeKvJ1pjLiE"
//     );
//     const devnetConnection = new Connection("https://api.devnet.solana.com");
//     const accountInfo = await devnetConnection.getAccountInfo(pythAddress);

//     context = await startAnchor(
//       "",
//       [{ name: "solana_lending_v2", programId: programId }],
//       [{ address: pythAddress, info: accountInfo }]
//     );

//     provider = new BankrunProvider(context);

//     const SOL_PRICE_FEED_ID =
//       "0xef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d";

//     bankrunContextWrapper = new BankrunContextWrapper(context);
//     const connection = bankrunContextWrapper.connection.toConnection();
//     const pythSolanaReceiver = new PythSolanaReceiver({
//       connection,
//       wallet: provider.wallet,
//     });

//     solUsdPriceFeedAccount = pythSolanaReceiver.getPriceFeedAccountAddress(
//       0,
//       SOL_PRICE_FEED_ID
//     );

//     const feedAccountInfo = await devnetConnection.getAccountInfo(
//       solUsdPriceFeedAccount
//     );

//     context.setAccount(solUsdPriceFeedAccount, feedAccountInfo);
//     program = new Program<SolanaLendingV2>(IDL as SolanaLendingV2, provider);
//     banksClient = context.banksClient;
//     signer = provider.wallet.payer;

//     mintUSDC = await createMint(
//       // @ts-ignore
//       banksClient,
//       signer,
//       signer.publicKey,
//       null,
//       SPL_TOKEN_DECIMALS
//     );

//     mintSOL = await createMint(
//       // @ts-ignore
//       banksClient,
//       signer,
//       signer.publicKey,
//       null,
//       SPL_TOKEN_DECIMALS
//     );

//     [usdcBankTokenAccount] = PublicKey.findProgramAddressSync(
//       [Buffer.from("treasury"), mintUSDC.toBuffer()],
//       programId
//     );

//     [solBankTokenAccount] = PublicKey.findProgramAddressSync(
//       [Buffer.from("treasury"), mintSOL.toBuffer()],
//       programId
//     );
//   });

//   // Helper function for first deposit
//   const deposit = async (
//     mint: PublicKey,
//     bankTokenAccount: PublicKey,
//     depositAmount: BN,
//     tokenName: string, // "USDC" or "SOL"
//     depositedField: "depositedUsdc" | "depositedSol",
//     depositedSharesField: "depositedUsdcShares" | "depositedSolShares"
//   ) => {
//     const [bank] = PublicKey.findProgramAddressSync(
//       [mint.toBuffer()],
//       programId
//     );
//     const [user] = PublicKey.findProgramAddressSync(
//       [signer.publicKey.toBuffer()],
//       programId
//     );

//     // Get the user's ATA
//     const userTokenAccount = getAssociatedTokenAddressSync(
//       mint,
//       signer.publicKey,
//       false,
//       TOKEN_PROGRAM_ID
//     );

//     // Get token account balances BEFORE deposit
//     const bankBeforeInfo = await banksClient.getAccount(bankTokenAccount);
//     const bankBeforeBalance = Buffer.from(bankBeforeInfo.data).readBigUInt64LE(
//       64
//     );
//     console.log(
//       `${tokenName} bank balance before deposit:`,
//       Number(bankBeforeBalance) / TOKEN_BASE,
//       "tokens"
//     );

//     const userBeforeInfo = await banksClient.getAccount(userTokenAccount);
//     const userBeforeBalance = Buffer.from(userBeforeInfo.data).readBigUInt64LE(
//       64
//     );
//     console.log(
//       `${tokenName} user balance before deposit:`,
//       Number(userBeforeBalance) / TOKEN_BASE,
//       "tokens"
//     );

//     // Get Bank PDA data BEFORE deposit
//     const bankAccountBefore = await program.account.bank.fetch(bank);
//     console.log(
//       `${tokenName} Bank total_deposits before:`,
//       bankAccountBefore.totalDeposits.toString()
//     );
//     console.log(
//       `${tokenName} Bank total_deposit_shares before:`,
//       bankAccountBefore.totalDepositShares.toString()
//     );

//     // Get User PDA data BEFORE deposit
//     const userAccountBefore = await program.account.user.fetch(user);
//     console.log(
//       `User deposited_${tokenName.toLowerCase()} before:`,
//       userAccountBefore[depositedField].toString()
//     );
//     console.log(
//       `User deposited_${tokenName.toLowerCase()}_shares before:`,
//       userAccountBefore[depositedSharesField].toString()
//     );

//     // Execute deposit
//     const depositTransaction = await program.methods
//       .deposit(depositAmount)
//       .accounts({
//         signer: signer.publicKey,
//         mint: mint,
//         tokenProgram: TOKEN_PROGRAM_ID,
//       })
//       .rpc({ commitment: "confirmed" });
//     console.log(`Deposit ${tokenName}:`, depositTransaction);

//     // Get token account balances AFTER deposit
//     const userAfterInfo = await banksClient.getAccount(userTokenAccount);
//     const userAfterBalance = Buffer.from(userAfterInfo.data).readBigUInt64LE(
//       64
//     );
//     console.log(
//       `${tokenName} user balance after deposit:`,
//       Number(userAfterBalance) / TOKEN_BASE,
//       "tokens"
//     );

//     const bankAfterInfo = await banksClient.getAccount(bankTokenAccount);
//     const bankAfterBalance = Buffer.from(bankAfterInfo.data).readBigUInt64LE(
//       64
//     );
//     console.log(
//       `${tokenName} bank balance after deposit:`,
//       Number(bankAfterBalance) / TOKEN_BASE,
//       "tokens"
//     );

//     // Get Bank PDA data AFTER deposit
//     const bankAccountAfter = await program.account.bank.fetch(bank);
//     console.log(
//       `${tokenName} Bank total_deposits after:`,
//       bankAccountAfter.totalDeposits.toString()
//     );
//     console.log(
//       `${tokenName} Bank total_deposit_shares after:`,
//       bankAccountAfter.totalDepositShares.toString()
//     );

//     // Get User PDA data AFTER deposit
//     const userAccountAfter = await program.account.user.fetch(user);
//     console.log(
//       `User deposited_${tokenName.toLowerCase()} after:`,
//       userAccountAfter[depositedField].toString()
//     );
//     console.log(
//       `User deposited_${tokenName.toLowerCase()}_shares after:`,
//       userAccountAfter[depositedSharesField].toString()
//     );

//     // Assertions for token account balances
//     const expectedBankBalance =
//       bankBeforeBalance + BigInt(depositAmount.toString());
//     const expectedUserBalance =
//       userBeforeBalance - BigInt(depositAmount.toString());

//     // return the variables used for the assertions
//     return {
//       userAfterBalance: userAfterBalance,
//       bankAfterBalance: bankAfterBalance,
//       expectedBankBalance: expectedBankBalance,
//       expectedUserBalance: expectedUserBalance,
//       bankAccountBefore: bankAccountBefore,
//       bankAccountAfter: bankAccountAfter,
//       userAccountBefore: userAccountBefore,
//       userAccountAfter: userAccountAfter,
//     };
//   };

//   const advanceTime = async (time: bigint) => {
//     // move time forward by 1 hour
//     const currentClock = await banksClient.getClock();
//     context.setClock(
//       new Clock(
//         currentClock.slot,
//         currentClock.epochStartTimestamp,
//         currentClock.epoch,
//         currentClock.leaderScheduleEpoch,
//         currentClock.unixTimestamp + time
//       )
//     );
//   };

//   const withdraw = async (
//     mint: PublicKey,
//     bankTokenAccount: PublicKey,
//     withdrawAmount: BN,
//     tokenName: string,
//     depositedField: "depositedUsdc" | "depositedSol",
//     depositedSharesField: "depositedUsdcShares" | "depositedSolShares"
//   ) => {
//     const [bank] = PublicKey.findProgramAddressSync(
//       [mint.toBuffer()],
//       programId
//     );
//     const [user] = PublicKey.findProgramAddressSync(
//       [signer.publicKey.toBuffer()],
//       programId
//     );

//     const userTokenAccount = getAssociatedTokenAddressSync(
//       mint,
//       signer.publicKey,
//       false,
//       TOKEN_PROGRAM_ID
//     );

//     const bankBefore = await program.account.bank.fetch(bank);
//     const userBefore = await program.account.user.fetch(user);

//     const userTokenBefore = Buffer.from(
//       (await banksClient.getAccount(userTokenAccount))!.data
//     ).readBigUInt64LE(64);
//     console.log("user token before", userTokenBefore);

//     await program.methods
//       .withdraw(withdrawAmount)
//       .accounts({
//         signer: signer.publicKey,
//         mint,
//         tokenProgram: TOKEN_PROGRAM_ID,
//       })
//       .rpc({ commitment: "confirmed" });

//     const bankAfter = await program.account.bank.fetch(bank);
//     const userAfter = await program.account.user.fetch(user);

//     const userTokenAfter = Buffer.from(
//       (await banksClient.getAccount(userTokenAccount))!.data
//     ).readBigUInt64LE(64);
//     console.log(userTokenAfter);

//     return {
//       bankBefore,
//       bankAfter,
//       userBefore,
//       userAfter,
//       userTokenBefore,
//       userTokenAfter,
//     };
//   };

//   it("Test init and Fund USDC Bank", async () => {
//     const initUSDCBankTransaction = await program.methods
//       .initializeBank(0.8, 0.75, 0.5)
//       .accounts({
//         signer: signer.publicKey,
//         mint: mintUSDC,
//         tokenProgram: TOKEN_PROGRAM_ID,
//       })
//       .rpc({ commitment: "confirmed" });
//     console.log("create USDC Bank Account: ", initUSDCBankTransaction);

//     const amount = 10_000 * TOKEN_BASE;
//     const mintTransaction = await mintTo(
//       // @ts-ignore
//       banksClient,
//       signer,
//       mintUSDC,
//       usdcBankTokenAccount,
//       signer,
//       amount
//     );
//     console.log("MINT USDC to Bank:", mintTransaction);
//   });

//   it("Test init and Fund SOL Bank", async () => {
//     const initSOLBankTransaction = await program.methods
//       .initializeBank(0.8, 0.75, 0.5)
//       .accounts({
//         signer: signer.publicKey,
//         mint: mintSOL,
//         tokenProgram: TOKEN_PROGRAM_ID,
//       })
//       .rpc({ commitment: "confirmed" });
//     console.log("create USDC Bank Account: ", initSOLBankTransaction);

//     const amount = 10_000 * TOKEN_BASE;
//     const mintTransaction = await mintTo(
//       // @ts-ignore
//       banksClient,
//       signer,
//       mintSOL,
//       solBankTokenAccount,
//       signer,
//       amount
//     );
//     console.log("MINT SOL to Bank:", mintTransaction);
//   });

//   it("Test init and Fund User", async () => {
//     // create user's token accounts
//     const userUSDCTokenAccount = await createAssociatedTokenAccount(
//       // @ts-ignore
//       banksClient,
//       signer,
//       mintUSDC,
//       signer.publicKey
//     );
//     console.log("User USDC Account:", userUSDCTokenAccount);

//     const amount = 10_000 * TOKEN_BASE;
//     const mintTransaction = await mintTo(
//       // @ts-ignore
//       banksClient,
//       signer,
//       mintUSDC,
//       userUSDCTokenAccount,
//       signer,
//       amount
//     );
//     console.log("MINT USDC to User:", mintTransaction);

//     const userSOLTokenAccount = await createAssociatedTokenAccount(
//       // @ts-ignore
//       banksClient,
//       signer,
//       mintSOL,
//       signer.publicKey
//     );
//     console.log("User SOL Account:", userSOLTokenAccount);

//     const mintSOLTransaction = await mintTo(
//       // @ts-ignore
//       banksClient,
//       signer,
//       mintSOL,
//       userSOLTokenAccount,
//       signer,
//       amount
//     );
//     // call method
//     const initUserTransaction = await program.methods
//       .initializeUser(mintUSDC)
//       .accounts({ signer: signer.publicKey })
//       .rpc({ commitment: "confirmed" });
//     console.log("create User Account: ", initUserTransaction);
//   });

//   it("Test Deposit USDC (two deposits, same user)", async () => {
//     const firstDeposit = new BN(100 * TOKEN_BASE);
//     const secondDeposit = new BN(50 * TOKEN_BASE);

//     const [bank] = PublicKey.findProgramAddressSync(
//       [mintUSDC.toBuffer()],
//       programId
//     );
//     const [user] = PublicKey.findProgramAddressSync(
//       [signer.publicKey.toBuffer()],
//       programId
//     );

//     /* ---------- FIRST DEPOSIT ---------- */
//     const {
//       bankAccountAfter: bankAfterFirst,
//       userAccountAfter: userAfterFirst,
//     } = await deposit(
//       mintUSDC,
//       usdcBankTokenAccount,
//       firstDeposit,
//       "USDC",
//       "depositedUsdc",
//       "depositedUsdcShares"
//     );

//     // First deposit: 1:1 shares
//     expect(bankAfterFirst.totalDeposits.toNumber()).toBe(
//       firstDeposit.toNumber()
//     );
//     expect(bankAfterFirst.totalDepositShares.toNumber()).toBe(
//       firstDeposit.toNumber()
//     );
//     expect(userAfterFirst.depositedUsdc.toNumber()).toBe(
//       firstDeposit.toNumber()
//     );
//     expect(userAfterFirst.depositedUsdcShares.toNumber()).toBe(
//       firstDeposit.toNumber()
//     );

//     /* ---------- SECOND DEPOSIT ---------- */
//     const bankBeforeSecond = await program.account.bank.fetch(bank);
//     const userBeforeSecond = await program.account.user.fetch(user);

//     const expectedShares = Math.floor(
//       (bankBeforeSecond.totalDepositShares.toNumber() *
//         secondDeposit.toNumber()) /
//         bankBeforeSecond.totalDeposits.toNumber()
//     );

//     const {
//       bankAccountAfter: bankAfterSecond,
//       userAccountAfter: userAfterSecond,
//     } = await deposit(
//       mintUSDC,
//       usdcBankTokenAccount,
//       secondDeposit,
//       "USDC",
//       "depositedUsdc",
//       "depositedUsdcShares"
//     );

//     // Bank assertions
//     expect(bankAfterSecond.totalDeposits.toNumber()).toBe(
//       bankBeforeSecond.totalDeposits.toNumber() + secondDeposit.toNumber()
//     );

//     expect(bankAfterSecond.totalDepositShares.toNumber()).toBe(
//       bankBeforeSecond.totalDepositShares.toNumber() + expectedShares
//     );

//     // User assertions
//     expect(userAfterSecond.depositedUsdc.toNumber()).toBe(
//       userBeforeSecond.depositedUsdc.toNumber() + secondDeposit.toNumber()
//     );

//     expect(userAfterSecond.depositedUsdcShares.toNumber()).toBe(
//       userBeforeSecond.depositedUsdcShares.toNumber() + expectedShares
//     );
//   });

//   it("Test Deposit SOL (two deposits, same user)", async () => {
//     const firstDeposit = new BN(40 * TOKEN_BASE);
//     const secondDeposit = new BN(20 * TOKEN_BASE);

//     const [bank] = PublicKey.findProgramAddressSync(
//       [mintSOL.toBuffer()],
//       programId
//     );
//     const [user] = PublicKey.findProgramAddressSync(
//       [signer.publicKey.toBuffer()],
//       programId
//     );

//     /* ---------- FIRST DEPOSIT ---------- */
//     const {
//       bankAccountAfter: bankAfterFirst,
//       userAccountAfter: userAfterFirst,
//     } = await deposit(
//       mintSOL,
//       solBankTokenAccount,
//       firstDeposit,
//       "SOL",
//       "depositedSol",
//       "depositedSolShares"
//     );

//     // First deposit: 1:1 shares
//     expect(bankAfterFirst.totalDeposits.toNumber()).toBe(
//       firstDeposit.toNumber()
//     );
//     expect(bankAfterFirst.totalDepositShares.toNumber()).toBe(
//       firstDeposit.toNumber()
//     );
//     expect(userAfterFirst.depositedSol.toNumber()).toBe(
//       firstDeposit.toNumber()
//     );
//     expect(userAfterFirst.depositedSolShares.toNumber()).toBe(
//       firstDeposit.toNumber()
//     );

//     /* ---------- SECOND DEPOSIT ---------- */
//     const bankBeforeSecond = await program.account.bank.fetch(bank);
//     const userBeforeSecond = await program.account.user.fetch(user);

//     const expectedShares = Math.floor(
//       (bankBeforeSecond.totalDepositShares.toNumber() *
//         secondDeposit.toNumber()) /
//         bankBeforeSecond.totalDeposits.toNumber()
//     );

//     const {
//       bankAccountAfter: bankAfterSecond,
//       userAccountAfter: userAfterSecond,
//     } = await deposit(
//       mintSOL,
//       solBankTokenAccount,
//       secondDeposit,
//       "SOL",
//       "depositedSol",
//       "depositedSolShares"
//     );

//     // Bank assertions
//     expect(bankAfterSecond.totalDeposits.toNumber()).toBe(
//       bankBeforeSecond.totalDeposits.toNumber() + secondDeposit.toNumber()
//     );

//     expect(bankAfterSecond.totalDepositShares.toNumber()).toBe(
//       bankBeforeSecond.totalDepositShares.toNumber() + expectedShares
//     );

//     // User assertions
//     expect(userAfterSecond.depositedSol.toNumber()).toBe(
//       userBeforeSecond.depositedSol.toNumber() + secondDeposit.toNumber()
//     );

//     expect(userAfterSecond.depositedSolShares.toNumber()).toBe(
//       userBeforeSecond.depositedSolShares.toNumber() + expectedShares
//     );
//   });

//   it("Withdraw USDC after interest accrual", async () => {
//     // move time forward by 1 hour
//     advanceTime(3600n);
//     const withdrawAmount = new BN(30 * TOKEN_BASE);

//     const {
//       bankBefore,
//       bankAfter,
//       userBefore,
//       userAfter,
//       userTokenBefore,
//       userTokenAfter,
//     } = await withdraw(
//       mintUSDC,
//       usdcBankTokenAccount,
//       withdrawAmount,
//       "USDC",
//       "depositedUsdc",
//       "depositedUsdcShares"
//     );

//     // USER TOKEN BALANCE
//     expect(userTokenAfter).toBe(
//       userTokenBefore + BigInt(withdrawAmount.toString())
//     );

//     // USER DEPOSIT AMOUNT
//     expect(userAfter.depositedUsdc.toNumber()).toBe(
//       userBefore.depositedUsdc.toNumber() - withdrawAmount.toNumber()
//     );

//     // SHARES (same formula as program)
//     const depositRatio =
//       withdrawAmount.toNumber() / bankBefore.totalDeposits.toNumber();

//     const expectedShares = Math.floor(
//       bankBefore.totalDepositShares.toNumber() * depositRatio
//     );

//     expect(userAfter.depositedUsdcShares.toNumber()).toBe(
//       userBefore.depositedUsdcShares.toNumber() - expectedShares
//     );

//     // BANK STATE
//     expect(bankAfter.totalDeposits.toNumber()).toBe(
//       bankBefore.totalDeposits.toNumber() - withdrawAmount.toNumber()
//     );

//     expect(bankAfter.totalDepositShares.toNumber()).toBe(
//       bankBefore.totalDepositShares.toNumber() - expectedShares
//     );
//   });

//   it("Withdraw SOL after interest accrual", async () => {
//     advanceTime(3600n);
//     const withdrawAmount = new BN(10 * TOKEN_BASE);

//     const {
//       bankBefore,
//       bankAfter,
//       userBefore,
//       userAfter,
//       userTokenBefore,
//       userTokenAfter,
//     } = await withdraw(
//       mintSOL,
//       solBankTokenAccount,
//       withdrawAmount,
//       "SOL",
//       "depositedSol",
//       "depositedSolShares"
//     );

//     expect(userTokenAfter).toBe(
//       userTokenBefore + BigInt(withdrawAmount.toString())
//     );

//     const depositRatio =
//       withdrawAmount.toNumber() / bankBefore.totalDeposits.toNumber();

//     const expectedShares = Math.floor(
//       bankBefore.totalDepositShares.toNumber() * depositRatio
//     );

//     expect(userAfter.depositedSol.toNumber()).toBe(
//       userBefore.depositedSol.toNumber() - withdrawAmount.toNumber()
//     );

//     expect(userAfter.depositedSolShares.toNumber()).toBe(
//       userBefore.depositedSolShares.toNumber() - expectedShares
//     );

//     expect(bankAfter.totalDeposits.toNumber()).toBe(
//       bankBefore.totalDeposits.toNumber() - withdrawAmount.toNumber()
//     );

//     expect(bankAfter.totalDepositShares.toNumber()).toBe(
//       bankBefore.totalDepositShares.toNumber() - expectedShares
//     );
//   });
// });

import IDL from "../target/idl/solana_lending_v2.json";
import { SolanaLendingV2 } from "../target/types/solana_lending_v2";
import { startAnchor, ProgramTestContext, BanksClient } from "solana-bankrun";
import { Connection, PublicKey, Keypair } from "@solana/web3.js";
import { BankrunProvider } from "anchor-bankrun";
import { PythSolanaReceiver } from "@pythnetwork/pyth-solana-receiver";
import { BankrunContextWrapper } from "../bankrun-utils/bankrunConnection";
import { Program, BN } from "@coral-xyz/anchor";
import {
  createMint,
  mintTo,
  createAssociatedTokenAccount,
} from "spl-token-bankrun";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { SYSVAR_CLOCK_PUBKEY } from "@solana/web3.js";
import { Clock, start } from "solana-bankrun";

describe("Lending Program Tests", () => {
  // Constants
  const TOKEN_BASE = 10 ** 9;
  const SPL_TOKEN_DECIMALS = 9;

  let context: ProgramTestContext;
  let provider: BankrunProvider;
  let bankrunContextWrapper: BankrunContextWrapper;
  let program: Program<SolanaLendingV2>;
  let banksClient: BanksClient;
  let signer: Keypair;
  let usdcBankTokenAccount: PublicKey;
  let solBankTokenAccount: PublicKey;
  let mintUSDC: PublicKey;
  let mintSOL: PublicKey;
  let programId: PublicKey;
  let solUsdPriceFeedAccount: PublicKey;
  let usdcusdPriceFeedAccount: PublicKey;

  // Shared setup for all tests
  const setupTestContext = async () => {
    programId = new PublicKey(IDL.address);
    const pythAddress = new PublicKey(
      "7UVimffxr9ow1uXYxsr4LHAcV58mLzhmwaeKvJ1pjLiE"
    );
    const devnetConnection = new Connection("https://api.devnet.solana.com");
    const accountInfo = await devnetConnection.getAccountInfo(pythAddress);

    context = await startAnchor(
      "",
      [{ name: "solana_lending_v2", programId: programId }],
      [{ address: pythAddress, info: accountInfo }]
    );

    provider = new BankrunProvider(context);

    const SOL_PRICE_FEED_ID =
      "0xef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d";
    const USDC_USD_PRICE_FEED_ID =
      "0xeaa020c61cc479712813461ce153894a96a6c00b21ed0cfc2798d1f9a9e9c94a";

    bankrunContextWrapper = new BankrunContextWrapper(context);
    const connection = bankrunContextWrapper.connection.toConnection();
    const pythSolanaReceiver = new PythSolanaReceiver({
      connection,
      wallet: provider.wallet,
    });

    solUsdPriceFeedAccount = pythSolanaReceiver.getPriceFeedAccountAddress(
      0,
      SOL_PRICE_FEED_ID
    );
    usdcusdPriceFeedAccount = pythSolanaReceiver.getPriceFeedAccountAddress(
      0,
      USDC_USD_PRICE_FEED_ID
    );

    const feedAccountInfo = await devnetConnection.getAccountInfo(
      solUsdPriceFeedAccount
    );

    context.setAccount(solUsdPriceFeedAccount, feedAccountInfo);
    program = new Program<SolanaLendingV2>(IDL as SolanaLendingV2, provider);
    banksClient = context.banksClient;
    signer = provider.wallet.payer;

    mintUSDC = await createMint(
      // @ts-ignore
      banksClient,
      signer,
      signer.publicKey,
      null,
      SPL_TOKEN_DECIMALS
    );

    mintSOL = await createMint(
      // @ts-ignore
      banksClient,
      signer,
      signer.publicKey,
      null,
      SPL_TOKEN_DECIMALS
    );

    [usdcBankTokenAccount] = PublicKey.findProgramAddressSync(
      [Buffer.from("treasury"), mintUSDC.toBuffer()],
      programId
    );

    [solBankTokenAccount] = PublicKey.findProgramAddressSync(
      [Buffer.from("treasury"), mintSOL.toBuffer()],
      programId
    );
  };

  // Helper function for first deposit
  const deposit = async (
    mint: PublicKey,
    bankTokenAccount: PublicKey,
    depositAmount: BN,
    tokenName: string, // "USDC" or "SOL"
    depositedField: "depositedUsdc" | "depositedSol",
    depositedSharesField: "depositedUsdcShares" | "depositedSolShares"
  ) => {
    const [bank] = PublicKey.findProgramAddressSync(
      [mint.toBuffer()],
      programId
    );
    const [user] = PublicKey.findProgramAddressSync(
      [signer.publicKey.toBuffer()],
      programId
    );

    // Get the user's ATA
    const userTokenAccount = getAssociatedTokenAddressSync(
      mint,
      signer.publicKey,
      false,
      TOKEN_PROGRAM_ID
    );

    // Get token account balances BEFORE deposit
    const bankBeforeInfo = await banksClient.getAccount(bankTokenAccount);
    const bankBeforeBalance = Buffer.from(bankBeforeInfo.data).readBigUInt64LE(
      64
    );
    console.log(
      `${tokenName} bank balance before deposit:`,
      Number(bankBeforeBalance) / TOKEN_BASE,
      "tokens"
    );

    const userBeforeInfo = await banksClient.getAccount(userTokenAccount);
    const userBeforeBalance = Buffer.from(userBeforeInfo.data).readBigUInt64LE(
      64
    );
    console.log(
      `${tokenName} user balance before deposit:`,
      Number(userBeforeBalance) / TOKEN_BASE,
      "tokens"
    );

    // Get Bank PDA data BEFORE deposit
    const bankAccountBefore = await program.account.bank.fetch(bank);
    console.log(
      `${tokenName} Bank total_deposits before:`,
      bankAccountBefore.totalDeposits.toString()
    );
    console.log(
      `${tokenName} Bank total_deposit_shares before:`,
      bankAccountBefore.totalDepositShares.toString()
    );

    // Get User PDA data BEFORE deposit
    const userAccountBefore = await program.account.user.fetch(user);
    console.log(
      `User deposited_${tokenName.toLowerCase()} before:`,
      userAccountBefore[depositedField].toString()
    );
    console.log(
      `User deposited_${tokenName.toLowerCase()}_shares before:`,
      userAccountBefore[depositedSharesField].toString()
    );

    // Execute deposit
    const depositTransaction = await program.methods
      .deposit(depositAmount)
      .accounts({
        signer: signer.publicKey,
        mint: mint,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc({ commitment: "confirmed" });
    console.log(`Deposit ${tokenName}:`, depositTransaction);

    // Get token account balances AFTER deposit
    const userAfterInfo = await banksClient.getAccount(userTokenAccount);
    const userAfterBalance = Buffer.from(userAfterInfo.data).readBigUInt64LE(
      64
    );
    console.log(
      `${tokenName} user balance after deposit:`,
      Number(userAfterBalance) / TOKEN_BASE,
      "tokens"
    );

    const bankAfterInfo = await banksClient.getAccount(bankTokenAccount);
    const bankAfterBalance = Buffer.from(bankAfterInfo.data).readBigUInt64LE(
      64
    );
    console.log(
      `${tokenName} bank balance after deposit:`,
      Number(bankAfterBalance) / TOKEN_BASE,
      "tokens"
    );

    // Get Bank PDA data AFTER deposit
    const bankAccountAfter = await program.account.bank.fetch(bank);
    console.log(
      `${tokenName} Bank total_deposits after:`,
      bankAccountAfter.totalDeposits.toString()
    );
    console.log(
      `${tokenName} Bank total_deposit_shares after:`,
      bankAccountAfter.totalDepositShares.toString()
    );

    // Get User PDA data AFTER deposit
    const userAccountAfter = await program.account.user.fetch(user);
    console.log(
      `User deposited_${tokenName.toLowerCase()} after:`,
      userAccountAfter[depositedField].toString()
    );
    console.log(
      `User deposited_${tokenName.toLowerCase()}_shares after:`,
      userAccountAfter[depositedSharesField].toString()
    );

    // Assertions for token account balances
    const expectedBankBalance =
      bankBeforeBalance + BigInt(depositAmount.toString());
    const expectedUserBalance =
      userBeforeBalance - BigInt(depositAmount.toString());

    // return the variables used for the assertions
    return {
      userAfterBalance: userAfterBalance,
      bankAfterBalance: bankAfterBalance,
      expectedBankBalance: expectedBankBalance,
      expectedUserBalance: expectedUserBalance,
      bankAccountBefore: bankAccountBefore,
      bankAccountAfter: bankAccountAfter,
      userAccountBefore: userAccountBefore,
      userAccountAfter: userAccountAfter,
    };
  };

  const advanceTime = async (time: bigint) => {
    // move time forward by 1 hour
    const currentClock = await banksClient.getClock();
    context.setClock(
      new Clock(
        currentClock.slot,
        currentClock.epochStartTimestamp,
        currentClock.epoch,
        currentClock.leaderScheduleEpoch,
        currentClock.unixTimestamp + time
      )
    );
  };

  const withdraw = async (
    mint: PublicKey,
    bankTokenAccount: PublicKey,
    withdrawAmount: BN,
    tokenName: string,
    depositedField: "depositedUsdc" | "depositedSol",
    depositedSharesField: "depositedUsdcShares" | "depositedSolShares"
  ) => {
    const [bank] = PublicKey.findProgramAddressSync(
      [mint.toBuffer()],
      programId
    );
    const [user] = PublicKey.findProgramAddressSync(
      [signer.publicKey.toBuffer()],
      programId
    );

    const userTokenAccount = getAssociatedTokenAddressSync(
      mint,
      signer.publicKey,
      false,
      TOKEN_PROGRAM_ID
    );

    const bankBefore = await program.account.bank.fetch(bank);
    const userBefore = await program.account.user.fetch(user);

    // this is showing undefined in my first withdraw test
    const userTokenBefore = Buffer.from(
      (await banksClient.getAccount(userTokenAccount))!.data
    ).readBigUInt64LE(64);
    console.log("user token before", userTokenBefore);

    await program.methods
      .withdraw(withdrawAmount)
      .accounts({
        signer: signer.publicKey,
        mint,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc({ commitment: "confirmed" });

    const bankAfter = await program.account.bank.fetch(bank);
    const userAfter = await program.account.user.fetch(user);

    const userTokenAfter = Buffer.from(
      (await banksClient.getAccount(userTokenAccount))!.data
    ).readBigUInt64LE(64);
    console.log(userTokenAfter);

    return {
      bankBefore,
      bankAfter,
      userBefore,
      userAfter,
      userTokenBefore,
      userTokenAfter,
    };
  };

  const initializeBanks = async () => {
    // Initialize USDC Bank
    const initUSDCBankTransaction = await program.methods
      .initializeBank(0.8, 0.75, 0.5)
      .accounts({
        signer: signer.publicKey,
        mint: mintUSDC,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc({ commitment: "confirmed" });
    console.log("create USDC Bank Account: ", initUSDCBankTransaction);

    const usdcAmount = 10_000 * TOKEN_BASE;
    const mintUSDCTransaction = await mintTo(
      // @ts-ignore
      banksClient,
      signer,
      mintUSDC,
      usdcBankTokenAccount,
      signer,
      usdcAmount
    );
    console.log("MINT USDC to Bank:", mintUSDCTransaction);

    // Initialize SOL Bank
    const initSOLBankTransaction = await program.methods
      .initializeBank(0.8, 0.75, 0.5)
      .accounts({
        signer: signer.publicKey,
        mint: mintSOL,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc({ commitment: "confirmed" });
    console.log("create SOL Bank Account: ", initSOLBankTransaction);

    const solAmount = 10_000 * TOKEN_BASE;
    const mintSOLTransaction = await mintTo(
      // @ts-ignore
      banksClient,
      signer,
      mintSOL,
      solBankTokenAccount,
      signer,
      solAmount
    );
    console.log("MINT SOL to Bank:", mintSOLTransaction);
  };

  const initializeUser = async () => {
    // create user's token accounts
    const userUSDCTokenAccount = await createAssociatedTokenAccount(
      // @ts-ignore
      banksClient,
      signer,
      mintUSDC,
      signer.publicKey
    );
    console.log("User USDC Account:", userUSDCTokenAccount);

    const usdcAmount = 10_000 * TOKEN_BASE;
    const mintUSDCTransaction = await mintTo(
      // @ts-ignore
      banksClient,
      signer,
      mintUSDC,
      userUSDCTokenAccount,
      signer,
      usdcAmount
    );
    console.log("MINT USDC to User:", mintUSDCTransaction);

    const userSOLTokenAccount = await createAssociatedTokenAccount(
      // @ts-ignore
      banksClient,
      signer,
      mintSOL,
      signer.publicKey
    );
    console.log("User SOL Account:", userSOLTokenAccount);

    const solAmount = 10_000 * TOKEN_BASE;
    const mintSOLTransaction = await mintTo(
      // @ts-ignore
      banksClient,
      signer,
      mintSOL,
      userSOLTokenAccount,
      signer,
      solAmount
    );
    console.log("MINT SOL to User:", mintSOLTransaction);

    // call method
    const initUserTransaction = await program.methods
      .initializeUser(mintUSDC)
      .accounts({ signer: signer.publicKey })
      .rpc({ commitment: "confirmed" });
    console.log("create User Account: ", initUserTransaction);
  };

  it("Test init and Fund USDC Bank", async () => {
    await setupTestContext();

    const initUSDCBankTransaction = await program.methods
      .initializeBank(0.8, 0.75, 0.5)
      .accounts({
        signer: signer.publicKey,
        mint: mintUSDC,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc({ commitment: "confirmed" });
    console.log("create USDC Bank Account: ", initUSDCBankTransaction);

    const amount = 10_000 * TOKEN_BASE;
    const mintTransaction = await mintTo(
      // @ts-ignore
      banksClient,
      signer,
      mintUSDC,
      usdcBankTokenAccount,
      signer,
      amount
    );
    console.log("MINT USDC to Bank:", mintTransaction);
  });

  it("Test init and Fund SOL Bank", async () => {
    await setupTestContext();

    const initSOLBankTransaction = await program.methods
      .initializeBank(0.8, 0.75, 0.5)
      .accounts({
        signer: signer.publicKey,
        mint: mintSOL,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc({ commitment: "confirmed" });
    console.log("create USDC Bank Account: ", initSOLBankTransaction);

    const amount = 10_000 * TOKEN_BASE;
    const mintTransaction = await mintTo(
      // @ts-ignore
      banksClient,
      signer,
      mintSOL,
      solBankTokenAccount,
      signer,
      amount
    );
    console.log("MINT SOL to Bank:", mintTransaction);
  });

  it("Test init and Fund User", async () => {
    await setupTestContext();

    // create user's token accounts
    const userUSDCTokenAccount = await createAssociatedTokenAccount(
      // @ts-ignore
      banksClient,
      signer,
      mintUSDC,
      signer.publicKey
    );
    console.log("User USDC Account:", userUSDCTokenAccount);

    const amount = 10_000 * TOKEN_BASE;
    const mintTransaction = await mintTo(
      // @ts-ignore
      banksClient,
      signer,
      mintUSDC,
      userUSDCTokenAccount,
      signer,
      amount
    );
    console.log("MINT USDC to User:", mintTransaction);

    const userSOLTokenAccount = await createAssociatedTokenAccount(
      // @ts-ignore
      banksClient,
      signer,
      mintSOL,
      signer.publicKey
    );
    console.log("User SOL Account:", userSOLTokenAccount);

    const mintSOLTransaction = await mintTo(
      // @ts-ignore
      banksClient,
      signer,
      mintSOL,
      userSOLTokenAccount,
      signer,
      amount
    );
    // call method
    const initUserTransaction = await program.methods
      .initializeUser(mintUSDC)
      .accounts({ signer: signer.publicKey })
      .rpc({ commitment: "confirmed" });
    console.log("create User Account: ", initUserTransaction);
  });

  it("Test Deposit USDC (two deposits, same user)", async () => {
    await setupTestContext();
    await initializeBanks();
    await initializeUser();

    const firstDeposit = new BN(100 * TOKEN_BASE);
    const secondDeposit = new BN(50 * TOKEN_BASE);

    const [bank] = PublicKey.findProgramAddressSync(
      [mintUSDC.toBuffer()],
      programId
    );
    const [user] = PublicKey.findProgramAddressSync(
      [signer.publicKey.toBuffer()],
      programId
    );

    /* ---------- FIRST DEPOSIT ---------- */
    const {
      bankAccountAfter: bankAfterFirst,
      userAccountAfter: userAfterFirst,
    } = await deposit(
      mintUSDC,
      usdcBankTokenAccount,
      firstDeposit,
      "USDC",
      "depositedUsdc",
      "depositedUsdcShares"
    );

    // First deposit: 1:1 shares
    expect(bankAfterFirst.totalDeposits.toNumber()).toBe(
      firstDeposit.toNumber()
    );
    expect(bankAfterFirst.totalDepositShares.toNumber()).toBe(
      firstDeposit.toNumber()
    );
    expect(userAfterFirst.depositedUsdc.toNumber()).toBe(
      firstDeposit.toNumber()
    );
    expect(userAfterFirst.depositedUsdcShares.toNumber()).toBe(
      firstDeposit.toNumber()
    );

    /* ---------- SECOND DEPOSIT ---------- */
    const bankBeforeSecond = await program.account.bank.fetch(bank);
    const userBeforeSecond = await program.account.user.fetch(user);

    const expectedShares = Math.floor(
      (bankBeforeSecond.totalDepositShares.toNumber() *
        secondDeposit.toNumber()) /
        bankBeforeSecond.totalDeposits.toNumber()
    );

    const {
      bankAccountAfter: bankAfterSecond,
      userAccountAfter: userAfterSecond,
    } = await deposit(
      mintUSDC,
      usdcBankTokenAccount,
      secondDeposit,
      "USDC",
      "depositedUsdc",
      "depositedUsdcShares"
    );

    // Bank assertions
    expect(bankAfterSecond.totalDeposits.toNumber()).toBe(
      bankBeforeSecond.totalDeposits.toNumber() + secondDeposit.toNumber()
    );

    expect(bankAfterSecond.totalDepositShares.toNumber()).toBe(
      bankBeforeSecond.totalDepositShares.toNumber() + expectedShares
    );

    // User assertions
    expect(userAfterSecond.depositedUsdc.toNumber()).toBe(
      userBeforeSecond.depositedUsdc.toNumber() + secondDeposit.toNumber()
    );

    expect(userAfterSecond.depositedUsdcShares.toNumber()).toBe(
      userBeforeSecond.depositedUsdcShares.toNumber() + expectedShares
    );
  });

  it("Test Deposit SOL (two deposits, same user)", async () => {
    await setupTestContext();
    await initializeBanks();
    await initializeUser();

    const firstDeposit = new BN(40 * TOKEN_BASE);
    const secondDeposit = new BN(20 * TOKEN_BASE);

    const [bank] = PublicKey.findProgramAddressSync(
      [mintSOL.toBuffer()],
      programId
    );
    const [user] = PublicKey.findProgramAddressSync(
      [signer.publicKey.toBuffer()],
      programId
    );

    /* ---------- FIRST DEPOSIT ---------- */
    const {
      bankAccountAfter: bankAfterFirst,
      userAccountAfter: userAfterFirst,
    } = await deposit(
      mintSOL,
      solBankTokenAccount,
      firstDeposit,
      "SOL",
      "depositedSol",
      "depositedSolShares"
    );

    // First deposit: 1:1 shares
    expect(bankAfterFirst.totalDeposits.toNumber()).toBe(
      firstDeposit.toNumber()
    );
    expect(bankAfterFirst.totalDepositShares.toNumber()).toBe(
      firstDeposit.toNumber()
    );
    expect(userAfterFirst.depositedSol.toNumber()).toBe(
      firstDeposit.toNumber()
    );
    expect(userAfterFirst.depositedSolShares.toNumber()).toBe(
      firstDeposit.toNumber()
    );

    /* ---------- SECOND DEPOSIT ---------- */
    const bankBeforeSecond = await program.account.bank.fetch(bank);
    const userBeforeSecond = await program.account.user.fetch(user);

    const expectedShares = Math.floor(
      (bankBeforeSecond.totalDepositShares.toNumber() *
        secondDeposit.toNumber()) /
        bankBeforeSecond.totalDeposits.toNumber()
    );

    const {
      bankAccountAfter: bankAfterSecond,
      userAccountAfter: userAfterSecond,
    } = await deposit(
      mintSOL,
      solBankTokenAccount,
      secondDeposit,
      "SOL",
      "depositedSol",
      "depositedSolShares"
    );

    // Bank assertions
    expect(bankAfterSecond.totalDeposits.toNumber()).toBe(
      bankBeforeSecond.totalDeposits.toNumber() + secondDeposit.toNumber()
    );

    expect(bankAfterSecond.totalDepositShares.toNumber()).toBe(
      bankBeforeSecond.totalDepositShares.toNumber() + expectedShares
    );

    // User assertions
    expect(userAfterSecond.depositedSol.toNumber()).toBe(
      userBeforeSecond.depositedSol.toNumber() + secondDeposit.toNumber()
    );

    expect(userAfterSecond.depositedSolShares.toNumber()).toBe(
      userBeforeSecond.depositedSolShares.toNumber() + expectedShares
    );
  });

  it("Withdraw USDC after interest accrual", async () => {
    await setupTestContext();
    await initializeBanks();
    await initializeUser();

    // Setup initial deposits
    const initialDeposit = new BN(100 * TOKEN_BASE);
    await deposit(
      mintUSDC,
      usdcBankTokenAccount,
      initialDeposit,
      "USDC",
      "depositedUsdc",
      "depositedUsdcShares"
    );

    // move time forward by 1 hour
    // this advance time shit aint working or your logic is faulty
    await advanceTime(3600n);

    // the withdrawal amount should be the total amount with interest
    // get the total deposited in the bank
    const [bank] = PublicKey.findProgramAddressSync(
      [mintUSDC.toBuffer()],
      programId
    );
    const [user] = PublicKey.findProgramAddressSync(
      [signer.publicKey.toBuffer()],
      programId
    );
    const bankAccount = await program.account.bank.fetch(bank);
    const userAccount = await program.account.user.fetch(user);
    const totalDeposits = bankAccount.totalDeposits.toNumber();
    const totalShares = bankAccount.totalDepositShares.toNumber();
    const valuePerShare = totalDeposits / totalShares;
    // the token the user has plus accrued interest
    const userValue = userAccount.depositedUsdc.toNumber() / valuePerShare;
    // calculate the value per share and user value

    const withdrawAmount = new BN(userValue);
    // expect(userValue).toBeGreaterThan(initialDeposit.toNumber());

    const {
      bankBefore,
      bankAfter,
      userBefore,
      userAfter,
      userTokenBefore,
      userTokenAfter,
    } = await withdraw(
      mintUSDC,
      usdcBankTokenAccount,
      withdrawAmount,
      "USDC",
      "depositedUsdc",
      "depositedUsdcShares"
    );

    // USER TOKEN BALANCE
    expect(userTokenAfter).toBe(
      userTokenBefore + BigInt(withdrawAmount.toString())
    );

    // USER DEPOSIT AMOUNT
    expect(userAfter.depositedUsdc.toNumber()).toBe(
      userBefore.depositedUsdc.toNumber() - withdrawAmount.toNumber()
    );

    // SHARES (same formula as program)
    const depositRatio =
      withdrawAmount.toNumber() / bankBefore.totalDeposits.toNumber();

    const expectedShares = Math.floor(
      bankBefore.totalDepositShares.toNumber() * depositRatio
    );

    expect(userAfter.depositedUsdcShares.toNumber()).toBe(
      userBefore.depositedUsdcShares.toNumber() - expectedShares
    );

    // BANK STATE
    expect(bankAfter.totalDeposits.toNumber()).toBe(
      bankBefore.totalDeposits.toNumber() - withdrawAmount.toNumber()
    );

    expect(bankAfter.totalDepositShares.toNumber()).toBe(
      bankBefore.totalDepositShares.toNumber() - expectedShares
    );
  });
});
