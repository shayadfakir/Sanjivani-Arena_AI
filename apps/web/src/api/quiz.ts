import { apiRequest } from './client';
import type { Quiz, QuizSummary, CreateQuizInput, UpdateQuizInput, ScheduleQuizInput } from '@classquiz/shared';

export interface QuizListResponse {
  quizzes: QuizSummary[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export async function fetchQuizzes(params: {
  search?: string;
  status?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
} = {}): Promise<QuizListResponse> {
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  if (params.status && params.status !== 'all') query.set('status', params.status);
  if (params.sortBy) query.set('sortBy', params.sortBy);
  if (params.sortOrder) query.set('sortOrder', params.sortOrder);
  if (params.page) query.set('page', params.page.toString());
  if (params.limit) query.set('limit', params.limit.toString());

  return apiRequest<QuizListResponse>(`/api/quizzes?${query.toString()}`);
}

export async function fetchQuiz(id: string): Promise<{ quiz: Quiz }> {
  return apiRequest<{ quiz: Quiz }>(`/api/quizzes/${id}`);
}

export async function createQuiz(input: CreateQuizInput): Promise<{ quiz: Quiz }> {
  return apiRequest<{ quiz: Quiz }>('/api/quizzes', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateQuiz(id: string, input: UpdateQuizInput): Promise<{ quiz: Quiz }> {
  return apiRequest<{ quiz: Quiz }>(`/api/quizzes/${id}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export async function deleteQuiz(id: string): Promise<{ message: string; id: string }> {
  return apiRequest<{ message: string; id: string }>(`/api/quizzes/${id}`, {
    method: 'DELETE',
  });
}

export async function duplicateQuiz(id: string): Promise<{ quiz: Quiz }> {
  return apiRequest<{ quiz: Quiz }>(`/api/quizzes/${id}/duplicate`, {
    method: 'POST',
  });
}

export async function scheduleQuiz(id: string, input: ScheduleQuizInput): Promise<{ message: string; quiz: any }> {
  return apiRequest<{ message: string; quiz: any }>(`/api/quizzes/${id}/schedule`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function cancelSchedule(id: string): Promise<{ message: string; quiz: any }> {
  return apiRequest<{ message: string; quiz: any }>(`/api/quizzes/${id}/schedule`, {
    method: 'DELETE',
  });
}

export async function fetchScheduledQuizzes(): Promise<{ scheduledQuizzes: QuizSummary[] }> {
  return apiRequest<{ scheduledQuizzes: QuizSummary[] }>('/api/quizzes/scheduled');
}
