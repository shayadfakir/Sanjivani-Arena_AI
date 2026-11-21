import { ClientEnvSchema, type ClientEnv } from '@classquiz/shared';

export const env: ClientEnv = ClientEnvSchema.parse({
  VITE_API_URL: import.meta.env.VITE_API_URL || 'http://localhost:5000',
  VITE_SOCKET_URL: import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000',
});
