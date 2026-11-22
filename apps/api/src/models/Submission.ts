import mongoose, { Schema, Document } from 'mongoose';
import type { AnswerColor } from '@classquiz/shared';

export interface ISubmission extends Document {
  sessionId: mongoose.Types.ObjectId;
  questionIndex: number;
  questionId: string;
  studentId: mongoose.Types.ObjectId;
  submittedColor: AnswerColor;
  submittedOptionId: string;
  isCorrect: boolean;
  basePoints: number;
  speedBonus: number;
  totalPoints: number;
  coinsEarned: number;
  responseTimeMs: number;
  submittedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const SubmissionSchema = new Schema<ISubmission>(
  {
    sessionId: {
      type: Schema.Types.ObjectId,
      ref: 'LiveSession',
      required: true,
      index: true,
    },
    questionIndex: {
      type: Number,
      required: true,
    },
    questionId: {
      type: String,
      required: true,
      index: true,
    },
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    submittedColor: {
      type: String,
      enum: ['RED', 'BLUE', 'YELLOW', 'GREEN'],
      required: true,
    },
    submittedOptionId: {
      type: String,
      required: true,
    },
    isCorrect: {
      type: Boolean,
      required: true,
    },
    basePoints: {
      type: Number,
      default: 0,
    },
    speedBonus: {
      type: Number,
      default: 0,
    },
    totalPoints: {
      type: Number,
      default: 0,
    },
    coinsEarned: {
      type: Number,
      default: 0,
    },
    responseTimeMs: {
      type: Number,
      default: 0,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// CRITICAL UNIQUE CONSTRAINT: Exactly one submission per student per question per session!
SubmissionSchema.index({ sessionId: 1, questionId: 1, studentId: 1 }, { unique: true });
SubmissionSchema.index({ sessionId: 1, questionIndex: 1 });
SubmissionSchema.index({ studentId: 1, createdAt: -1 });

export const Submission = mongoose.model<ISubmission>('Submission', SubmissionSchema);
