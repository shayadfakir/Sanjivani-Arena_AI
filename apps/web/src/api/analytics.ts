import { apiRequest } from './client';
import { env } from '../config/env';
import type {
  TeacherAnalyticsResponse,
  QuizDetailedReport,
  StudentPerformanceReport,
} from '@classquiz/shared';

export interface TeacherAnalyticsQuery {
  dateRange?: '7d' | '30d' | '90d' | 'custom';
  startDate?: string;
  endDate?: string;
  quizId?: string;
  subject?: string;
}

export async function fetchTeacherOverview(
  query: TeacherAnalyticsQuery = {}
): Promise<TeacherAnalyticsResponse> {
  const params = new URLSearchParams();
  if (query.dateRange) params.append('dateRange', query.dateRange);
  if (query.startDate) params.append('startDate', query.startDate);
  if (query.endDate) params.append('endDate', query.endDate);
  if (query.quizId) params.append('quizId', query.quizId);
  if (query.subject) params.append('subject', query.subject);

  const qs = params.toString() ? `?${params.toString()}` : '';
  return apiRequest<TeacherAnalyticsResponse>(`/analytics/teacher/overview${qs}`);
}

export async function fetchQuizReport(sessionId: string): Promise<QuizDetailedReport> {
  return apiRequest<QuizDetailedReport>(`/analytics/teacher/quiz/${sessionId}`);
}

export async function fetchStudentPerformanceForTeacher(
  studentId: string
): Promise<StudentPerformanceReport> {
  return apiRequest<StudentPerformanceReport>(`/analytics/teacher/student/${studentId}`);
}

export async function fetchTeacherDashboard(range: '7d' | '30d' | '90d' = '7d'): Promise<any> {
  return apiRequest<any>(`/api/analytics/teacher/dashboard?range=${range}`);
}

export async function fetchTeacherStudents(params: {
  search?: string;
  sortBy?: 'points' | 'quizzes' | 'name';
  sortOrder?: 'asc' | 'desc';
} = {}): Promise<{ students: any[]; total: number }> {
  const q = new URLSearchParams();
  if (params.search) q.append('search', params.search);
  if (params.sortBy) q.append('sortBy', params.sortBy);
  if (params.sortOrder) q.append('sortOrder', params.sortOrder);
  const qs = q.toString() ? `?${q.toString()}` : '';
  return apiRequest<{ students: any[]; total: number }>(`/api/analytics/teacher/students${qs}`);
}

/**
 * Downloads CSV file directly from authorized backend endpoint
 */
export async function downloadReportCSV(
  type: 'summary' | 'questions' | 'student',
  id: string
): Promise<void> {
  const token = localStorage.getItem('classquiz_access_token');
  const response = await fetch(`${env.VITE_API_URL}/api/analytics/teacher/export/${type}/${id}`, {
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  if (!response.ok) {
    throw new Error(`CSV Download failed with status ${response.status}`);
  }

  // Get filename from header or fallback
  const disposition = response.headers.get('content-disposition');
  let filename = `classquiz_export_${type}.csv`;
  if (disposition && disposition.includes('filename=')) {
    const match = disposition.match(/filename="?([^"]+)"?/);
    if (match?.[1]) filename = match[1];
  }

  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
}
