import mongoose, { Schema, Document } from 'mongoose';

export interface ICoinLedger extends Document {
  studentId: mongoose.Types.ObjectId;
  sessionId: mongoose.Types.ObjectId;
  questionId: string;
  amount: number;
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
    questionId: {
      type: String,
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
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
    timestamps: { createdAt: true, updatedAt: false }, // Immutable ledger
  }
);

// Idempotent coin award constraint: prevents double coins for the same question
CoinLedgerSchema.index({ sessionId: 1, questionId: 1, studentId: 1 }, { unique: true });

export const CoinLedger = mongoose.model<ICoinLedger>('CoinLedger', CoinLedgerSchema);
