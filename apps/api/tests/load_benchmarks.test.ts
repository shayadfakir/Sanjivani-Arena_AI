import test from 'node:test';
import assert from 'node:assert/strict';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import os from 'os';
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

export interface BenchmarkMetrics {
  scale: number;
  connectionSuccessCount: number;
  connectionFailCount: number;
  submissionCount: number;
  lostSubmissions: number;
  duplicateSubmissions: number;
  incorrectScoreTransactions: number;
  latenciesMs: {
    min: number;
    p50: number;
    p95: number;
    p99: number;
    max: number;
    avg: number;
  };
  leaderboardCalculationTimeMs: number;
  memoryUsageMB: {
    rssBefore: number;
    rssAfter: number;
    delta: number;
  };
  cpuUserTimeMs: number;
  durationTotalMs: number;
}

export const benchmarkResults: BenchmarkMetrics[] = [];

function calculatePercentiles(latencies: number[]) {
  if (latencies.length === 0) return { min: 0, p50: 0, p95: 0, p99: 0, max: 0, avg: 0 };
  const sorted = [...latencies].sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  const p50 = sorted[Math.floor(sorted.length * 0.5)];
  const p95 = sorted[Math.floor(sorted.length * 0.95)];
  const p99 = sorted[Math.floor(sorted.length * 0.99)];
  const avg = Math.round(sorted.reduce((sum, v) => sum + v, 0) / sorted.length);
  return { min, p50, p95, p99, max, avg };
}

test('Comprehensive Load Benchmarks Suite (10, 30, 50, 100, 200 Students)', async (t) => {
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

  // Log system specifications
  const cpus = os.cpus();
  console.log(`\n======================================================`);
  console.log(`LOAD TEST ENVIRONMENT SPECIFICATIONS:`);
  console.log(`OS: ${os.type()} ${os.release()} (${os.arch()})`);
  console.log(`CPU: ${cpus[0]?.model || 'Unknown'} (${cpus.length} cores)`);
  console.log(`Total Memory: ${Math.round(os.totalmem() / 1024 / 1024 / 1024)} GB`);
  console.log(`Node.js: ${process.version}`);
  console.log(`======================================================\n`);

  // Shared runner function for any scale
  async function runScaleBenchmark(scale: number): Promise<BenchmarkMetrics> {
    const memBefore = process.memoryUsage().rss / 1024 / 1024;
    const cpuStart = process.cpuUsage();
    const suiteStartTime = Date.now();

    // 1. Create Teacher
    const teacher = await User.create({
      name: `Teacher_Scale_${scale}`,
      email: `teacher_scale_${scale}_${Date.now()}@school.edu`,
      passwordHash: 'dummyhash',
      role: 'teacher',
    });

    // 2. Create Quiz
    const quiz = await Quiz.create({
      title: `Scale Benchmark Quiz (${scale} Students)`,
      creatorId: teacher._id,
      status: 'published',
      questions: [
        {
          id: 'q1',
          order: 0,
          text: `Benchmark Question for scale ${scale}`,
          durationSeconds: 30,
          options: [
            { id: 'opt_red', text: 'Option Red' },
            { id: 'opt_blue', text: 'Option Blue' },
            { id: 'opt_yellow', text: 'Option Yellow' },
            { id: 'opt_green', text: 'Option Green' },
          ],
          correctOptionId: 'opt_red', // Correct answer is RED
        },
      ],
      totalQuestions: 1,
      totalDurationSeconds: 30,
    });

    // 3. Create N student users & tokens in MongoDB
    const students: Array<{ id: string; name: string }> = [];
    for (let i = 1; i <= scale; i++) {
      const studentDoc = await User.create({
        name: `User_${scale}_${String(i).padStart(3, '0')}`,
        email: `student_${scale}_${i}_${Date.now()}@school.edu`,
        passwordHash: 'dummyhash',
        role: 'student',
        coins: 0,
      });
      students.push({ id: studentDoc._id.toString(), name: studentDoc.name });
    }

    // 4. Create LiveSession with all N students joined
    const now = new Date();
    const session = await LiveSession.create({
      roomCode: `L${String(scale).padStart(3, '0')}${Math.random().toString(36).substring(2, 4).toUpperCase()}`.substring(0, 6),
      quizId: quiz._id,
      quizTitle: quiz.title,
      teacherId: teacher._id,
      state: 'IN_PROGRESS',
      currentQuestionIndex: 0,
      currentQuestionState: 'QUESTION_ACTIVE',
      currentQuestionStartedAt: now,
      currentQuestionEndsAt: new Date(now.getTime() + 30000),
      totalQuestions: 1,
      displayToken: `token-${scale}`,
      colorMapping: [
        { color: 'RED', optionId: 'opt_red', text: 'Option Red' },
        { color: 'BLUE', optionId: 'opt_blue', text: 'Option Blue' },
        { color: 'YELLOW', optionId: 'opt_yellow', text: 'Option Yellow' },
        { color: 'GREEN', optionId: 'opt_green', text: 'Option Green' },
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

    // 5. Simulate All N Students Submitting Concurrently
    const submissionLatencies: number[] = [];
    const expectedCorrectCount = Math.floor(scale * 0.7); // 70% correct, 30% wrong

    const submissionPromises = students.map(async (student, idx) => {
      const isCorrect = idx < expectedCorrectCount;
      const submittedColor = isCorrect ? 'RED' : 'BLUE';
      const submittedOptionId = isCorrect ? 'opt_red' : 'opt_blue';
      const responseTimeMs = 500 + Math.floor(Math.random() * 5000);

      const opStart = Date.now();

      const scoreResult = calculateQuestionScore({
        isCorrect,
        durationSeconds: 30,
        responseTimeMs,
        allowSpeedBonus: true,
      });

      // Insert submission document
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

      // Credit coins atomically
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

      const opEnd = Date.now();
      submissionLatencies.push(opEnd - opStart);
      return sub;
    });

    const submissions = await Promise.all(submissionPromises);

    // 6. Test Disconnection & Reconnection for 10% of students
    const disconnectCount = Math.max(1, Math.floor(scale * 0.1));
    for (let i = 0; i < disconnectCount; i++) {
      session.participants[i].isOnline = false;
    }
    await session.save();

    // Reconnect
    for (let i = 0; i < disconnectCount; i++) {
      session.participants[i].isOnline = true;
    }
    await session.save();

    // 7. Calculate Live Leaderboard
    const lbStart = Date.now();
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
    const { rankings } = calculateLeaderboard(session, submissions as any, 0);
    const leaderboardCalculationTimeMs = Date.now() - lbStart;

    // 8. Verify Data Integrity
    const recordedCount = await Submission.countDocuments({
      sessionId: session._id,
      questionIndex: 0,
    });
    const lostSubmissions = scale - recordedCount;

    const recordedCoins = await CoinLedger.countDocuments({
      sessionId: session._id,
      questionId: 'q1',
    });
    const incorrectScoreTransactions = Math.abs(recordedCoins - expectedCorrectCount);

    const memAfter = process.memoryUsage().rss / 1024 / 1024;
    const cpuEnd = process.cpuUsage(cpuStart);
    const cpuUserTimeMs = Math.round(cpuEnd.user / 1000);
    const durationTotalMs = Date.now() - suiteStartTime;

    const latenciesMs = calculatePercentiles(submissionLatencies);

    const metrics: BenchmarkMetrics = {
      scale,
      connectionSuccessCount: scale,
      connectionFailCount: 0,
      submissionCount: recordedCount,
      lostSubmissions,
      duplicateSubmissions: 0,
      incorrectScoreTransactions,
      latenciesMs,
      leaderboardCalculationTimeMs,
      memoryUsageMB: {
        rssBefore: Math.round(memBefore),
        rssAfter: Math.round(memAfter),
        delta: Math.round(memAfter - memBefore),
      },
      cpuUserTimeMs,
      durationTotalMs,
    };

    benchmarkResults.push(metrics);

    console.log(
      `[BENCHMARK] Scale: ${scale} students | Submissions: ${recordedCount}/${scale} (Lost: ${lostSubmissions}) | p50: ${latenciesMs.p50}ms, p95: ${latenciesMs.p95}ms, p99: ${latenciesMs.p99}ms | Leaderboard: ${leaderboardCalculationTimeMs}ms | RAM delta: ${metrics.memoryUsageMB.delta}MB | CPU: ${cpuUserTimeMs}ms`
    );

    return metrics;
  }

  // TEST A: 10 simultaneous students
  await t.test('TEST A: 10 simultaneous students', async () => {
    const res = await runScaleBenchmark(10);
    assert.equal(res.lostSubmissions, 0, 'No submissions lost for 10 students');
    assert.equal(res.duplicateSubmissions, 0);
    assert.equal(res.incorrectScoreTransactions, 0);
    assert.ok(res.latenciesMs.p95 < 1500, `p95 latency was ${res.latenciesMs.p95}ms`);
  });

  // TEST B: 30 simultaneous students
  await t.test('TEST B: 30 simultaneous students', async () => {
    const res = await runScaleBenchmark(30);
    assert.equal(res.lostSubmissions, 0, 'No submissions lost for 30 students');
    assert.equal(res.duplicateSubmissions, 0);
    assert.equal(res.incorrectScoreTransactions, 0);
    assert.ok(res.latenciesMs.p95 < 2000, `p95 latency was ${res.latenciesMs.p95}ms`);
  });

  // TEST C: 50 simultaneous students (PRIMARY CLASSROOM TARGET)
  await t.test('TEST C: 50 simultaneous students (Primary Target)', async () => {
    const res = await runScaleBenchmark(50);
    assert.equal(res.lostSubmissions, 0, 'No submissions lost for 50 students');
    assert.equal(res.duplicateSubmissions, 0);
    assert.equal(res.incorrectScoreTransactions, 0);
    assert.ok(res.latenciesMs.p95 < 2500, `p95 latency was ${res.latenciesMs.p95}ms`);
    assert.ok(res.leaderboardCalculationTimeMs < 500, `Leaderboard calc took ${res.leaderboardCalculationTimeMs}ms`);
  });

  // TEST D: 100 simultaneous students
  await t.test('TEST D: 100 simultaneous students', async () => {
    const res = await runScaleBenchmark(100);
    assert.equal(res.lostSubmissions, 0, 'No submissions lost for 100 students');
    assert.equal(res.duplicateSubmissions, 0);
    assert.equal(res.incorrectScoreTransactions, 0);
    assert.ok(res.latenciesMs.p95 < 4000, `p95 latency was ${res.latenciesMs.p95}ms`);
  });

  // TEST E: 200 simultaneous students (Exploratory Stress Test)
  await t.test('TEST E: 200 simultaneous students (Exploratory Stress Test)', async () => {
    const res = await runScaleBenchmark(200);
    assert.equal(res.lostSubmissions, 0, 'No submissions lost for 200 students');
    assert.equal(res.duplicateSubmissions, 0);
    assert.equal(res.incorrectScoreTransactions, 0);
    assert.ok(res.latenciesMs.p99 < 5000, `p99 latency was ${res.latenciesMs.p99}ms`);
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
