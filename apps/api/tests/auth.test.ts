import test from 'node:test';
import assert from 'node:assert/strict';
import { MongoMemoryServer } from 'mongodb-memory-server';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/server.js';
import { env } from '../src/config/env.js';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';

test('Authentication & Authorization Integration Suite', async (t) => {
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

  let teacherToken = '';
  let studentToken = '';
  let teacherRefreshToken = '';
  let studentRefreshToken = '';

  await t.test('1. Registration success: registers teacher with valid data and never returns password hash', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'prof.smith@university.edu',
        password: 'Password123!',
        name: 'Professor Smith',
        role: 'teacher',
      }),
    });

    assert.equal(res.status, 201);
    const data = await res.json();
    assert.equal(data.user.email, 'prof.smith@university.edu');
    assert.equal(data.user.role, 'teacher');
    assert.equal(data.user.passwordHash, undefined); // CRITICAL: Never return password hashes!
    assert.ok(data.tokens.accessToken);
    assert.ok(data.tokens.refreshToken);

    teacherToken = data.tokens.accessToken;
    teacherRefreshToken = data.tokens.refreshToken;
  });

  await t.test('2. Registration success: registers student with valid data', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'alice.student@university.edu',
        password: 'StudentPassword123!',
        name: 'Alice Johnson',
        role: 'student',
      }),
    });

    assert.equal(res.status, 201);
    const data = await res.json();
    assert.equal(data.user.email, 'alice.student@university.edu');
    assert.equal(data.user.role, 'student');
    assert.equal(data.user.coins, 0);
    assert.equal(data.user.passwordHash, undefined);

    studentToken = data.tokens.accessToken;
    studentRefreshToken = data.tokens.refreshToken;
  });

  await t.test('3. Duplicate email rejection: rejects existing email with 409 Conflict', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'prof.smith@university.edu',
        password: 'DifferentPassword123!',
        name: 'Imposter Smith',
        role: 'teacher',
      }),
    });

    assert.equal(res.status, 409);
    const data = await res.json();
    assert.equal(data.error, 'Conflict');
  });

  await t.test('4. Invalid email rejection: rejects malformed email with 400 Bad Request', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'not-an-email',
        password: 'ValidPassword123!',
        name: 'John Doe',
        role: 'student',
      }),
    });

    assert.equal(res.status, 400);
    const data = await res.json();
    assert.equal(data.error, 'Validation Error');
  });

  await t.test('5. Weak password rejection: rejects password shorter than 8 chars with 400', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'weak.pass@university.edu',
        password: 'short',
        name: 'Weak Pass',
        role: 'student',
      }),
    });

    assert.equal(res.status, 400);
    const data = await res.json();
    assert.equal(data.error, 'Validation Error');
  });

  await t.test('6. Login success: authenticates with valid credentials', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'prof.smith@university.edu',
        password: 'Password123!',
      }),
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.user.email, 'prof.smith@university.edu');
    assert.equal(data.user.passwordHash, undefined);
    assert.ok(data.tokens.accessToken);
    assert.ok(data.tokens.refreshToken);
  });

  await t.test('7. Incorrect password rejection: rejects bad password with 401', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'prof.smith@university.edu',
        password: 'WrongPassword!',
      }),
    });

    assert.equal(res.status, 401);
    const data = await res.json();
    assert.equal(data.error, 'Unauthorized');
  });

  await t.test('8. GET /api/auth/me returns profile for authenticated user', async () => {
    const res = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${teacherToken}` },
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.user.email, 'prof.smith@university.edu');
    assert.equal(data.user.role, 'teacher');
    assert.equal(data.user.passwordHash, undefined);
  });

  await t.test('9. Expired access token rejection: rejects expired JWT with 401', async () => {
    const expiredToken = jwt.sign(
      { sub: 'test-user', email: 'test@school.edu', role: 'teacher', name: 'Tester' },
      env.JWT_SECRET,
      { expiresIn: '-10s' } // Expired 10 seconds ago
    );

    const res = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${expiredToken}` },
    });

    assert.equal(res.status, 401);
    const data = await res.json();
    assert.equal(data.error, 'Unauthorized');
    assert.equal(data.message, 'Token expired');
  });

  await t.test('10. Role Middleware: teacher accesses teacher route, student is rejected with 403', async () => {
    // Teacher access -> 200 OK
    const teacherRes = await fetch(`${baseUrl}/api/auth/test-teacher`, {
      headers: { Authorization: `Bearer ${teacherToken}` },
    });
    assert.equal(teacherRes.status, 200);

    // Student access -> 403 Forbidden
    const studentRes = await fetch(`${baseUrl}/api/auth/test-teacher`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(studentRes.status, 403);
    const studentData = await studentRes.json();
    assert.equal(studentData.error, 'Forbidden');
  });

  await t.test('11. Role Middleware: student accesses student route, teacher is rejected with 403', async () => {
    // Student access -> 200 OK
    const studentRes = await fetch(`${baseUrl}/api/auth/test-student`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(studentRes.status, 200);

    // Teacher access -> 403 Forbidden
    const teacherRes = await fetch(`${baseUrl}/api/auth/test-student`, {
      headers: { Authorization: `Bearer ${teacherToken}` },
    });
    assert.equal(teacherRes.status, 403);
    const teacherData = await teacherRes.json();
    assert.equal(teacherData.error, 'Forbidden');
  });

  let rotatedRefreshToken = '';

  await t.test('12. Refresh token rotation: rotates token and invalidates previous token', async () => {
    // 1st Refresh attempt -> 200 OK with new tokens
    const res = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        refreshToken: teacherRefreshToken,
      }),
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.tokens.accessToken);
    assert.ok(data.tokens.refreshToken);
    assert.notEqual(data.tokens.refreshToken, teacherRefreshToken);

    rotatedRefreshToken = data.tokens.refreshToken;

    // 2nd Refresh attempt using OLD token -> 401 Unauthorized (replay attack prevention!)
    const replayRes = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        refreshToken: teacherRefreshToken,
      }),
    });

    assert.equal(replayRes.status, 401);
    const replayData = await replayRes.json();
    assert.equal(replayData.error, 'Unauthorized');
  });

  await t.test('13. Logout invalidation: revokes refresh token so subsequent refresh attempts fail', async () => {
    // Logout with student's active refresh token
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        refreshToken: studentRefreshToken,
      }),
    });

    assert.equal(logoutRes.status, 200);
    const logoutData = await logoutRes.json();
    assert.equal(logoutData.message, 'Logged out successfully');

    // Attempting to refresh with the logged out token -> 401 Unauthorized
    const refreshRes = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        refreshToken: studentRefreshToken,
      }),
    });

    assert.equal(refreshRes.status, 401);
    const refreshData = await refreshRes.json();
    assert.equal(refreshData.error, 'Unauthorized');
  });

  // Cleanup
  await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  await disconnectDatabase();
  await mongod.stop();
});
