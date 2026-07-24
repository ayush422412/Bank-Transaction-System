import mongoose from "mongoose";
import transactionModel from "../models/transaction.model.js";
import ledgerModel from "../models/ledger.model.js";
import accountModel from "../models/account.model.js";
import User from "../models/user.model.js";
import emailService from "../services/email.service.js";

/**
 * ------------------------------------------
 * Create User to User Transaction
 * ------------------------------------------
 */
export async function createTransaction(req, res) {

    const { fromAccount, toAccount, amount, idempotencyKey } = req.body;

    if (!fromAccount || !toAccount || !amount || !idempotencyKey) {
        return res.status(400).json({
            message: "fromAccount, toAccount, amount and idempotencyKey are required"
        });
    }

    /**
     * Sender account must belong to logged in user
     */
    const senderAccount = await accountModel.findOne({
        _id: fromAccount,
        user: req.user._id
    });

    if (!senderAccount) {
        return res.status(404).json({
            message: "Sender account not found"
        });
    }

    const receiverAccount = await accountModel.findById(toAccount);

    if (!receiverAccount) {
        return res.status(404).json({
            message: "Receiver account not found"
        });
    }

    /**
     * Idempotency
     */
    const existingTransaction = await transactionModel.findOne({
        idempotencyKey
    });

    if (existingTransaction) {

        switch (existingTransaction.status) {

            case "COMPLETED":
                return res.status(200).json({
                    message: "Transaction already processed",
                    transaction: existingTransaction
                });

            case "PENDING":
                return res.status(200).json({
                    message: "Transaction is still processing"
                });

            case "FAILED":
                return res.status(400).json({
                    message: "Previous transaction failed. Retry."
                });

            case "REVERSED":
                return res.status(400).json({
                    message: "Transaction reversed. Retry."
                });
        }

    }

    /**
     * Account status
     */

    if (
        senderAccount.status !== "ACTIVE" ||
        receiverAccount.status !== "ACTIVE"
    ) {
        return res.status(400).json({
            message: "Both accounts must be ACTIVE"
        });
    }

    /**
     * Balance
     */

    const balance = await senderAccount.getBalance();

    if (balance < amount) {
        return res.status(400).json({
            message: "Insufficient balance"
        });
    }

    let session;

    try {

        session = await mongoose.startSession();

        session.startTransaction();

        /**
         * Transaction
         */

        const transaction = (
            await transactionModel.create([{
                fromAccount,
                toAccount,
                amount,
                idempotencyKey,
                status: "PENDING"
            }], { session })
        )[0];

        /**
         * Debit
         */

        await ledgerModel.create([{
            account: fromAccount,
            transaction: transaction._id,
            amount,
            type: "DEBIT"
        }], { session });

        /**
         * Credit
         */

        await ledgerModel.create([{
            account: toAccount,
            transaction: transaction._id,
            amount,
            type: "CREDIT"
        }], { session });

        /**
         * Complete Transaction
         */

        await transactionModel.findByIdAndUpdate(
            transaction._id,
            {
                status: "COMPLETED"
            },
            {
                session
            }
        );

        await session.commitTransaction();

        /**
         * Email after successful commit
         */

        await emailService.sendTransactionEmail(
            req.user.email,
            req.user.name,
            amount,
            receiverAccount.accountNumber
        );

        return res.status(201).json({
            message: "Transaction completed successfully",
            transaction
        });

    }
    catch (err) {

        if (session) {
            await session.abortTransaction();
        }

        console.error(err);

        return res.status(500).json({
            message: "Transaction failed"
        });

    }
    finally {

        if (session) {
            await session.endSession();
        }

    }

}

/**
 * ------------------------------------------
 * Initial Funds (System -> User)
 * ------------------------------------------
 */

export async function createInitialFundsTransaction(req, res) {

    const { toAccount, amount, idempotencyKey } = req.body;

    if (!toAccount || !amount || !idempotencyKey) {
        return res.status(400).json({
            message: "toAccount, amount and idempotencyKey are required"
        });
    }

    /**
     * System User
     */

    const systemUser = await userModel
        .findOne({
            systemUser: true
        })
        .select("+systemUser");

    if (!systemUser) {
        return res.status(500).json({
            message: "System user not found"
        });
    }

    /**
     * System Account
     */

    const systemAccount = await accountModel.findOne({
        user: systemUser._id
    });

    if (!systemAccount) {
        return res.status(500).json({
            message: "System account not found"
        });
    }

    /**
     * Receiver Account
     */

    const receiverAccount = await accountModel.findById(toAccount);

    if (!receiverAccount) {
        return res.status(404).json({
            message: "Receiver account not found"
        });
    }

    let session;

    try {

        session = await mongoose.startSession();

        session.startTransaction();

        const transaction = (
            await transactionModel.create([{
                fromAccount: systemAccount._id,
                toAccount,
                amount,
                idempotencyKey,
                status: "PENDING"
            }], { session })
        )[0];

        await ledgerModel.create([{
            account: systemAccount._id,
            amount,
            transaction: transaction._id,
            type: "DEBIT"
        }], { session });

        

        await ledgerModel.create([{
            account: toAccount,
            amount,
            transaction: transaction._id,
            type: "CREDIT"
        }], { session });

        await transactionModel.findByIdAndUpdate(
            transaction._id,
            {
                status: "COMPLETED"
            },
            {
                session
            }
        );

        await session.commitTransaction();

        return res.status(201).json({
            message: "Initial funds added successfully",
            transaction
        });

    }
    catch (err) {

        if (session) {
            await session.abortTransaction();
        }

        console.error(err);

        return res.status(500).json({
            message: "Initial funds transaction failed"
        });

    }
    finally {

        if (session) {
            await session.endSession();
        }

    }

}