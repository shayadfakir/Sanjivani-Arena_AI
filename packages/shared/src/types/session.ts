import { AnswerColor } from '../constants/colors.js';

export type SessionState =
  | 'CREATED'
  | 'WAITING'
  | 'IN_PROGRESS'
  | 'PAUSED'
  | 'COMPLETED'
  | 'CANCELLED';

export type QuestionState =
  | 'READY'
  | 'WAITING'
  | 'QUESTION_ACTIVE'
  | 'ANSWER_SUBMITTED'
  | 'QUESTION_LOCKED'
  | 'ANSWER_REVEALED'
  | 'LEADERBOARD'
  | 'NEXT_QUESTION'
  | 'SESSION_COMPLETED';

export interface ProjectorQuestionDTO {
  questionNumber: number;
  totalQuestions: number;
  questionText: string;
  imageUrl?: string;
  durationSeconds: number;
  endsAt: string;
  options: Array<{
    color: AnswerColor;
    text: string;
  }>;
  participantCount: number;
  submissionCount: number;
}

export interface StudentQuestionOptionDTO {
  color: AnswerColor;
  text: string;
}

export interface StudentQuestionDTO {
  questionNumber: number;
  totalQuestions: number;
  availableColors: AnswerColor[];
  durationSeconds: number;
  endsAt: string;
  hasSubmitted: boolean;
  questionText?: string;
  imageUrl?: string;
  options?: StudentQuestionOptionDTO[];
}

export interface ColorOptionMapping {
  color: AnswerColor;
  optionId: string;
  text: string;
}

export interface SessionParticipant {
  studentId: string;
  displayName: string;
  prn?: string;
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
  showQuestionsOnStudentDevice?: boolean;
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
