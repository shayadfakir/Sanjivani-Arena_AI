import { env } from '../config/env';

export interface ApiError {
  error: string;
  message: string;
  details?: Array<{ field: string; message: string }>;
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = localStorage.getItem('classquiz_access_token');

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${env.VITE_API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errData: any;
    try {
      errData = await response.json();
    } catch {
      errData = { error: 'Error', message: `Request failed with HTTP ${response.status}` };
    }

    if (response.status === 401 && !endpoint.includes('/auth/login') && !endpoint.includes('/auth/register')) {
      // Try refresh or clear tokens
      localStorage.removeItem('classquiz_access_token');
      localStorage.removeItem('classquiz_refresh_token');
    }

    throw new Error(errData.message || errData.error || 'Request failed');
  }

  return response.json();
}
