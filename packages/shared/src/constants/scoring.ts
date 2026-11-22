export const SCORING_RULES = {
  BASE_POINTS: 70,
  MAX_SPEED_BONUS: 30,
  MAX_TOTAL_POINTS: 100,
  INCORRECT_POINTS: 0,
  COIN_TO_POINT_RATIO: 1, // 1 coin per point earned
  LEADERBOARD_DISPLAY_SECONDS_DEFAULT: 6,
  LEADERBOARD_DISPLAY_SECONDS_MIN: 4,
  LEADERBOARD_DISPLAY_SECONDS_MAX: 15,
} as const;

export interface ScoreCalculationResult {
  isCorrect: boolean;
  basePoints: number;
  speedBonus: number;
  totalPoints: number;
  coinsEarned: number;
  responseTimeMs: number;
}

/**
 * Pure function to calculate score strictly server-side
 */
export function calculateQuestionScore(params: {
  isCorrect: boolean;
  durationSeconds: number;
  responseTimeMs: number;
  allowSpeedBonus?: boolean;
}): ScoreCalculationResult {
  const { isCorrect, durationSeconds, responseTimeMs, allowSpeedBonus = true } = params;

  if (!isCorrect) {
    return {
      isCorrect: false,
      basePoints: 0,
      speedBonus: 0,
      totalPoints: 0,
      coinsEarned: 0,
      responseTimeMs,
    };
  }

  const basePoints = SCORING_RULES.BASE_POINTS;

  let speedBonus = 0;
  if (allowSpeedBonus && durationSeconds > 0) {
    const totalDurationMs = durationSeconds * 1000;
    const clampedResponseMs = Math.max(0, Math.min(responseTimeMs, totalDurationMs));
    // Linear decay from 1.0 (at 0ms) to 0.0 (at deadline)
    const timeFractionRemaining = (totalDurationMs - clampedResponseMs) / totalDurationMs;
    speedBonus = Math.floor(SCORING_RULES.MAX_SPEED_BONUS * timeFractionRemaining);
  }

  const totalPoints = basePoints + speedBonus;
  const coinsEarned = Math.round(totalPoints * SCORING_RULES.COIN_TO_POINT_RATIO);

  return {
    isCorrect: true,
    basePoints,
    speedBonus,
    totalPoints,
    coinsEarned,
    responseTimeMs,
  };
}
