import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import { createApp } from '../src/server.js';
import { env } from '../src/config/env.js';

test('API Health Endpoint Tests', async (t) => {
  const { httpServer } = createApp(env);

  await new Promise<void>((resolve) => {
    httpServer.listen(0, '127.0.0.1', () => resolve());
  });

  const address = httpServer.address();
  if (!address || typeof address === 'string') {
    throw new Error('Server address not available');
  }

  const port = address.port;
  const healthUrl = `http://127.0.0.1:${port}/api/health`;

  await t.test('GET /api/health returns 200 with healthy status and memory info', async () => {
    const response = await fetch(healthUrl);
    assert.equal(response.status, 200);

    const body = await response.json();
    assert.ok(body.status === 'healthy' || body.status === 'degraded');
    assert.equal(body.service, 'classquiz-api');
    assert.ok(typeof body.uptimeSeconds === 'number');
    assert.ok(body.memory);
    assert.ok(typeof body.memory.heapUsedMB === 'number');
  });

  await t.test('GET /api/unknown-route returns 404', async () => {
    const response = await fetch(`http://127.0.0.1:${port}/api/non-existent-route`);
    assert.equal(response.status, 404);
    const body = await response.json();
    assert.equal(body.error, 'Not Found');
  });

  // Cleanup
  await new Promise<void>((resolve) => {
    httpServer.close(() => resolve());
  });
});
