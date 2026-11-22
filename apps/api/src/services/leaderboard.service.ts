import type { LeaderboardItem } from '@classquiz/shared';
import type { ILiveSession, IParticipant } from '../models/LiveSession.js';
import type { ISubmission } from '../models/Submission.js';

export interface LeaderboardStats {
  totalParticipants: number;
  submittedCount: number;
  correctCount: number;
  incorrectCount: number;
  noAnswerCount: number;
  accuracyPercentage: number;
  averageResponseTimeMs: number;
}

export interface ComputedLeaderboard {
  rankings: LeaderboardItem[];
  topParticipants: LeaderboardItem[];
  stats: LeaderboardStats;
}

/**
 * Computes live leaderboard with deterministic, documented tie-breaking rules:
 * 1. Total Points (descending)
 * 2. Total Correct Answers (descending)
 * 3. Total Response Time (ascending - faster players win ties)
 * 4. Display Name (alphabetical ascending)
 */
export function calculateLeaderboard(
  session: ILiveSession,
  submissionsForCurrentQuestion: ISubmission[] = [],
  currentQuestionIndex = 0
): ComputedLeaderboard {
  const participants = session.participants || [];
  const totalQuestionsSoFar = currentQuestionIndex + 1;

  // Clone participants for sorting
  const sorted = [...participants].sort((a, b) => {
    // 1. Primary: Total Points
    if (b.totalScore !== a.totalScore) {
      return b.totalScore - a.totalScore;
    }
    // 2. Tie-breaker 1: Total Correct Answers
    const aCorrect = a.correctAnswersCount || 0;
    const bCorrect = b.correctAnswersCount || 0;
    if (bCorrect !== aCorrect) {
      return bCorrect - aCorrect;
    }
    // 3. Tie-breaker 2: Total Response Time (lower is better)
    const aTime = a.totalResponseTimeMs || 0;
    const bTime = b.totalResponseTimeMs || 0;
    if (aTime !== bTime) {
      return aTime - bTime;
    }
    // 4. Tie-breaker 3: Alphabetical
    return a.displayName.localeCompare(b.displayName);
  });

  const rankings: LeaderboardItem[] = sorted.map((p, idx) => {
    const newRank = idx + 1;
    const prevRank = p.currentRank && p.currentRank > 0 ? p.currentRank : (p.previousRank || newRank);
    const rankDelta = prevRank ? prevRank - newRank : 0; // Positive = moved up, Negative = dropped

    const currentSub = submissionsForCurrentQuestion.find(
      (s) => s.studentId.toString() === p.studentId.toString()
    );
    const qPoints = currentSub?.totalPoints || 0;

    const correctCount = p.correctAnswersCount || 0;
    const accuracy = totalQuestionsSoFar > 0
      ? Math.round((correctCount / totalQuestionsSoFar) * 100)
      : 0;

    const avgResponse = totalQuestionsSoFar > 0
      ? Math.round((p.totalResponseTimeMs || 0) / totalQuestionsSoFar)
      : 0;

    return {
      rank: newRank,
      previousRank: prevRank,
      rankDelta,
      studentId: p.studentId.toString(),
      displayName: p.displayName,
      questionPoints: qPoints,
      totalPoints: p.totalScore,
      coins: p.totalCoins,
      streak: p.streak,
      correctAnswersCount: correctCount,
      accuracyPercentage: accuracy,
      averageResponseTimeMs: avgResponse,
    };
  });

  // Update session participant ranks in-place for persistence
  for (const item of rankings) {
    const p = participants.find((part) => part.studentId.toString() === item.studentId);
    if (p) {
      p.previousRank = p.currentRank || item.rank;
      p.currentRank = item.rank;
    }
  }

  // Calculate live question classroom statistics
  const submittedCount = submissionsForCurrentQuestion.length;
  const correctCount = submissionsForCurrentQuestion.filter((s) => s.isCorrect).length;
  const incorrectCount = submittedCount - correctCount;
  const noAnswerCount = Math.max(0, participants.filter((p) => p.isOnline).length - submittedCount);
  const accuracyPercentage = submittedCount > 0 ? Math.round((correctCount / submittedCount) * 100) : 0;
  const averageResponseTimeMs = submittedCount > 0
    ? Math.round(
        submissionsForCurrentQuestion.reduce((acc, s) => acc + s.responseTimeMs, 0) / submittedCount
      )
    : 0;

  const stats: LeaderboardStats = {
    totalParticipants: participants.length,
    submittedCount,
    correctCount,
    incorrectCount,
    noAnswerCount,
    accuracyPercentage,
    averageResponseTimeMs,
  };

  return {
    rankings,
    topParticipants: rankings.slice(0, 10),
    stats,
  };
}
