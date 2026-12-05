import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/server.js';
import { env } from '../src/config/env.js';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { User } from '../src/models/User.js';
import { Quiz } from '../src/models/Quiz.js';
import { LiveSession } from '../src/models/LiveSession.js';
import { verifyAccessToken } from '../src/utils/tokens.js';

test('Fast Join (PIN + Name + Roll No / PRN) Integration Suite', async (t) => {
  try {
    const testDbUri = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/classquiz_test_fastjoin';
    await connectDatabase(testDbUri);

  const { httpServer } = createApp(env);

  await new Promise<void>((resolve) => {
    httpServer.listen(0, '127.0.0.1', () => resolve());
  });

  const address = httpServer.address();
  if (!address || typeof address === 'string') {
    throw new Error('Server address not available');
  }

  const baseUrl = `http://127.0.0.1:${address.port}`;

  // Clean test collection
  await LiveSession.deleteMany({ roomCode: '7X9K2B' });

  // Seed a test teacher, quiz, and live session
  const teacher = await User.create({
    email: `fastjoin_teacher_${Date.now()}@classquiz.test`,
    passwordHash: 'dummy_hash_for_test',
    name: 'Professor Rao',
    role: 'teacher',
  });

  const quiz = await Quiz.create({
    title: 'Computer Networks Quiz',
    creatorId: teacher._id,
    subject: 'Computer Science',
    status: 'published',
    questions: [
      {
        order: 0,
        text: 'What is the standard port for HTTPS?',
        options: [
          { id: 'opt_1', text: '80' },
          { id: 'opt_2', text: '443' },
          { id: 'opt_3', text: '22' },
          { id: 'opt_4', text: '8080' },
        ],
        correctOptionId: 'opt_2',
        durationSeconds: 30,
        points: 1000,
      },
    ],
  });

  const testRoomCode = '7X9K2B';
  const liveSession = await LiveSession.create({
    roomCode: testRoomCode,
    quizId: quiz._id,
    quizTitle: quiz.title,
    teacherId: teacher._id,
    state: 'WAITING',
    currentQuestionIndex: -1,
    totalQuestions: 1,
    settings: {
      allowSpeedBonus: true,
      leaderboardDurationSeconds: 6,
      maxParticipants: 50,
      autoAdvanceQuestions: false,
      allowLateJoin: true,
    },
    displayToken: 'dummy_display_token',
    participants: [],
  });

  await t.test('1. Public room inspection: GET /api/sessions/code/:roomCode works without authentication', async () => {
    const res = await fetch(`${baseUrl}/api/sessions/code/${testRoomCode}`);
    assert.equal(res.status, 200);

    const body = await res.json();
    assert.equal(body.session.roomCode, testRoomCode);
    assert.equal(body.session.quizTitle, 'Computer Networks Quiz');
    assert.equal(body.session.state, 'WAITING');
    assert.equal(body.session.participantsCount, 0);
  });

  await t.test('2. Fast Join validation: rejects malformed room PIN and missing name', async () => {
    // Malformed PIN
    const res1 = await fetch(`${baseUrl}/api/sessions/fast-join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomCode: 'SHORT', displayName: 'Aarav' }),
    });
    assert.equal(res1.status, 400);

    // Missing name
    const res2 = await fetch(`${baseUrl}/api/sessions/fast-join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomCode: testRoomCode, displayName: '' }),
    });
    assert.equal(res2.status, 400);
  });

  await t.test('3. Fast Join success: joins with PIN + Name + Roll No / PRN and receives valid JWT token', async () => {
    const res = await fetch(`${baseUrl}/api/sessions/fast-join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomCode: testRoomCode,
        displayName: 'Aarav Sharma',
        prn: '2026CS042',
      }),
    });
    assert.equal(res.status, 200);

    const body = await res.json();
    assert.ok(body.token);
    assert.equal(body.roomCode, testRoomCode);
    assert.equal(body.displayName, 'Aarav Sharma');
    assert.equal(body.prn, '2026CS042');
    assert.equal(body.quizTitle, 'Computer Networks Quiz');
    assert.equal(body.isRejoin, false);

    // Verify token cryptographically
    const decoded = verifyAccessToken(body.token);
    assert.equal(decoded.name, 'Aarav Sharma');
    assert.equal(decoded.prn, '2026CS042');
    assert.equal(decoded.role, 'student');
    assert.equal(decoded.isGuest, true);

    // Verify in MongoDB
    const updatedSession = await LiveSession.findById(liveSession._id);
    assert.equal(updatedSession?.participants.length, 1);
    assert.equal(updatedSession?.participants[0].displayName, 'Aarav Sharma');
    assert.equal(updatedSession?.participants[0].prn, '2026CS042');
  });

  await t.test('4. PRN Collision check: blocks another student from using the same Roll No / PRN', async () => {
    const res = await fetch(`${baseUrl}/api/sessions/fast-join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomCode: testRoomCode,
        displayName: 'Priya Singh',
        prn: '2026CS042', // Same PRN as Aarav
      }),
    });
    assert.equal(res.status, 409);

    const body = await res.json();
    assert.ok(body.message.includes('has already joined as "Aarav Sharma"'));
  });

  await t.test('5. Reconnection support: same student rejoining with same PRN and Name reconnects cleanly', async () => {
    const res = await fetch(`${baseUrl}/api/sessions/fast-join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomCode: testRoomCode,
        displayName: 'Aarav Sharma',
        prn: '2026CS042',
      }),
    });
    assert.equal(res.status, 200);

    const body = await res.json();
    assert.ok(body.token);
    assert.equal(body.isRejoin, true);
    assert.equal(body.displayName, 'Aarav Sharma');
    assert.equal(body.prn, '2026CS042');
  });

  await t.test('6. Fast Join second student with distinct PRN: joins successfully', async () => {
    const res = await fetch(`${baseUrl}/api/sessions/fast-join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomCode: testRoomCode,
        displayName: 'Priya Singh',
        prn: '2026CS099',
      }),
    });
    assert.equal(res.status, 200);

    const updatedSession = await LiveSession.findById(liveSession._id);
    assert.equal(updatedSession?.participants.length, 2);
  });

    // Cleanup
    await LiveSession.deleteMany({ roomCode: testRoomCode });
    await Quiz.deleteMany({ _id: quiz._id });
    await User.deleteMany({ _id: teacher._id });
    await disconnectDatabase();

    await new Promise<void>((resolve) => {
      httpServer.close(() => resolve());
    });
  } catch (err: any) {
    console.error('FAST_JOIN TEST ERROR:', err);
    throw err;
  }
});
