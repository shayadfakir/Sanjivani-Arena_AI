import test from 'node:test';
import assert from 'node:assert/strict';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApp } from '../src/server.js';
import { env } from '../src/config/env.js';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { Quiz } from '../src/models/Quiz.js';
import { LiveSession } from '../src/models/LiveSession.js';

test('Security & Data Privacy Audit Suite', async (t) => {
  let mongod: MongoMemoryServer;
  let httpServer: any;
  let baseUrl: string;

  mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();
  await connectDatabase(uri);

  const { httpServer: server } = createApp(env);
  httpServer = server;

  await new Promise<void>((resolve) => {
    httpServer.listen(0, '127.0.0.1', () => resolve());
  });

  const address = httpServer.address();
  const port = typeof address === 'string' ? 0 : address.port;
  baseUrl = `http://127.0.0.1:${port}`;

  // Register Teacher
  const tRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'security.teacher@school.edu',
      password: 'TeacherPassword123!',
      name: 'Teacher SecAudit',
      role: 'teacher',
    }),
  });
  const tData = await tRes.json();
  const teacherToken = tData.tokens.accessToken;
  const teacherId = tData.user.id;

  // Register Student
  const sRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'security.student@school.edu',
      password: 'StudentPassword123!',
      name: 'Student SecAudit',
      role: 'student',
    }),
  });
  const sData = await sRes.json();
  const studentToken = sData.tokens.accessToken;
  const studentId = sData.user.id;

  // Create a Quiz
  const quiz = await Quiz.create({
    title: 'Top Secret Quiz',
    creatorId: new mongoose.Types.ObjectId(teacherId),
    status: 'published',
    questions: [
      {
        id: 'q1',
        order: 0,
        text: 'What is the secret answer?',
        durationSeconds: 30,
        options: [
          { id: 'opt1', text: 'Secret Option A' },
          { id: 'opt2', text: 'Option B' },
          { id: 'opt3', text: 'Option C' },
          { id: 'opt4', text: 'Option D' },
        ],
        correctOptionId: 'opt1',
      },
    ],
    totalQuestions: 1,
    totalDurationSeconds: 30,
  });

  // Create Live Session
  const session = await LiveSession.create({
    roomCode: 'SEC001',
    quizId: quiz._id,
    quizTitle: quiz.title,
    teacherId: new mongoose.Types.ObjectId(teacherId),
    state: 'IN_PROGRESS',
    totalQuestions: 1,
    displayToken: 'super-secret-projector-display-token-12345',
    participants: [
      {
        studentId: new mongoose.Types.ObjectId(studentId),
        displayName: 'Student SecAudit',
        joinedAt: new Date(),
        isOnline: true,
        socketId: 'socket-secret-xyz-999',
        totalScore: 0,
        totalCoins: 0,
        streak: 0,
      },
    ],
  });

  await t.test('1. NoSQL Injection Neutralization: $gt operator in login body', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: { $gt: '' },
        password: 'TeacherPassword123!',
      }),
    });
    // mongoSanitize removes $gt, causing schema validation to fail safely with 400 Bad Request
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error, 'Validation Error');
  });

  await t.test('2. Account Enumeration Prevention: non-existent email vs wrong password', async () => {
    // Non-existent user
    const res1 = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'doesnotexist@school.edu',
        password: 'SomeRandomPassword123!',
      }),
    });
    assert.equal(res1.status, 401);
    const body1 = await res1.json();
    assert.equal(body1.message, 'Invalid email or password');

    // Existing user, wrong password
    const res2 = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'security.teacher@school.edu',
        password: 'IncorrectPassword123!',
      }),
    });
    assert.equal(res2.status, 401);
    const body2 = await res2.json();
    assert.equal(body2.message, 'Invalid email or password');
  });

  await t.test('3. Session Privacy & Display Token Protection: student cannot access displayToken', async () => {
    // Student requests session details
    const res = await fetch(`${baseUrl}/api/sessions/${session._id}`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(res.status, 200);
    const data = await res.json();

    // Verify displayToken is completely undefined in student response!
    assert.equal(data.session.displayToken, undefined, 'displayToken must never be leaked to students');

    // Verify student socket ID is sanitized
    assert.equal(data.session.participants[0].socketId, undefined, 'Internal socket IDs must not be leaked');
  });

  await t.test('4. Display Token Available to Host Teacher: teacher can inspect displayToken', async () => {
    const res = await fetch(`${baseUrl}/api/sessions/${session._id}`, {
      headers: { Authorization: `Bearer ${teacherToken}` },
    });
    assert.equal(res.status, 200);
    const data = await res.json();

    assert.equal(
      data.session.displayToken,
      'super-secret-projector-display-token-12345',
      'Host teacher must be able to view projector display token'
    );
  });

  await t.test('5. Data-Leakage Audit: Student cannot access teacher endpoints', async () => {
    // Quizzes endpoint
    const res1 = await fetch(`${baseUrl}/api/quizzes`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(res1.status, 403);

    // Teacher analytics endpoint
    const res2 = await fetch(`${baseUrl}/api/analytics/teacher/overview`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(res2.status, 403);
  });

  await t.test('6. Health Endpoint: returns database connectivity, uptime and memory stats', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const data = await res.json();

    assert.equal(data.status, 'healthy');
    assert.equal(data.database.connected, true);
    assert.equal(data.database.status, 'connected');
    assert.ok(data.uptimeSeconds >= 0);
    assert.ok(data.memory.rssMB > 0);
  });

  await t.test('7. Authentication Rate Limiting: blocks brute force attempts', async () => {
    // Make rapid requests to exceed rate limit (threshold is 20 requests per 15 min)
    let rateLimited = false;
    for (let i = 0; i < 22; i++) {
      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'security.teacher@school.edu',
          password: `BadAttempt${i}!`,
        }),
      });

      if (res.status === 429) {
        rateLimited = true;
        assert.ok(res.headers.get('retry-after') !== null);
        break;
      }
    }
    assert.equal(rateLimited, true, 'Rate limiter must return 429 after exceeding limit');
  });

  t.after(async () => {
    if (httpServer) {
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    }
    await disconnectDatabase();
    if (mongod) {
      await mongod.stop();
    }
  });
});
