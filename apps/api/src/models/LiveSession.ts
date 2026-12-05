import mongoose, { Schema, Document } from 'mongoose';
import type { SessionState, QuestionState, LiveSessionSettings, AnswerColor } from '@classquiz/shared';

export interface IColorMapping {
  color: AnswerColor;
  optionId: string;
  text: string;
}

export interface IParticipant {
  studentId: mongoose.Types.ObjectId;
  displayName: string;
  prn?: string;
  joinedAt: Date;
  isOnline: boolean;
  socketId?: string;
  totalScore: number;
  totalCoins: number;
  streak: number;
  previousRank?: number;
  currentRank?: number;
  correctAnswersCount?: number;
  totalResponseTimeMs?: number;
}

export interface ILiveSession extends Document {
  roomCode: string;
  quizId: mongoose.Types.ObjectId;
  quizTitle: string;
  teacherId: mongoose.Types.ObjectId;
  state: SessionState;
  currentQuestionIndex: number;
  currentQuestionState: QuestionState;
  colorMapping?: IColorMapping[];
  totalQuestions: number;
  startedAt?: Date;
  endedAt?: Date;
  currentQuestionStartedAt?: Date;
  currentQuestionEndsAt?: Date;
  settings: LiveSessionSettings;
  displayToken: string;
  participants: IParticipant[];
  createdAt: Date;
  updatedAt: Date;
}

const ParticipantSchema = new Schema<IParticipant>(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
    },
    prn: {
      type: String,
      trim: true,
      default: '',
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
    isOnline: {
      type: Boolean,
      default: true,
    },
    socketId: {
      type: String,
    },
    totalScore: {
      type: Number,
      default: 0,
    },
    totalCoins: {
      type: Number,
      default: 0,
    },
    streak: {
      type: Number,
      default: 0,
    },
    previousRank: {
      type: Number,
      default: 0,
    },
    currentRank: {
      type: Number,
      default: 0,
    },
    correctAnswersCount: {
      type: Number,
      default: 0,
    },
    totalResponseTimeMs: {
      type: Number,
      default: 0,
    },
  },
  { _id: false }
);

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
        'CREATED',
        'WAITING',
        'IN_PROGRESS',
        'PAUSED',
        'COMPLETED',
        'CANCELLED',
      ],
      default: 'WAITING',
      index: true,
    },
    currentQuestionIndex: {
      type: Number,
      default: -1,
    },
    currentQuestionState: {
      type: String,
      enum: [
        'READY',
        'WAITING',
        'QUESTION_ACTIVE',
        'ANSWER_SUBMITTED',
        'QUESTION_LOCKED',
        'ANSWER_REVEALED',
        'LEADERBOARD',
        'NEXT_QUESTION',
        'SESSION_COMPLETED',
      ],
      default: 'WAITING',
    },
    colorMapping: {
      type: [
        {
          color: { type: String, enum: ['RED', 'BLUE', 'YELLOW', 'GREEN'], required: true },
          optionId: { type: String, required: true },
          text: { type: String, required: true },
        },
      ],
      default: [],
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
      showQuestionsOnStudentDevice: { type: Boolean, default: false },
    },
    displayToken: {
      type: String,
      required: true,
    },
    participants: {
      type: [ParticipantSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

LiveSessionSchema.index({ teacherId: 1, state: 1 });
LiveSessionSchema.index({ roomCode: 1, state: 1 });
LiveSessionSchema.index({ teacherId: 1, endedAt: -1 });
LiveSessionSchema.index({ 'participants.studentId': 1, state: 1, endedAt: -1 });
LiveSessionSchema.index({ quizId: 1, state: 1 });

export const LiveSession = mongoose.model<ILiveSession>('LiveSession', LiveSessionSchema);
