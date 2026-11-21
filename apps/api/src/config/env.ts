import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { ServerEnvSchema, type ServerEnv } from '@classquiz/shared';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from root or current app dir
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config(); // fallback to local .env

export function validateEnv(customEnv?: Record<string, unknown>): ServerEnv {
  const source = customEnv || process.env;
  const result = ServerEnvSchema.safeParse(source);

  if (!result.success) {
    const errorDetails = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');

    const message = `❌ Invalid or missing Environment Variables:\n${errorDetails}\n\nPlease check your .env file or refer to .env.example.`;
    console.error(message);
    throw new Error(message);
  }

  return result.data;
}

export const env: ServerEnv = (() => {
  if (process.env.NODE_ENV === 'test') {
    // Return sensible test environment defaults if not loaded
    const testEnv = {
      NODE_ENV: 'test',
      PORT: 5001,
      HOST: '127.0.0.1',
      CLIENT_URL: 'http://localhost:5173',
      MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/classquiz_test',
      JWT_SECRET: 'test_jwt_secret_min_16_chars_long',
      JWT_EXPIRES_IN: '1h',
      REFRESH_TOKEN_SECRET: 'test_refresh_secret_min_16_chars_long',
      REFRESH_TOKEN_EXPIRES_IN: '1d',
      PROJECTOR_SECRET: 'test_projector_secret_min_16_chars_long',
      DEFAULT_ROOM_CAPACITY: 60,
      MAX_ROOM_CAPACITY: 100,
    };
    return ServerEnvSchema.parse(testEnv);
  }
  return validateEnv();
})();
