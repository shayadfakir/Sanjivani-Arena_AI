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
import { User } from '../src/models/User.js';

test('Analytics, Reports & Performance Dashboard Suite', async (t) => {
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

  // 1. Create Teacher A
  const tARes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'teacher.analytics.a@school.edu',
      password: 'TeacherPassword123!',
      name: 'Teacher Analytics Alpha',
      role: 'teacher',
    }),
  });
  const tAData = await tARes.json();
  const tokenA = tAData.tokens.accessToken;
  const teacherAId = tAData.user.id;

  // 2. Create Teacher B (for RBAC isolation tests)
  const tBRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'teacher.analytics.b@school.edu',
      password: 'TeacherPassword123!',
      name: 'Teacher Analytics Beta',
      role: 'teacher',
    }),
  });
  const tBData = await tBRes.json();
  const tokenB = tBData.tokens.accessToken;

  // 3. Create Student 1 (Normal)
  const s1Res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'student.alice@school.edu',
      password: 'StudentPassword123!',
      name: 'Alice Student',
      role: 'student',
    }),
  });
  const s1Data = await s1Res.json();
  const student1Token = s1Data.tokens.accessToken;
  const student1Id = s1Data.user.id;

  // 4. Create Student 2 (CSV injection payload as name)
  const s2Res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'student.malicious@school.edu',
      password: 'StudentPassword123!',
      name: '=cmd|\' /C calc\'!A0', // Formula Injection attempt
      role: 'student',
    }),
  });
  const s2Data = await s2Res.json();
  const student2Id = s2Data.user.id;

  // 5. Create Student 3 (Independent student who never joined Teacher A's class)
  const s3Res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'student.stranger@school.edu',
      password: 'StudentPassword123!',
      name: 'Stranger Student',
      role: 'student',
    }),
  });
  const s3Data = await s3Res.json();
  const student3Token = s3Data.tokens.accessToken;
  const student3Id = s3Data.user.id;

  // Create a Quiz with 2 Questions for Teacher A
  const quiz = await Quiz.create({
    title: 'Advanced Mathematics',
    description: 'Calculus and Linear Algebra',
    subject: 'Mathematics',
    creatorId: new mongoose.Types.ObjectId(teacherAId),
    status: 'published',
    questions: [
      {
        id: 'q1',
        order: 0,
        text: 'What is the derivative of sin(x)?',
        durationSeconds: 30,
        options: [
          { id: 'opt1', text: 'cos(x)' },
          { id: 'opt2', text: '-cos(x)' },
          { id: 'opt3', text: 'tan(x)' },
          { id: 'opt4', text: 'sec(x)' },
        ],
        correctOptionId: 'opt1',
      },
      {
        id: 'q2',
        order: 1,
        text: 'What is the integral of 1/x dx?',
        durationSeconds: 30,
        options: [
          { id: 'opt5', text: 'ln|x| + C' },
          { id: 'opt6', text: 'x^2 / 2' },
          { id: 'opt7', text: 'e^x' },
          { id: 'opt8', text: '1/x^2' },
        ],
        correctOptionId: 'opt5',
      },
    ],
    totalQuestions: 2,
    totalDurationSeconds: 60,
  });

  // Create a Completed LiveSession for Teacher A
  const now = new Date();
  const sessionCompleted = await LiveSession.create({
    roomCode: 'MATH01',
    quizId: quiz._id,
    quizTitle: quiz.title,
    teacherId: new mongoose.Types.ObjectId(teacherAId),
    state: 'COMPLETED',
    totalQuestions: 2,
    startedAt: new Date(now.getTime() - 1000 * 60 * 15),
    endedAt: now,
    displayToken: 'test-token',
    participants: [
      {
        studentId: new mongoose.Types.ObjectId(student1Id),
        displayName: 'Alice Student',
        joinedAt: new Date(now.getTime() - 1000 * 60 * 15),
        isOnline: true,
        totalScore: 180,
        totalCoins: 180,
        streak: 2,
        correctAnswersCount: 2,
        totalResponseTimeMs: 4000,
      },
      {
        studentId: new mongoose.Types.ObjectId(student2Id),
        displayName: '=cmd|\' /C calc\'!A0',
        joinedAt: new Date(now.getTime() - 1000 * 60 * 15),
        isOnline: true,
        totalScore: 85,
        totalCoins: 85,
        streak: 1,
        correctAnswersCount: 1,
        totalResponseTimeMs: 12000,
      },
    ],
  });

  // Create Submissions for this session:
  // Q1: Alice correct, Student 2 correct (100% accuracy) -> EASIEST
  await Submission.create({
    sessionId: sessionCompleted._id,
    questionIndex: 0,
    questionId: 'q1',
    studentId: new mongoose.Types.ObjectId(student1Id),
    submittedColor: 'RED',
    submittedOptionId: 'opt1',
    isCorrect: true,
    basePoints: 70,
    speedBonus: 25,
    totalPoints: 95,
    coinsEarned: 95,
    responseTimeMs: 2000,
    submittedAt: now,
  });

  await Submission.create({
    sessionId: sessionCompleted._id,
    questionIndex: 0,
    questionId: 'q1',
    studentId: new mongoose.Types.ObjectId(student2Id),
    submittedColor: 'RED',
    submittedOptionId: 'opt1',
    isCorrect: true,
    basePoints: 70,
    speedBonus: 15,
    totalPoints: 85,
    coinsEarned: 85,
    responseTimeMs: 6000,
    submittedAt: now,
  });

  // Q2: Alice correct, Student 2 incorrect (50% accuracy) -> HARDEST
  await Submission.create({
    sessionId: sessionCompleted._id,
    questionIndex: 1,
    questionId: 'q2',
    studentId: new mongoose.Types.ObjectId(student1Id),
    submittedColor: 'RED',
    submittedOptionId: 'opt5',
    isCorrect: true,
    basePoints: 70,
    speedBonus: 15,
    totalPoints: 85,
    coinsEarned: 85,
    responseTimeMs: 2000,
    submittedAt: now,
  });

  await Submission.create({
    sessionId: sessionCompleted._id,
    questionIndex: 1,
    questionId: 'q2',
    studentId: new mongoose.Types.ObjectId(student2Id),
    submittedColor: 'BLUE',
    submittedOptionId: 'opt6',
    isCorrect: false,
    basePoints: 0,
    speedBonus: 0,
    totalPoints: 0,
    coinsEarned: 0,
    responseTimeMs: 6000,
    submittedAt: now,
  });

  // -------------------------------------------------------------
  // Test Cases
  // -------------------------------------------------------------

  await t.test('1. Teacher Analytics Overview: calculates exact MongoDB metrics', async () => {
    const res = await fetch(`${baseUrl}/api/analytics/teacher/overview`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(res.status, 200);
    const data = await res.json();

    assert.equal(data.overview.totalQuizzesCreated, 1);
    assert.equal(data.overview.totalQuizzesCompleted, 1);
    assert.equal(data.overview.totalStudentsParticipated, 2);
    assert.equal(data.overview.totalQuestionsAnswered, 4);
    // Accuracy: 3 correct out of 4 = 75%
    assert.equal(data.overview.averageQuizAccuracy, 75);
    // Average Student Score: (180 + 85) / 2 = 132.5 -> 133 or 132
    assert.ok(data.overview.averageStudentScore >= 132 && data.overview.averageStudentScore <= 133);

    // Verify charts
    assert.ok(data.charts.questionWiseAccuracy.length > 0);
    assert.equal(data.charts.correctVsIncorrect.correct, 3);
    assert.equal(data.charts.correctVsIncorrect.incorrect, 1);
  });

  await t.test('2. Teacher Analytics Filters: date range, quizId and subject filters', async () => {
    // Filter with matching subject
    const mathRes = await fetch(`${baseUrl}/api/analytics/teacher/overview?subject=Mathematics`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(mathRes.status, 200);
    const mathData = await mathRes.json();
    assert.equal(mathData.overview.totalQuizzesCompleted, 1);

    // Filter with non-matching subject
    const bioRes = await fetch(`${baseUrl}/api/analytics/teacher/overview?subject=Biology`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(bioRes.status, 200);
    const bioData = await bioRes.json();
    assert.equal(bioData.overview.totalQuizzesCompleted, 0);
    assert.equal(bioData.overview.totalStudentsParticipated, 0);
  });

  await t.test('3. Quiz Performance Report: identifies easiest and hardest questions', async () => {
    const res = await fetch(`${baseUrl}/api/analytics/teacher/quiz/${sessionCompleted._id}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(res.status, 200);
    const data = await res.json();

    assert.equal(data.session.roomCode, 'MATH01');
    assert.equal(data.session.highestScore, 180);
    assert.equal(data.session.lowestScore, 85);
    assert.equal(data.questions.length, 2);

    // Q1 should be marked easiest (100% accuracy)
    const q1 = data.questions.find((q: any) => q.questionIndex === 0);
    assert.equal(q1.accuracyPercentage, 100);
    assert.equal(q1.isEasiest, true);

    // Q2 should be marked hardest (50% accuracy)
    const q2 = data.questions.find((q: any) => q.questionIndex === 1);
    assert.equal(q2.accuracyPercentage, 50);
    assert.equal(q2.isHardest, true);
  });

  await t.test('4. Security & RBAC: Teacher B cannot view Teacher A quiz report (404)', async () => {
    const res = await fetch(`${baseUrl}/api/analytics/teacher/quiz/${sessionCompleted._id}`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(res.status, 404);
  });

  await t.test('5. Security & RBAC: Student cannot access teacher analytics routes (403)', async () => {
    const res = await fetch(`${baseUrl}/api/analytics/teacher/overview`, {
      headers: { Authorization: `Bearer ${student1Token}` },
    });
    assert.equal(res.status, 403);
  });

  await t.test('6. Individual Student Performance: Teacher view authorized student Alice', async () => {
    const res = await fetch(`${baseUrl}/api/analytics/teacher/student/${student1Id}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(res.status, 200);
    const data = await res.json();

    assert.equal(data.displayName, 'Alice Student');
    assert.equal(data.totalQuizzes, 1);
    assert.equal(data.totalPoints, 180);
    assert.equal(data.correctAnswers, 2);
    assert.equal(data.accuracyPercentage, 100);
  });

  await t.test('7. Teacher view blocked for stranger student who never joined teacher sessions (403)', async () => {
    const res = await fetch(`${baseUrl}/api/analytics/teacher/student/${student3Id}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(res.status, 403);
  });

  await t.test('8. Student Dashboard: Alice accesses personal statistics only', async () => {
    const res = await fetch(`${baseUrl}/api/analytics/student/dashboard`, {
      headers: { Authorization: `Bearer ${student1Token}` },
    });
    assert.equal(res.status, 200);
    const data = await res.json();

    assert.equal(data.totalQuizzes, 1);
    assert.equal(data.totalPoints, 180);
    assert.equal(data.bestScore, 180);
    assert.equal(data.bestRank, 1);
    assert.equal(data.recentQuizzes.length, 1);
    assert.equal(data.recentQuizzes[0].quizTitle, 'Advanced Mathematics');
  });

  await t.test('9. Student History & Detail: Alice reviews completed question answers', async () => {
    // Paginated history
    const histRes = await fetch(`${baseUrl}/api/analytics/student/history?page=1&limit=5`, {
      headers: { Authorization: `Bearer ${student1Token}` },
    });
    assert.equal(histRes.status, 200);
    const histData = await histRes.json();
    assert.equal(histData.items.length, 1);
    assert.equal(histData.items[0].roomCode, 'MATH01');

    // Detail breakdown
    const detailRes = await fetch(`${baseUrl}/api/analytics/student/history/${sessionCompleted._id}`, {
      headers: { Authorization: `Bearer ${student1Token}` },
    });
    assert.equal(detailRes.status, 200);
    const detailData = await detailRes.json();
    assert.equal(detailData.questions.length, 2);
    assert.equal(detailData.questions[0].isCorrect, true);
    assert.equal(detailData.questions[1].isCorrect, true);
  });

  await t.test('10. Student Privacy: Stranger student cannot view Alice session detail (404/403)', async () => {
    const res = await fetch(`${baseUrl}/api/analytics/student/history/${sessionCompleted._id}`, {
      headers: { Authorization: `Bearer ${student3Token}` },
    });
    assert.equal(res.status, 404);
  });

  await t.test('11. CSV Export: Quiz Summary CSV with formula injection protection', async () => {
    const res = await fetch(
      `${baseUrl}/api/analytics/teacher/export/summary/${sessionCompleted._id}`,
      {
        headers: { Authorization: `Bearer ${tokenA}` },
      }
    );
    assert.equal(res.status, 200);
    assert.ok(res.headers.get('content-type')?.includes('text/csv'));
    const csv = await res.text();

    // Verify CSV content contains Alice and Student 2
    assert.ok(csv.includes('Alice Student'));
    // CRITICAL SECURITY: Verify malicious name starting with '=' has been prepended with single quote "'"
    assert.ok(csv.includes("'=cmd|' /C calc'!A0"));
  });

  await t.test('12. CSV Export: Question Analysis CSV', async () => {
    const res = await fetch(
      `${baseUrl}/api/analytics/teacher/export/questions/${sessionCompleted._id}`,
      {
        headers: { Authorization: `Bearer ${tokenA}` },
      }
    );
    assert.equal(res.status, 200);
    const csv = await res.text();
    assert.ok(csv.includes('What is the derivative of sin(x)?'));
    assert.ok(csv.includes('EASIEST'));
    assert.ok(csv.includes('HARDEST'));
  });

  await t.test('13. CSV Export: Individual Student Report CSV', async () => {
    const res = await fetch(
      `${baseUrl}/api/analytics/teacher/export/student/${student1Id}`,
      {
        headers: { Authorization: `Bearer ${tokenA}` },
      }
    );
    assert.equal(res.status, 200);
    const csv = await res.text();
    assert.ok(csv.includes('Student Performance Report: Alice Student'));
    assert.ok(csv.includes('Advanced Mathematics'));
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
