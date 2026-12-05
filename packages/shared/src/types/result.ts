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

export interface TeacherOverviewMetrics {
  totalQuizzesCreated: number;
  totalQuizzesCompleted: number;
  totalStudentsParticipated: number;
  totalQuestionsAnswered: number;
  averageQuizAccuracy: number;
  averageStudentScore: number;
}

export interface TeacherAnalyticsCharts {
  quizParticipationOverTime: Array<{
    date: string;
    participants: number;
    quizzesCount: number;
  }>;
  averageScoreByQuiz: Array<{
    quizId: string;
    quizTitle: string;
    averageScore: number;
    participants: number;
  }>;
  questionWiseAccuracy: Array<{
    questionNumber: number;
    accuracyPercentage: number;
    averageTimeMs: number;
  }>;
  correctVsIncorrect: {
    correct: number;
    incorrect: number;
    unanswered: number;
  };
  studentPerformanceDistribution: Array<{
    bracket: string;
    count: number;
    percentage: number;
  }>;
  quizCompletionTrends: Array<{
    date: string;
    completedQuizzes: number;
  }>;
}

export interface CompletedSessionSummary {
  sessionId: string;
  roomCode: string;
  quizId: string;
  quizTitle: string;
  subject: string;
  startedAt?: string;
  endedAt: string;
  totalParticipants: number;
  totalQuestions: number;
  averageScore: number;
  averageAccuracy: number;
}

export interface TeacherAnalyticsResponse {
  overview: TeacherOverviewMetrics;
  charts: TeacherAnalyticsCharts;
  recentCompletedSessions: CompletedSessionSummary[];
}

export interface QuizDetailedReport {
  session: CompletedSessionSummary & {
    highestScore: number;
    lowestScore: number;
    averageResponseTimeMs: number;
  };
  questions: Array<{
    questionIndex: number;
    questionNumber: number;
    questionText: string;
    correctAnswerText: string;
    submissionsCount: number;
    correctCount: number;
    incorrectCount: number;
    noAnswerCount: number;
    accuracyPercentage: number;
    averageResponseTimeMs: number;
    isEasiest?: boolean;
    isHardest?: boolean;
  }>;
  easiestQuestionIndex?: number;
  hardestQuestionIndex?: number;
  rankings: Array<{
    rank: number;
    studentId: string;
    displayName: string;
    prn?: string;
    totalPoints: number;
    totalCoins: number;
    correctCount: number;
    accuracyPercentage: number;
    averageResponseTimeMs: number;
  }>;
}

export interface StudentPerformanceReport {
  studentId: string;
  displayName: string;
  email?: string;
  totalQuizzes: number;
  totalPoints: number;
  totalCoins: number;
  averageScore: number;
  accuracyPercentage: number;
  correctAnswers: number;
  incorrectAnswers: number;
  skippedQuestions: number;
  averageResponseTimeMs: number;
  quizHistory: Array<{
    sessionId: string;
    quizTitle: string;
    date: string;
    score: number;
    coins: number;
    accuracyPercentage: number;
    rank: number;
    totalParticipants: number;
  }>;
}

export interface StudentDashboardStats {
  totalQuizzes: number;
  totalPoints: number;
  totalCoins: number;
  averageAccuracy: number;
  bestScore: number;
  bestRank: number;
  recentQuizzes: Array<{
    sessionId: string;
    roomCode: string;
    quizTitle: string;
    endedAt: string;
    rank: number;
    totalParticipants: number;
    points: number;
    coins: number;
    accuracyPercentage: number;
  }>;
  performanceTrends: Array<{
    date: string;
    accuracyPercentage: number;
    score: number;
  }>;
}

export interface StudentQuizSessionDetail {
  sessionId: string;
  roomCode: string;
  quizTitle: string;
  subject?: string;
  endedAt: string;
  rank: number;
  totalParticipants: number;
  totalPoints: number;
  totalCoins: number;
  accuracyPercentage: number;
  questions: Array<{
    questionIndex: number;
    questionNumber: number;
    questionText: string;
    submittedColor?: string;
    submittedText?: string;
    correctColor: string;
    correctText: string;
    isCorrect: boolean;
    pointsEarned: number;
    speedBonus: number;
    responseTimeMs: number;
  }>;
}
