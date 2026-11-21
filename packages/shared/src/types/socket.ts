import { AnswerColor } from '../constants/colors.js';
import { SessionState } from './session.js';

export interface LeaderboardItem {
  rank: number;
  studentId: string;
  displayName: string;
  questionPoints: number;
  totalPoints: number;
  coins: number;
  streak: number;
  isCurrentUser?: boolean;
}

// Client -> Server Events
export interface ClientToServerEvents {
  'session:join': (
    payload: {
      sessionId?: string;
      roomCode?: string;
      role: 'teacher' | 'student' | 'projector';
      token?: string;
      displayName?: string;
    },
    callback?: (response: { success: boolean; error?: string; state?: any }) => void
  ) => void;

  'session:leave': (payload: { sessionId: string }) => void;
  'session:request-state': (payload: { sessionId: string }) => void;

  // Teacher Control Events
  'teacher:quiz-start': (payload: { sessionId: string }) => void;
  'teacher:question-start': (payload: { sessionId: string; questionIndex: number }) => void;
  'teacher:question-close': (payload: { sessionId: string; questionIndex: number }) => void;
  'teacher:next-question': (payload: { sessionId: string }) => void;
  'teacher:show-leaderboard': (payload: { sessionId: string }) => void;
  'teacher:quiz-end': (payload: { sessionId: string }) => void;

  // Student Actions
  'student:answer-submit': (
    payload: {
      sessionId: string;
      questionIndex: number;
      color: AnswerColor;
    },
    callback?: (response: { success: boolean; error?: string }) => void
  ) => void;
}

// Server -> Client Events
export interface ServerToClientEvents {
  // Session lifecycle
  'session:state': (state: {
    sessionId: string;
    roomCode: string;
    state: SessionState;
    currentQuestionIndex: number;
    totalQuestions: number;
    participantsCount: number;
    currentQuestionStartedAt?: string;
    currentQuestionEndsAt?: string;
  }) => void;

  'session:participant-joined': (data: { studentId: string; displayName: string; totalParticipants: number }) => void;
  'session:participant-left': (data: { studentId: string; totalParticipants: number }) => void;
  'session:participant-count': (data: { totalParticipants: number; activeParticipants: number }) => void;
  'session:error': (data: { code: string; message: string }) => void;

  // Projector specific (shows full question + option text, NO answer)
  'question:projector': (data: {
    questionIndex: number;
    totalQuestions: number;
    questionText: string;
    imageUrl?: string;
    durationSeconds: number;
    endsAt: string;
    options: Array<{
      color: AnswerColor;
      text: string;
    }>;
  }) => void;

  // Student specific (NO question text, NO option text, NO answer)
  'question:student': (data: {
    questionIndex: number;
    totalQuestions: number;
    durationSeconds: number;
    endsAt: string;
    availableColors: AnswerColor[];
  }) => void;

  // Answer confirmation to student
  'answer:accepted': (data: {
    questionIndex: number;
    color: AnswerColor;
    submittedAt: string;
  }) => void;

  // Answering closed
  'question:locked': (data: { questionIndex: number }) => void;

  // Answer reveal
  'question:reveal': (data: {
    questionIndex: number;
    correctColor: AnswerColor;
    correctOptionText: string;
    explanation?: string;
    distribution: Record<AnswerColor, number> & { unanswered: number };
  }) => void;

  // Live answer count (for projector/teacher progress bar)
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

  // Leaderboard broadcast
  'leaderboard:update': (data: {
    questionIndex: number;
    topParticipants: LeaderboardItem[];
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
}
