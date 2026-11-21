import { z } from 'zod';

export const ServerEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  HOST: z.string().default('0.0.0.0'),
  CLIENT_URL: z.string().url().default('http://localhost:5173'),
  MONGODB_URI: z.string().min(10, { message: 'MONGODB_URI must be a valid connection string' }),
  JWT_SECRET: z.string().min(16, { message: 'JWT_SECRET must be at least 16 characters' }),
  JWT_EXPIRES_IN: z.string().default('1d'),
  REFRESH_TOKEN_SECRET: z.string().min(16, { message: 'REFRESH_TOKEN_SECRET must be at least 16 characters' }),
  REFRESH_TOKEN_EXPIRES_IN: z.string().default('7d'),
  PROJECTOR_SECRET: z.string().min(16, { message: 'PROJECTOR_SECRET must be at least 16 characters' }),
  DEFAULT_ROOM_CAPACITY: z.coerce.number().int().positive().default(60),
  MAX_ROOM_CAPACITY: z.coerce.number().int().positive().default(100),
});

export const ClientEnvSchema = z.object({
  VITE_API_URL: z.string().url().default('http://localhost:5000'),
  VITE_SOCKET_URL: z.string().url().default('http://localhost:5000'),
});

export type ServerEnv = z.infer<typeof ServerEnvSchema>;
export type ClientEnv = z.infer<typeof ClientEnvSchema>;
