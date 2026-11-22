import test from 'node:test';
import assert from 'node:assert/strict';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApp } from '../src/server.js';
import { env } from '../src/config/env.js';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { LiveSession } from '../src/models/LiveSession.js';

test('Quiz Management Integration Suite', async (t) => {
  let mongod: MongoMemoryServer;
  let serverPort: number;
  let httpServer: any;
  let baseUrl: string;

  // Spin up in-memory MongoDB
  mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();
  await connectDatabase(uri);

  const { httpServer: server } = createApp(env);
  httpServer = server;

  await new Promise<void>((resolve) => {
    httpServer.listen(0, '127.0.0.1', () => resolve());
  });

  const address = httpServer.address();
  serverPort = typeof address === 'string' ? 0 : address.port;
  baseUrl = `http://127.0.0.1:${serverPort}`;

  // Register Teacher A
  const teacherARes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'teacher.a@school.edu',
      password: 'TeacherPassword123!',
      name: 'Teacher Alpha',
      role: 'teacher',
    }),
  });
  const teacherAData = await teacherARes.json();
  const tokenA = teacherAData.tokens.accessToken;

  // Register Teacher B
  const teacherBRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'teacher.b@school.edu',
      password: 'TeacherPassword123!',
      name: 'Teacher Beta',
      role: 'teacher',
    }),
  });
  const teacherBData = await teacherBRes.json();
  const tokenB = teacherBData.tokens.accessToken;

  // Register Student
  const studentRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'student.charlie@school.edu',
      password: 'StudentPassword123!',
      name: 'Charlie Student',
      role: 'student',
    }),
  });
  const studentData = await studentRes.json();
  const studentToken = studentData.tokens.accessToken;

  let createdQuizId = '';

  await t.test('1. Student cannot access quiz endpoints (403 Forbidden)', async () => {
    const res = await fetch(`${baseUrl}/api/quizzes`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(res.status, 403);
  });

  await t.test('2. Create Quiz: accepts quiz with exactly 4 options per question', async () => {
    const res = await fetch(`${baseUrl}/api/quizzes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        title: 'Science & Physics Quiz',
        description: 'Newtonian mechanics and thermodynamics',
        subject: 'Physics',
        instructions: 'Read questions on the projector and tap your color choice.',
        questions: [
          {
            order: 0,
            text: 'What is the SI unit of force?',
            durationSeconds: 20,
            options: [
              { id: 'opt_1', text: 'Joule' },
              { id: 'opt_2', text: 'Newton' },
              { id: 'opt_3', text: 'Pascal' },
              { id: 'opt_4', text: 'Watt' },
            ],
            correctOptionId: 'opt_2',
            explanation: 'Force is measured in Newtons (N).',
          },
          {
            order: 1,
            text: 'What is the speed of light in vacuum?',
            durationSeconds: 30,
            options: [
              { id: 'opt_a', text: '3 x 10^8 m/s' },
              { id: 'opt_b', text: '3 x 10^6 m/s' },
              { id: 'opt_c', text: '3 x 10^5 km/h' },
              { id: 'opt_d', text: '1.5 x 10^8 m/s' },
            ],
            correctOptionId: 'opt_a',
          },
        ],
      }),
    });

    assert.equal(res.status, 201);
    const data = await res.json();
    assert.equal(data.quiz.title, 'Science & Physics Quiz');
    assert.equal(data.quiz.totalQuestions, 2);
    assert.equal(data.quiz.totalDurationSeconds, 50);
    assert.ok(data.quiz.id);

    createdQuizId = data.quiz.id;
  });

  await t.test('3. Rejection of invalid questions: rejects fewer than 4 options with 400', async () => {
    const res = await fetch(`${baseUrl}/api/quizzes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        title: 'Broken Quiz',
        questions: [
          {
            order: 0,
            text: 'Is this invalid?',
            durationSeconds: 30,
            options: [
              { id: 'opt_1', text: 'Yes' },
              { id: 'opt_2', text: 'No' },
              // Missing 3rd and 4th options!
            ],
            correctOptionId: 'opt_1',
          },
        ],
      }),
    });

    assert.equal(res.status, 400);
    const data = await res.json();
    assert.equal(data.error, 'Validation Error');
  });

  await t.test('4. Rejection of mismatched correct option: correctOptionId must exist in options', async () => {
    const res = await fetch(`${baseUrl}/api/quizzes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        title: 'Mismatched Quiz',
        questions: [
          {
            order: 0,
            text: 'Question text?',
            durationSeconds: 30,
            options: [
              { id: 'opt_1', text: 'A' },
              { id: 'opt_2', text: 'B' },
              { id: 'opt_3', text: 'C' },
              { id: 'opt_4', text: 'D' },
            ],
            correctOptionId: 'opt_non_existent',
          },
        ],
      }),
    });

    assert.equal(res.status, 400);
  });

  await t.test('5. View Quiz Details & Persistence: reloads from MongoDB', async () => {
    const res = await fetch(`${baseUrl}/api/quizzes/${createdQuizId}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.quiz.id, createdQuizId);
    assert.equal(data.quiz.questions.length, 2);
    assert.equal(data.quiz.questions[0].correctOptionId, 'opt_2');
  });

  await t.test('6. Teacher Ownership Restriction: Teacher B cannot view Teacher A quiz (404)', async () => {
    const res = await fetch(`${baseUrl}/api/quizzes/${createdQuizId}`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(res.status, 404);
  });

  await t.test('7. Edit Quiz & Reordering: updates title and question order', async () => {
    const res = await fetch(`${baseUrl}/api/quizzes/${createdQuizId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        title: 'Advanced Physics 101',
        questions: [
          // Swap question order
          {
            id: 'q2',
            order: 0,
            text: 'What is the speed of light in vacuum?',
            durationSeconds: 30,
            options: [
              { id: 'opt_a', text: '3 x 10^8 m/s' },
              { id: 'opt_b', text: '3 x 10^6 m/s' },
              { id: 'opt_c', text: '3 x 10^5 km/h' },
              { id: 'opt_d', text: '1.5 x 10^8 m/s' },
            ],
            correctOptionId: 'opt_a',
          },
          {
            id: 'q1',
            order: 1,
            text: 'What is the SI unit of force?',
            durationSeconds: 20,
            options: [
              { id: 'opt_1', text: 'Joule' },
              { id: 'opt_2', text: 'Newton' },
              { id: 'opt_3', text: 'Pascal' },
              { id: 'opt_4', text: 'Watt' },
            ],
            correctOptionId: 'opt_2',
          },
        ],
      }),
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.quiz.title, 'Advanced Physics 101');
    assert.equal(data.quiz.questions[0].text, 'What is the speed of light in vacuum?');
  });

  await t.test('8. Duplicate Quiz: clones quiz with "(Copy)" title in draft mode', async () => {
    const res = await fetch(`${baseUrl}/api/quizzes/${createdQuizId}/duplicate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
    });

    assert.equal(res.status, 201);
    const data = await res.json();
    assert.equal(data.quiz.title, 'Advanced Physics 101 (Copy)');
    assert.equal(data.quiz.status, 'draft');
    assert.notEqual(data.quiz.id, createdQuizId);
  });

  await t.test('9. Scheduling: schedules quiz with future ISO timestamp and Asia/Kolkata timezone', async () => {
    const futureDate = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    const res = await fetch(`${baseUrl}/api/quizzes/${createdQuizId}/schedule`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        scheduledAt: futureDate,
        timezone: 'Asia/Kolkata',
      }),
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.quiz.status, 'scheduled');
    assert.equal(data.quiz.scheduledTimezone, 'Asia/Kolkata');

    // Verify scheduled query
    const scheduledListRes = await fetch(`${baseUrl}/api/quizzes/scheduled`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    const scheduledListData = await scheduledListRes.json();
    assert.ok(scheduledListData.scheduledQuizzes.length >= 1);
  });

  await t.test('10. Cancel Schedule: resets scheduled quiz to draft', async () => {
    const res = await fetch(`${baseUrl}/api/quizzes/${createdQuizId}/schedule`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenA}` },
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.quiz.status, 'draft');
    assert.equal(data.quiz.scheduledAt, null);
  });

  await t.test('11. Delete Prevention: blocks deleting a quiz that has an active LiveSession', async () => {
    // Create an active live session referencing this quiz
    await LiveSession.create({
      roomCode: 'ACTV99',
      quizId: new mongoose.Types.ObjectId(createdQuizId),
      quizTitle: 'Advanced Physics 101',
      teacherId: new mongoose.Types.ObjectId(teacherAData.user.id),
      state: 'IN_PROGRESS',
      currentQuestionIndex: 0,
      totalQuestions: 2,
      displayToken: 'dummy-display-token',
    });

    // Attempt to delete -> 400 Bad Request
    const deleteRes = await fetch(`${baseUrl}/api/quizzes/${createdQuizId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenA}` },
    });

    assert.equal(deleteRes.status, 400);
    const deleteData = await deleteRes.json();
    assert.ok(deleteData.message.includes('live session is currently active'));
  });

  await t.test('12. Delete Quiz: successfully deletes once session is completed', async () => {
    // End/Delete the active live session
    await LiveSession.deleteMany({ quizId: createdQuizId });

    const deleteRes = await fetch(`${baseUrl}/api/quizzes/${createdQuizId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenA}` },
    });

    assert.equal(deleteRes.status, 200);

    // Verify quiz is gone
    const verifyRes = await fetch(`${baseUrl}/api/quizzes/${createdQuizId}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(verifyRes.status, 404);
  });

  // Cleanup
  await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  await disconnectDatabase();
  await mongod.stop();
});
