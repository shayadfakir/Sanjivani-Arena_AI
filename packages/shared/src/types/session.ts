import { AnswerColor } from '../constants/colors.js';

export type SessionState =
  | 'LOBBY'
  | 'QUESTION_ACTIVE'
  | 'QUESTION_LOCKED'
  | 'QUESTION_REVEAL'
  | 'LEADERBOARD'
  | 'COMPLETED'
  | 'CANCELLED';

export interface ColorOptionMapping {
  color: AnswerColor;
  optionId: string;
  text: string;
}

export interface SessionParticipant {
  studentId: string;
  displayName: string;
  avatarUrl?: string;
  joinedAt: string;
  isOnline: boolean;
  socketId?: string;
  totalScore: number;
  totalCoins: number;
  streak: number;
}

export interface StudentSubmission {
  id: string;
  sessionId: string;
  questionIndex: number;
  questionId: string;
  studentId: string;
  submittedColor: AnswerColor;
  submittedOptionId: string;
  isCorrect: boolean;
  basePoints: number;
  speedBonus: number;
  totalPoints: number;
  coinsEarned: number;
  responseTimeMs: number;
  submittedAt: string;
}

export interface LiveSessionSettings {
  allowSpeedBonus: boolean;
  leaderboardDurationSeconds: number;
  maxParticipants: number;
  autoAdvanceQuestions: boolean;
  allowLateJoin: boolean;
}

export interface LiveSession {
  id: string;
  roomCode: string;
  quizId: string;
  quizTitle: string;
  teacherId: string;
  state: SessionState;
  currentQuestionIndex: number;
  totalQuestions: number;
  startedAt?: string;
  endedAt?: string;
  currentQuestionStartedAt?: string;
  currentQuestionEndsAt?: string;
  settings: LiveSessionSettings;
  participantsCount: number;
  activeParticipantsCount: number;
  displayToken: string;
}
