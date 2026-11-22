import mongoose, { Schema, Document } from 'mongoose';

export interface ICoinLedger extends Document {
  studentId: mongoose.Types.ObjectId;
  sessionId: mongoose.Types.ObjectId;
  quizId: mongoose.Types.ObjectId;
  questionId: string;
  basePoints: number;
  speedBonus: number;
  totalPoints: number;
  amount: number;
  transactionType: string;
  reason: string;
  balanceAfter: number;
  createdAt: Date;
}

const CoinLedgerSchema = new Schema<ICoinLedger>(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sessionId: {
      type: Schema.Types.ObjectId,
      ref: 'LiveSession',
      required: true,
      index: true,
    },
    quizId: {
      type: Schema.Types.ObjectId,
      ref: 'Quiz',
      required: true,
      index: true,
    },
    questionId: {
      type: String,
      required: true,
      index: true,
    },
    basePoints: {
      type: Number,
      required: true,
      default: 0,
    },
    speedBonus: {
      type: Number,
      required: true,
      default: 0,
    },
    totalPoints: {
      type: Number,
      required: true,
      default: 0,
    },
    amount: {
      type: Number,
      required: true,
      default: 0,
    },
    transactionType: {
      type: String,
      required: true,
      default: 'QUESTION_SCORE',
    },
    reason: {
      type: String,
      default: 'QUIZ_QUESTION_CORRECT',
    },
    balanceAfter: {
      type: Number,
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false }, // Immutable transaction ledger
  }
);

// CRITICAL IDEMPOTENCY: Exactly one coin transaction per student per question per session!
CoinLedgerSchema.index({ sessionId: 1, questionId: 1, studentId: 1 }, { unique: true });
CoinLedgerSchema.index({ studentId: 1, createdAt: -1 });

export const CoinLedger = mongoose.model<ICoinLedger>('CoinLedger', CoinLedgerSchema);
