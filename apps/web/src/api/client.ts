import { env } from '../config/env';

export interface ApiError {
  error: string;
  message: string;
  details?: Array<{ field: string; message: string }>;
}

let refreshPromise: Promise<string | null> | null = null;

async function tryRefreshToken(): Promise<string | null> {
  const refreshToken = localStorage.getItem('classquiz_refresh_token');
  if (!refreshToken) return null;

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${env.VITE_API_URL}/api/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });

        if (!res.ok) {
          return null;
        }

        const data = await res.json();
        if (data?.tokens?.accessToken && data?.tokens?.refreshToken) {
          localStorage.setItem('classquiz_access_token', data.tokens.accessToken);
          localStorage.setItem('classquiz_refresh_token', data.tokens.refreshToken);
          return data.tokens.accessToken as string;
        }
        return null;
      } catch {
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }

  return refreshPromise;
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {},
  hasRetried = false
): Promise<T> {
  const token = localStorage.getItem('classquiz_access_token');

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const normalizedEndpoint = endpoint.startsWith('/api') ? endpoint : `/api${endpoint}`;
  const response = await fetch(`${env.VITE_API_URL}${normalizedEndpoint}`, {
    ...options,
    headers,
  });

  if (
    response.status === 401 &&
    !hasRetried &&
    !normalizedEndpoint.includes('/auth/login') &&
    !normalizedEndpoint.includes('/auth/register') &&
    !normalizedEndpoint.includes('/auth/refresh') &&
    !normalizedEndpoint.includes('/sessions/fast-join')
  ) {
    const newToken = await tryRefreshToken();
    if (newToken) {
      return apiRequest<T>(endpoint, options, true);
    }

    localStorage.removeItem('classquiz_access_token');
    localStorage.removeItem('classquiz_refresh_token');
    window.dispatchEvent(new Event('classquiz:unauthorized'));
  }

  if (!response.ok) {
    let errData: any;
    try {
      errData = await response.json();
    } catch {
      errData = { error: 'Error', message: `Request failed with HTTP ${response.status}` };
    }

    throw new Error(errData.message || errData.error || 'Request failed');
  }

  return response.json();
}
