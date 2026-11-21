export interface QuestionAnalytics {
  questionIndex: number;
  questionText: string;
  correctAnswerText: string;
  totalAnswers: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  accuracyPercentage: number;
  averageResponseTimeMs: number;
}

export interface SessionFinalReport {
  sessionId: string;
  quizId: string;
  quizTitle: string;
  teacherId: string;
  startedAt: string;
  endedAt: string;
  totalQuestions: number;
  totalParticipants: number;
  classAveragePoints: number;
  classAccuracyPercentage: number;
  topRankings: Array<{
    rank: number;
    studentId: string;
    displayName: string;
    totalPoints: number;
    totalCoins: number;
    accuracyPercentage: number;
  }>;
  questions: QuestionAnalytics[];
}
