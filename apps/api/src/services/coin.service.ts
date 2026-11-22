import mongoose from 'mongoose';
import { CoinLedger } from '../models/CoinLedger.js';
import { User } from '../models/User.js';
import { logger } from '../config/logger.js';

export interface CreditCoinsParams {
  studentId: string | mongoose.Types.ObjectId;
  sessionId: string | mongoose.Types.ObjectId;
  quizId: string | mongoose.Types.ObjectId;
  questionId: string;
  basePoints: number;
  speedBonus: number;
  totalPoints: number;
  amount?: number;
  reason?: string;
}

export interface CreditCoinsResult {
  success: boolean;
  coinsCredited: number;
  balanceAfter: number;
  isDuplicate: boolean;
}

/**
 * Idempotently awards coins to a student for answering a quiz question correctly.
 * Compound unique index on CoinLedger prevents any duplicate awards.
 */
export async function creditCoins(params: CreditCoinsParams): Promise<CreditCoinsResult> {
  const {
    studentId,
    sessionId,
    quizId,
    questionId,
    basePoints,
    speedBonus,
    totalPoints,
    amount = totalPoints, // Default 1 coin per point
    reason = 'QUIZ_QUESTION_CORRECT',
  } = params;

  if (amount <= 0) {
    const user = await User.findById(studentId);
    return {
      success: true,
      coinsCredited: 0,
      balanceAfter: user?.coins || 0,
      isDuplicate: false,
    };
  }

  const sId = new mongoose.Types.ObjectId(studentId);
  const sessId = new mongoose.Types.ObjectId(sessionId);
  const qId = new mongoose.Types.ObjectId(quizId);

  try {
    // 1. Atomically increment student's coin balance on User model
    const updatedUser = await User.findByIdAndUpdate(
      sId,
      { $inc: { coins: amount } },
      { new: true }
    );

    const balanceAfter = updatedUser?.coins || amount;

    // 2. Record immutable transaction in CoinLedger
    await CoinLedger.create({
      studentId: sId,
      sessionId: sessId,
      quizId: qId,
      questionId,
      basePoints,
      speedBonus,
      totalPoints,
      amount,
      transactionType: 'QUESTION_SCORE',
      reason,
      balanceAfter,
    });

    return {
      success: true,
      coinsCredited: amount,
      balanceAfter,
      isDuplicate: false,
    };
  } catch (err: any) {
    // Duplicate transaction prevented by unique compound index
    if (err.code === 11000) {
      logger.warn('Duplicate coin transaction prevented by ledger unique index:', {
        studentId: sId.toString(),
        sessionId: sessId.toString(),
        questionId,
      });

      // Roll back the user increment if ledger entry already existed
      await User.findByIdAndUpdate(sId, { $inc: { coins: -amount } });
      const user = await User.findById(sId);

      return {
        success: false,
        coinsCredited: 0,
        balanceAfter: user?.coins || 0,
        isDuplicate: true,
      };
    }

    logger.error('Unexpected error while crediting coins:', err);
    throw err;
  }
}

/**
 * Audits and safely recalculates a student's coin balance from the immutable ledger.
 */
export async function recalculateStudentBalance(
  studentId: string | mongoose.Types.ObjectId
): Promise<number> {
  const sId = new mongoose.Types.ObjectId(studentId);

  const aggregateResult = await CoinLedger.aggregate([
    { $match: { studentId: sId } },
    { $group: { _id: null, totalCoins: { $sum: '$amount' } } },
  ]);

  const verifiedBalance = aggregateResult[0]?.totalCoins || 0;

  await User.findByIdAndUpdate(sId, { coins: verifiedBalance });

  return verifiedBalance;
}

/**
 * Retrieves full audit trail of coin transactions for a student.
 */
export async function getStudentLedgerHistory(
  studentId: string | mongoose.Types.ObjectId,
  limit = 50
) {
  const sId = new mongoose.Types.ObjectId(studentId);
  return CoinLedger.find({ studentId: sId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
}
