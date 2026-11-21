export interface CoinLedgerEntry {
  id: string;
  studentId: string;
  sessionId: string;
  questionId: string;
  amount: number;
  reason: 'QUIZ_QUESTION_CORRECT';
  balanceAfter: number;
  createdAt: string;
}

export interface StudentScoreSummary {
  studentId: string;
  displayName: string;
  totalPoints: number;
  totalCoins: number;
  correctAnswersCount: number;
  totalQuestionsAttempted: number;
  averageResponseTimeMs: number;
  rank: number;
}
