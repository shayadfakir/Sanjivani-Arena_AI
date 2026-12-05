import { ClientEnvSchema, type ClientEnv } from '@classquiz/shared';

const stripTrailingSlash = (url?: string, fallback = 'http://localhost:5000') =>
  (url || fallback).trim().replace(/\/+$/, '');

export const env: ClientEnv = ClientEnvSchema.parse({
  VITE_API_URL: stripTrailingSlash(import.meta.env.VITE_API_URL),
  VITE_SOCKET_URL: stripTrailingSlash(
    import.meta.env.VITE_SOCKET_URL || import.meta.env.VITE_API_URL
  ),
});
