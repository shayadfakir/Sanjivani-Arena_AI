import { z } from 'zod';

export const TeacherAnalyticsFilterSchema = z.object({
  dateRange: z.enum(['7d', '30d', '90d', 'custom']).default('30d'),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  quizId: z.string().optional(),
  subject: z.string().optional(),
});

export type TeacherAnalyticsFilter = z.infer<typeof TeacherAnalyticsFilterSchema>;

export const StudentHistoryQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(10),
  search: z.string().optional(),
  sortBy: z.enum(['endedAt', 'totalScore', 'rank', 'accuracyPercentage']).default('endedAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type StudentHistoryQuery = z.infer<typeof StudentHistoryQuerySchema>;

export const ExportReportTypeSchema = z.enum(['summary', 'questions', 'student']);
export type ExportReportType = z.infer<typeof ExportReportTypeSchema>;
