import mongoose, { Schema, Document } from 'mongoose';
import type { SessionState, LiveSessionSettings } from '@classquiz/shared';

export interface ILiveSession extends Document {
  roomCode: string;
  quizId: mongoose.Types.ObjectId;
  quizTitle: string;
  teacherId: mongoose.Types.ObjectId;
  state: SessionState;
  currentQuestionIndex: number;
  totalQuestions: number;
  startedAt?: Date;
  endedAt?: Date;
  currentQuestionStartedAt?: Date;
  currentQuestionEndsAt?: Date;
  settings: LiveSessionSettings;
  displayToken: string;
  createdAt: Date;
  updatedAt: Date;
}

const LiveSessionSchema = new Schema<ILiveSession>(
  {
    roomCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      length: 6,
      index: true,
    },
    quizId: {
      type: Schema.Types.ObjectId,
      ref: 'Quiz',
      required: true,
      index: true,
    },
    quizTitle: {
      type: String,
      required: true,
    },
    teacherId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    state: {
      type: String,
      enum: [
        'LOBBY',
        'QUESTION_ACTIVE',
        'QUESTION_LOCKED',
        'QUESTION_REVEAL',
        'LEADERBOARD',
        'COMPLETED',
        'CANCELLED',
      ],
      default: 'LOBBY',
      index: true,
    },
    currentQuestionIndex: {
      type: Number,
      default: -1,
    },
    totalQuestions: {
      type: Number,
      required: true,
    },
    startedAt: { type: Date },
    endedAt: { type: Date },
    currentQuestionStartedAt: { type: Date },
    currentQuestionEndsAt: { type: Date },
    settings: {
      allowSpeedBonus: { type: Boolean, default: true },
      leaderboardDurationSeconds: { type: Number, default: 6 },
      maxParticipants: { type: Number, default: 60 },
      autoAdvanceQuestions: { type: Boolean, default: false },
      allowLateJoin: { type: Boolean, default: false },
    },
    displayToken: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

LiveSessionSchema.index({ teacherId: 1, state: 1 });

export const LiveSession = mongoose.model<ILiveSession>('LiveSession', LiveSessionSchema);
