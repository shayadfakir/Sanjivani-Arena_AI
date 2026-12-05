import mongoose, { Schema, Document } from 'mongoose';
import type { QuizStatus, Question, QuizSettings } from '@classquiz/shared';

export interface IQuiz extends Document {
  title: string;
  description?: string;
  subject?: string;
  instructions?: string;
  coverImageUrl?: string;
  creatorId: mongoose.Types.ObjectId;
  status: QuizStatus;
  questions: Question[];
  totalQuestions: number;
  totalDurationSeconds: number;
  settings: QuizSettings;
  scheduledAt?: Date | null;
  scheduledTimezone?: string;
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
    id: {
      type: String,
      default: () => new mongoose.Types.ObjectId().toString(),
    },
    order: { type: Number, required: true },
    text: { type: String, required: true, trim: true },
    imageUrl: { type: String, default: '' },
    durationSeconds: { type: Number, required: true, default: 30 },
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

const QuizSettingsMongooseSchema = new Schema(
  {
    defaultDurationSeconds: { type: Number, default: 30 },
    randomizeQuestions: { type: Boolean, default: false },
    randomizeAnswers: { type: Boolean, default: false },
    showLeaderboard: { type: Boolean, default: true },
    showQuestionsOnStudentDevice: { type: Boolean, default: false },
    leaderboardDurationSeconds: { type: Number, default: 6 },
    maxParticipants: { type: Number, default: 60 },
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
      default: 'General',
      trim: true,
    },
    instructions: {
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
      enum: ['draft', 'published', 'scheduled'],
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
    settings: {
      type: QuizSettingsMongooseSchema,
      default: () => ({
        defaultDurationSeconds: 30,
        randomizeQuestions: false,
        randomizeAnswers: false,
        showLeaderboard: true,
        showQuestionsOnStudentDevice: false,
        leaderboardDurationSeconds: 6,
        maxParticipants: 60,
      }),
    },
    scheduledAt: {
      type: Date,
      default: null,
      index: true,
    },
    scheduledTimezone: {
      type: String,
      default: 'Asia/Kolkata',
    },
  },
  {
    timestamps: true,
  }
);

// Pre-save calculation
QuizSchema.pre('save', function () {
  if (this.questions) {
    this.totalQuestions = this.questions.length;
    this.totalDurationSeconds = this.questions.reduce(
      (sum, q) => sum + (q.durationSeconds || 30),
      0
    );
  }
});

QuizSchema.index({ creatorId: 1, updatedAt: -1 });
QuizSchema.index({ creatorId: 1, status: 1 });
QuizSchema.index({ creatorId: 1, subject: 1 });
QuizSchema.index({ creatorId: 1, createdAt: -1 });

export const Quiz = mongoose.model<IQuiz>('Quiz', QuizSchema);
