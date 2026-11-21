import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateQuestionScore, SCORING_RULES } from '../dist/index.js';

test('Scoring Calculation Tests', async (t) => {
  await t.test('Incorrect answer yields 0 points and 0 coins', () => {
    const res = calculateQuestionScore({
      isCorrect: false,
      durationSeconds: 30,
      responseTimeMs: 2000,
      allowSpeedBonus: true,
    });
    assert.equal(res.isCorrect, false);
    assert.equal(res.totalPoints, 0);
    assert.equal(res.coinsEarned, 0);
  });

  await t.test('Instant correct answer (0ms) gets maximum speed bonus', () => {
    const res = calculateQuestionScore({
      isCorrect: true,
      durationSeconds: 30,
      responseTimeMs: 0,
      allowSpeedBonus: true,
    });
    assert.equal(res.isCorrect, true);
    assert.equal(res.basePoints, 70);
    assert.equal(res.speedBonus, 30);
    assert.equal(res.totalPoints, 100);
    assert.equal(res.coinsEarned, 100);
  });

  await t.test('Correct answer at halfway point gets ~50% of speed bonus', () => {
    const res = calculateQuestionScore({
      isCorrect: true,
      durationSeconds: 30,
      responseTimeMs: 15000,
      allowSpeedBonus: true,
    });
    assert.equal(res.isCorrect, true);
    assert.equal(res.basePoints, 70);
    assert.equal(res.speedBonus, 15);
    assert.equal(res.totalPoints, 85);
    assert.equal(res.coinsEarned, 85);
  });

  await t.test('Correct answer at deadline (30s) gets 0 speed bonus, exactly base points', () => {
    const res = calculateQuestionScore({
      isCorrect: true,
      durationSeconds: 30,
      responseTimeMs: 30000,
      allowSpeedBonus: true,
    });
    assert.equal(res.isCorrect, true);
    assert.equal(res.basePoints, 70);
    assert.equal(res.speedBonus, 0);
    assert.equal(res.totalPoints, 70);
    assert.equal(res.coinsEarned, 70);
  });

  await t.test('Correct answer with speed bonus disabled gives base points only', () => {
    const res = calculateQuestionScore({
      isCorrect: true,
      durationSeconds: 30,
      responseTimeMs: 1000,
      allowSpeedBonus: false,
    });
    assert.equal(res.isCorrect, true);
    assert.equal(res.basePoints, 70);
    assert.equal(res.speedBonus, 0);
    assert.equal(res.totalPoints, 70);
    assert.equal(res.coinsEarned, 70);
  });
});
