import { AnswerColor } from '../constants/colors.js';
import {
  SessionState,
  SessionParticipant,
  ProjectorQuestionDTO,
  StudentQuestionDTO,
} from './session.js';

export interface LeaderboardItem {
  rank: number;
  previousRank?: number;
  rankDelta?: number; // >0 climbed up, <0 dropped down, 0 unchanged
  studentId: string;
  displayName: string;
  prn?: string;
  questionPoints: number;
  totalPoints: number;
  coins: number;
  streak: number;
  correctAnswersCount: number;
  accuracyPercentage: number;
  averageResponseTimeMs: number;
  isCurrentUser?: boolean;
}

// Client -> Server Events
export interface ClientToServerEvents {
  // Phase 4 Session Lifecycle Events
  'session:join': (
    payload: {
      roomCode: string;
      displayName?: string;
      prn?: string;
    },
    callback?: (response: { success: boolean; error?: string; session?: any }) => void
  ) => void;

  'session:leave': (payload: { sessionId: string }) => void;
  'session:request-state': (payload: { sessionId: string }) => void;

  'session:teacher-start': (
    payload: { sessionId: string },
    callback?: (response: { success: boolean; error?: string }) => void
  ) => void;

  'session:pause': (
    payload: { sessionId: string },
    callback?: (response: { success: boolean; error?: string }) => void
  ) => void;

  'session:resume': (
    payload: { sessionId: string },
    callback?: (response: { success: boolean; error?: string }) => void
  ) => void;

  'session:end': (
    payload: { sessionId: string },
    callback?: (response: { success: boolean; error?: string }) => void
  ) => void;

  // Teacher Question Control Events
  'teacher:question-start': (payload: { sessionId: string; questionIndex: number }) => void;
  'teacher:question-close': (payload: { sessionId: string; questionIndex: number }) => void;
  'teacher:next-question': (payload: { sessionId: string }) => void;
  'teacher:previous-question': (payload: { sessionId: string }) => void;
  'teacher:show-leaderboard': (payload: { sessionId: string }) => void;
  'teacher:toggle-student-questions': (payload: {
    sessionId: string;
    showQuestionsOnStudentDevice: boolean;
  }) => void;

  // Student Actions
  'student:answer-submit': (
    payload: {
      sessionId: string;
      questionIndex: number;
      color: AnswerColor;
    },
    callback?: (response: { success: boolean; error?: string }) => void
  ) => void;

  'answer:submit': (
    payload: {
      sessionId: string;
      questionIndex: number;
      color: AnswerColor;
    },
    callback?: (response: { success: boolean; error?: string }) => void
  ) => void;

  'question:next': (payload: { sessionId: string }) => void;
}

// Server -> Client Events
export interface ServerToClientEvents {
  // Phase 4 Session lifecycle
  'session:joined': (data: {
    sessionId: string;
    roomCode: string;
    state: SessionState;
    studentName: string;
    quizTitle: string;
    totalQuestions: number;
  }) => void;

  'session:participant-count': (data: { totalParticipants: number; activeParticipants: number }) => void;
  'session:participant-status': (data: { studentId: string; displayName: string; prn?: string; isOnline: boolean }) => void;
  'session:participants-list': (data: {
    participants: Array<{ studentId: string; displayName: string; prn?: string; isOnline: boolean }>;
  }) => void;

  'session:started': (data: { sessionId: string; state: SessionState }) => void;
  'session:paused': (data: { sessionId: string; state: SessionState }) => void;
  'session:resumed': (data: { sessionId: string; state: SessionState }) => void;
  'session:ended': (data: { sessionId: string; state: SessionState }) => void;
  'session:settings-updated': (data: {
    sessionId: string;
    showQuestionsOnStudentDevice: boolean;
  }) => void;

  'session:state': (state: {
    sessionId: string;
    roomCode: string;
    state: SessionState;
    currentQuestionIndex: number;
    totalQuestions: number;
    participantsCount: number;
    activeParticipantsCount: number;
    quizTitle: string;
    currentQuestionStartedAt?: string;
    currentQuestionEndsAt?: string;
  }) => void;

  'session:error': (data: { code: string; message: string }) => void;

  // Projector specific
  'question:projector': (data: ProjectorQuestionDTO) => void;

  // Student specific
  'question:student': (data: StudentQuestionDTO) => void;

  // Phase 6 Engine Events
  'question:started': (data: {
    questionIndex: number;
    totalQuestions: number;
    durationSeconds: number;
    endsAt: string;
  }) => void;

  'question:timer-sync': (data: {
    questionIndex: number;
    remainingSeconds: number;
    serverTime: string;
    endsAt: string;
    isPaused: boolean;
  }) => void;

  'question:paused': (data: {
    questionIndex: number;
    remainingSeconds: number;
    pausedAt: string;
  }) => void;

  'question:resumed': (data: {
    questionIndex: number;
    remainingSeconds: number;
    newEndsAt: string;
  }) => void;

  // Answer confirmation to student
  'answer:accepted': (data: {
    questionIndex: number;
    color: AnswerColor;
    submittedAt: string;
  }) => void;

  'answer:rejected': (data: {
    questionIndex: number;
    reason: string;
  }) => void;

  // Answering closed
  'question:locked': (data: { questionIndex: number; totalSubmissions?: number }) => void;

  // Answer reveal
  'question:reveal': (data: {
    questionIndex: number;
    correctColor: AnswerColor;
    correctOptionText: string;
    explanation?: string;
    distribution: Record<AnswerColor, number> & { unanswered: number };
  }) => void;

  'question:revealed': (data: {
    questionIndex: number;
    correctColor: AnswerColor;
    correctOptionText: string;
    explanation?: string;
    distribution: Record<AnswerColor, number> & { unanswered: number };
  }) => void;

  // Live answer count
  'question:progress': (data: { answeredCount: number; totalParticipants: number }) => void;

  // Student private score result
  'student:personal-score': (data: {
    isCorrect: boolean;
    questionPoints: number;
    totalPoints: number;
    coins: number;
    rank: number;
    streak: number;
  }) => void;

  'student:result': (data: {
    isCorrect: boolean;
    basePoints: number;
    speedBonus: number;
    totalPoints: number;
    currentRank: number;
    rankDelta: number;
    streak: number;
    totalCoins: number;
  }) => void;

  'score:updated': (data: {
    studentId: string;
    questionIndex: number;
    pointsEarned: number;
    totalScore: number;
  }) => void;

  'coin:credited': (data: {
    studentId: string;
    amount: number;
    totalCoins: number;
    reason: string;
  }) => void;

  // Leaderboard broadcast
  'leaderboard:update': (data: {
    questionIndex: number;
    topParticipants: LeaderboardItem[];
  }) => void;

  'leaderboard:updated': (data: {
    questionIndex: number;
    topParticipants: LeaderboardItem[];
    totalSubmissions?: number;
    correctCount?: number;
    averageResponseTimeMs?: number;
  }) => void;

  // Quiz end
  'quiz:completed': (data: {
    sessionId: string;
    podium: Array<{
      rank: 1 | 2 | 3;
      studentId: string;
      displayName: string;
      totalPoints: number;
      coins: number;
    }>;
    totalParticipants: number;
    classAverageScore: number;
  }) => void;

  'leaderboard:final': (data: {
    sessionId: string;
    podium: Array<{
      rank: 1 | 2 | 3;
      studentId: string;
      displayName: string;
      totalPoints: number;
      coins: number;
    }>;
    rankings: LeaderboardItem[];
    totalParticipants: number;
    classAverageScore: number;
  }) => void;

  'session:completed': (data: {
    sessionId: string;
    podium: Array<{
      rank: 1 | 2 | 3;
      studentId: string;
      displayName: string;
      totalPoints: number;
      coins: number;
    }>;
    totalParticipants: number;
    classAverageScore: number;
  }) => void;
}
