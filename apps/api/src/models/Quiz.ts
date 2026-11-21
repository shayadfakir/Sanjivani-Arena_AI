import mongoose, { Schema, Document } from 'mongoose';
import type { QuizStatus, Question } from '@classquiz/shared';

export interface IQuiz extends Document {
  title: string;
  description?: string;
  subject?: string;
  coverImageUrl?: string;
  creatorId: mongoose.Types.ObjectId;
  status: QuizStatus;
  questions: Question[];
  totalQuestions: number;
  totalDurationSeconds: number;
  createdAt: Date;
  updatedAt: Date;
}

const QuestionOptionSchema = new Schema(
  {
    id: { type: String, required: true },
    text: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const QuestionSchema = new Schema(
  {
    id: { type: String, required: true },
    order: { type: Number, required: true },
    text: { type: String, required: true, trim: true },
    imageUrl: { type: String, default: '' },
    durationSeconds: { type: Number, required: true },
    options: {
      type: [QuestionOptionSchema],
      validate: [
        (val: any[]) => val.length === 4,
        'Question must have exactly 4 options',
      ],
      required: true,
    },
    correctOptionId: { type: String, required: true },
    explanation: { type: String, default: '' },
  },
  { _id: false }
);

const QuizSchema = new Schema<IQuiz>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    subject: {
      type: String,
      default: '',
      trim: true,
    },
    coverImageUrl: {
      type: String,
      default: '',
    },
    creatorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['draft', 'published'],
      default: 'draft',
      index: true,
    },
    questions: {
      type: [QuestionSchema],
      default: [],
    },
    totalQuestions: {
      type: Number,
      default: 0,
    },
    totalDurationSeconds: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

QuizSchema.index({ creatorId: 1, updatedAt: -1 });

export const Quiz = mongoose.model<IQuiz>('Quiz', QuizSchema);
