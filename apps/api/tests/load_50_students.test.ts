import test from 'node:test';
import assert from 'node:assert/strict';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApp } from '../src/server.js';
import { env } from '../src/config/env.js';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { Quiz } from '../src/models/Quiz.js';
import { LiveSession } from '../src/models/LiveSession.js';
import { Submission } from '../src/models/Submission.js';
import { CoinLedger } from '../src/models/CoinLedger.js';
import { User } from '../src/models/User.js';
import { generateAuthTokens } from '../src/utils/tokens.js';
import { creditCoins } from '../src/services/coin.service.js';
import { calculateLeaderboard } from '../src/services/leaderboard.service.js';
import { calculateQuestionScore } from '@classquiz/shared';

test('50 Simultaneous Students Concurrency & Load Suite', async (t) => {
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

  // 1. Create Teacher
  const teacherUser = await User.create({
    name: 'Prof. LoadTest',
    email: 'prof.load@school.edu',
    passwordHash: 'dummyhash',
    role: 'teacher',
  });
  const teacherTokens = await generateAuthTokens(teacherUser);
  const teacherToken = teacherTokens.accessToken;

  // 2. Create Quiz with 2 Questions
  const quiz = await Quiz.create({
    title: 'High-Concurrency Classroom Challenge',
    description: 'Testing 50 simultaneous participants in one classroom session',
    subject: 'Computer Science',
    creatorId: teacherUser._id,
    status: 'published',
    questions: [
      {
        id: 'q1',
        order: 0,
        text: 'What is the time complexity of a hash table lookup in the average case?',
        durationSeconds: 30,
        options: [
          { id: 'opt_a', text: 'O(1)' },
          { id: 'opt_b', text: 'O(n)' },
          { id: 'opt_c', text: 'O(log n)' },
          { id: 'opt_d', text: 'O(n^2)' },
        ],
        correctOptionId: 'opt_a', // RED
      },
      {
        id: 'q2',
        order: 1,
        text: 'Which data structure follows the LIFO principle?',
        durationSeconds: 30,
        options: [
          { id: 'opt_e', text: 'Queue' },
          { id: 'opt_f', text: 'Stack' },
          { id: 'opt_g', text: 'Array' },
          { id: 'opt_h', text: 'Tree' },
        ],
        correctOptionId: 'opt_f', // BLUE
      },
    ],
    totalQuestions: 2,
    totalDurationSeconds: 60,
  });

  // 3. Create 50 Student Users in MongoDB
  const studentCount = 50;
  const students: Array<{ id: string; name: string; token: string }> = [];

  for (let i = 1; i <= studentCount; i++) {
    const studentDoc = await User.create({
      name: `Student_${String(i).padStart(2, '0')}`,
      email: `student_${i}@classroom.edu`,
      passwordHash: 'dummyhash',
      role: 'student',
      coins: 0,
    });

    const tokens = await generateAuthTokens(studentDoc);

    students.push({
      id: studentDoc._id.toString(),
      name: studentDoc.name,
      token: tokens.accessToken,
    });
  }

  // 4. Create LiveSession with all 50 students as participants
  const now = new Date();
  const session = await LiveSession.create({
    roomCode: 'LOAD50',
    quizId: quiz._id,
    quizTitle: quiz.title,
    teacherId: teacherUser._id,
    state: 'IN_PROGRESS',
    currentQuestionIndex: 0,
    currentQuestionState: 'QUESTION_ACTIVE',
    currentQuestionStartedAt: now,
    currentQuestionEndsAt: new Date(now.getTime() + 30000),
    totalQuestions: 2,
    startedAt: now,
    displayToken: 'display-token-50',
    colorMapping: [
      { color: 'RED', optionId: 'opt_a', text: 'O(1)' },
      { color: 'BLUE', optionId: 'opt_b', text: 'O(n)' },
      { color: 'YELLOW', optionId: 'opt_c', text: 'O(log n)' },
      { color: 'GREEN', optionId: 'opt_d', text: 'O(n^2)' },
    ],
    participants: students.map((s) => ({
      studentId: new mongoose.Types.ObjectId(s.id),
      displayName: s.name,
      joinedAt: now,
      isOnline: true,
      totalScore: 0,
      totalCoins: 0,
      streak: 0,
    })),
  });

  await t.test('1. 50 Concurrent Submissions: 35 correct, 15 wrong; process in parallel', async () => {
    // 35 answer RED (correct: opt_a), 15 answer BLUE (incorrect: opt_b)
    const startTime = Date.now();

    const submissionPromises = students.map(async (student, idx) => {
      const isCorrect = idx < 35; // first 35 correct
      const submittedColor = isCorrect ? 'RED' : 'BLUE';
      const submittedOptionId = isCorrect ? 'opt_a' : 'opt_b';
      // Response times staggered from 1,000ms to 20,000ms
      const responseTimeMs = 1000 + (idx * 350);

      const scoreResult = calculateQuestionScore({
        isCorrect,
        durationSeconds: 30,
        responseTimeMs,
        allowSpeedBonus: true,
      });

      // Insert submission
      const sub = await Submission.create({
        sessionId: session._id,
        questionIndex: 0,
        questionId: 'q1',
        studentId: new mongoose.Types.ObjectId(student.id),
        submittedColor,
        submittedOptionId,
        isCorrect,
        basePoints: scoreResult.basePoints,
        speedBonus: scoreResult.speedBonus,
        totalPoints: scoreResult.totalPoints,
        coinsEarned: scoreResult.coinsEarned,
        responseTimeMs,
        submittedAt: new Date(),
      });

      // Credit coins for correct answers
      if (scoreResult.coinsEarned > 0) {
        await creditCoins({
          studentId: student.id,
          sessionId: session._id,
          quizId: quiz._id,
          questionId: 'q1',
          basePoints: scoreResult.basePoints,
          speedBonus: scoreResult.speedBonus,
          totalPoints: scoreResult.totalPoints,
          amount: scoreResult.coinsEarned,
        });
      }

      return sub;
    });

    const results = await Promise.all(submissionPromises);
    const durationMs = Date.now() - startTime;

    assert.equal(results.length, 50, 'All 50 submissions processed');
    // Ensure processing took reasonable time (under 5 seconds for 50 concurrent writes)
    assert.ok(durationMs < 5000, `Processing 50 concurrent submissions took ${durationMs}ms`);

    // Verify exactly 50 submissions exist in MongoDB
    const count = await Submission.countDocuments({ sessionId: session._id, questionIndex: 0 });
    assert.equal(count, 50);

    // Verify exactly 35 correct submissions
    const correctCount = await Submission.countDocuments({
      sessionId: session._id,
      questionIndex: 0,
      isCorrect: true,
    });
    assert.equal(correctCount, 35);

    // Verify exactly 35 CoinLedger entries created
    const ledgerCount = await CoinLedger.countDocuments({ sessionId: session._id, questionId: 'q1' });
    assert.equal(ledgerCount, 35);
  });

  await t.test('2. Idempotency & Unique Index: duplicate submissions are strictly rejected', async () => {
    // Attempt re-submitting for Student 0
    let duplicateRejected = false;
    try {
      await Submission.create({
        sessionId: session._id,
        questionIndex: 0,
        questionId: 'q1',
        studentId: new mongoose.Types.ObjectId(students[0].id),
        submittedColor: 'GREEN',
        submittedOptionId: 'opt_d',
        isCorrect: false,
        basePoints: 0,
        speedBonus: 0,
        totalPoints: 0,
        coinsEarned: 0,
        responseTimeMs: 25000,
        submittedAt: new Date(),
      });
    } catch (err: any) {
      if (err.code === 11000) {
        duplicateRejected = true;
      }
    }
    assert.equal(duplicateRejected, true, 'Compound index rejected duplicate student submission');

    // Attempt double crediting coins
    const doubleCredit = await creditCoins({
      studentId: students[0].id,
      sessionId: session._id,
      quizId: quiz._id,
      questionId: 'q1',
      basePoints: 70,
      speedBonus: 20,
      totalPoints: 90,
      amount: 90,
    });
    // Already credited, should be idempotent true duplicate
    assert.equal(doubleCredit.isDuplicate, true);
    assert.equal(doubleCredit.coinsCredited, 0);
  });

  await t.test('3. Leaderboard Calculation with 50 participants', async () => {
    const submissions = await Submission.find({ sessionId: session._id, questionIndex: 0 }).lean();

    // Update participant scores in session
    for (const sub of submissions) {
      const pIdx = session.participants.findIndex(
        (p) => p.studentId.toString() === sub.studentId.toString()
      );
      if (pIdx >= 0) {
        session.participants[pIdx].totalScore += sub.totalPoints;
        session.participants[pIdx].totalCoins += sub.coinsEarned;
        session.participants[pIdx].totalResponseTimeMs = sub.responseTimeMs;
        if (sub.isCorrect) {
          session.participants[pIdx].correctAnswersCount = 1;
        }
      }
    }

    const { rankings, topParticipants } = calculateLeaderboard(session, submissions as any, 0);

    assert.equal(rankings.length, 50);
    assert.equal(topParticipants.length, 10, 'Top 10 leaderboard for projector');

    // Rank 1 must be the fastest correct student (Student_01, 1000ms response time)
    assert.equal(rankings[0].displayName, 'Student_01');
    assert.equal(rankings[0].rank, 1);
    assert.ok(rankings[0].totalPoints > rankings[1].totalPoints || rankings[0].averageResponseTimeMs <= rankings[1].averageResponseTimeMs);
  });

  await t.test('4. Complete Session & Analytics Verification with 50 students', async () => {
    session.state = 'COMPLETED';
    session.endedAt = new Date();
    await session.save();

    const res = await fetch(`${baseUrl}/api/analytics/teacher/overview`, {
      headers: { Authorization: `Bearer ${teacherToken}` },
    });
    assert.equal(res.status, 200);
    const data = await res.json();

    assert.equal(data.overview.totalStudentsParticipated, 50);
    assert.equal(data.overview.totalQuestionsAnswered, 50);
    // 35 out of 50 = 70% accuracy
    assert.equal(data.overview.averageQuizAccuracy, 70);

    // CSV export of 50 students
    const csvRes = await fetch(
      `${baseUrl}/api/analytics/teacher/export/summary/${session._id}`,
      {
        headers: { Authorization: `Bearer ${teacherToken}` },
      }
    );
    assert.equal(csvRes.status, 200);
    const csv = await csvRes.text();
    const lines = csv.trim().split('\r\n');
    // Header + 50 students = 51 lines
    assert.equal(lines.length, 51, 'CSV contains exactly 50 student rows + header');
    assert.ok(csv.includes('Student_01'));
    assert.ok(csv.includes('Student_50'));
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
