import test from 'node:test';
import assert from 'node:assert/strict';
import { validateEnv } from '../src/config/env.js';

test('API Environment Validation Tests', async (t) => {
  await t.test('Throws error when required environment variables are missing', () => {
    assert.throws(
      () => {
        validateEnv({});
      },
      {
        message: /Invalid or missing Environment Variables/,
      }
    );
  });

  await t.test('Accepts valid environment configuration and assigns defaults', () => {
    const validConfig = {
      MONGODB_URI: 'mongodb://localhost:27017/classquiz_test',
      JWT_SECRET: 'this_is_a_valid_jwt_secret_16chars',
      REFRESH_TOKEN_SECRET: 'this_is_a_valid_refresh_secret_16chars',
      PROJECTOR_SECRET: 'this_is_a_valid_projector_secret_16chars',
    };

    const parsed = validateEnv(validConfig);
    assert.equal(parsed.PORT, 5000);
    assert.equal(parsed.HOST, '0.0.0.0');
    assert.equal(parsed.NODE_ENV, 'development');
    assert.equal(parsed.DEFAULT_ROOM_CAPACITY, 60);
    assert.equal(parsed.MAX_ROOM_CAPACITY, 100);
  });
});
