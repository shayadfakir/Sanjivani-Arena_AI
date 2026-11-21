import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RegisterSchema,
  CreateQuizSchema,
  JoinSessionSchema,
  ServerEnvSchema,
} from '../dist/index.js';

test('Zod Schemas Validation Tests', async (t) => {
  await t.test('RegisterSchema rejects short password and invalid email', () => {
    const badInput = {
      email: 'not-an-email',
      password: '123',
      name: 'A',
      role: 'teacher',
    };
    const parsed = RegisterSchema.safeParse(badInput);
    assert.equal(parsed.success, false);
    if (!parsed.success) {
      assert.ok(parsed.error.issues.length >= 3);
    }
  });

  await t.test('RegisterSchema accepts valid teacher input', () => {
    const goodInput = {
      email: 'teacher@school.edu',
      password: 'StrongPassword123!',
      name: 'Dr. Smith',
      role: 'teacher',
    };
    const parsed = RegisterSchema.safeParse(goodInput);
    assert.equal(parsed.success, true);
  });

  await t.test('JoinSessionSchema requires 6 uppercase alphanumeric characters', () => {
    assert.equal(JoinSessionSchema.safeParse({ roomCode: 'ABC', displayName: 'Sam' }).success, false);
    assert.equal(JoinSessionSchema.safeParse({ roomCode: 'abcdef', displayName: 'Sam' }).success, false);
    assert.equal(JoinSessionSchema.safeParse({ roomCode: 'AB12CD', displayName: 'Sam' }).success, true);
  });

  await t.test('CreateQuizSchema enforces exactly 4 options and valid correctOptionId', () => {
    const invalidQuiz = {
      title: 'Math Quiz',
      questions: [
        {
          order: 0,
          text: 'What is 2 + 2?',
          durationSeconds: 30,
          options: [
            { id: 'opt1', text: '3' },
            { id: 'opt2', text: '4' },
          ], // Only 2 options!
          correctOptionId: 'opt2',
        },
      ],
    };
    assert.equal(CreateQuizSchema.safeParse(invalidQuiz).success, false);

    const validQuiz = {
      title: 'Math Quiz',
      questions: [
        {
          order: 0,
          text: 'What is 2 + 2?',
          durationSeconds: 30,
          options: [
            { id: 'opt1', text: '3' },
            { id: 'opt2', text: '4' },
            { id: 'opt3', text: '5' },
            { id: 'opt4', text: '6' },
          ],
          correctOptionId: 'opt2',
        },
      ],
    };
    assert.equal(CreateQuizSchema.safeParse(validQuiz).success, true);
  });

  await t.test('ServerEnvSchema validates required variables', () => {
    const missing = {};
    assert.equal(ServerEnvSchema.safeParse(missing).success, false);

    const validEnv = {
      MONGODB_URI: 'mongodb://localhost:27017/classquiz',
      JWT_SECRET: 'supersecretjwtkeyatleast16chars',
      REFRESH_TOKEN_SECRET: 'supersecretrefreshkeyatleast16chars',
      PROJECTOR_SECRET: 'supersecretprojectorkeyatleast16chars',
    };
    const parsed = ServerEnvSchema.safeParse(validEnv);
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.PORT, 5000);
      assert.equal(parsed.data.NODE_ENV, 'development');
    }
  });
});
