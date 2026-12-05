import type { Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import {
  AnalyticsService,
  type AnalyticsFilterParams,
} from '../services/analytics.service.js';
import {
  TeacherAnalyticsFilterSchema,
  StudentHistoryQuerySchema,
} from '@classquiz/shared';

export async function getTeacherOverview(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const teacherId = req.user!.sub;
    const parseResult = TeacherAnalyticsFilterSchema.safeParse(req.query);

    const filter: AnalyticsFilterParams = parseResult.success ? parseResult.data : {};
    const overview = await AnalyticsService.getTeacherAnalyticsOverview(teacherId, filter);

    res.status(200).json(overview);
  } catch (error) {
    next(error);
  }
}

export async function getQuizReport(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const teacherId = req.user!.sub;
    const { sessionId } = req.params;

    const report = await AnalyticsService.getQuizPerformanceReport(teacherId, sessionId);
    res.status(200).json(report);
  } catch (error: any) {
    if (error.message === 'INVALID_SESSION_ID') {
      res.status(400).json({ error: 'Bad Request', message: 'Invalid Session ID' });
      return;
    }
    if (error.message === 'SESSION_NOT_FOUND') {
      res.status(404).json({ error: 'Not Found', message: 'Session not found or unauthorized' });
      return;
    }
    next(error);
  }
}

export async function getStudentPerformance(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const teacherId = req.user!.sub;
    const { studentId } = req.params;

    const report = await AnalyticsService.getStudentPerformanceForTeacher(teacherId, studentId);
    res.status(200).json(report);
  } catch (error: any) {
    if (error.message === 'STUDENT_NOT_FOUND') {
      res.status(404).json({ error: 'Not Found', message: 'Student not found' });
      return;
    }
    if (error.message === 'STUDENT_NOT_AUTHORIZED_FOR_TEACHER') {
      res.status(403).json({
        error: 'Forbidden',
        message: 'You are not authorized to view this student because they have not participated in your sessions',
      });
      return;
    }
    next(error);
  }
}

export async function getStudentDashboard(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const studentId = req.user!.sub;
    const stats = await AnalyticsService.getStudentDashboardStats(studentId);
    res.status(200).json(stats);
  } catch (error) {
    next(error);
  }
}

export async function getStudentHistory(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const studentId = req.user!.sub;
    const parseResult = StudentHistoryQuerySchema.safeParse(req.query);
    const query = parseResult.success ? parseResult.data : {};

    const history = await AnalyticsService.getStudentQuizHistory(studentId, query);
    res.status(200).json(history);
  } catch (error) {
    next(error);
  }
}

export async function getStudentSessionDetail(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const studentId = req.user!.sub;
    const { sessionId } = req.params;

    const detail = await AnalyticsService.getStudentQuizSessionDetail(studentId, sessionId);
    res.status(200).json(detail);
  } catch (error: any) {
    if (error.message === 'SESSION_NOT_FOUND_OR_UNAUTHORIZED') {
      res.status(404).json({
        error: 'Not Found',
        message: 'Session not found or you did not participate in this session',
      });
      return;
    }
    next(error);
  }
}

export async function exportCSV(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const teacherId = req.user!.sub;
    const { type, id } = req.params as { type: 'summary' | 'questions' | 'student'; id: string };

    if (!['summary', 'questions', 'student'].includes(type)) {
      res.status(400).json({ error: 'Bad Request', message: 'Invalid export type. Must be summary, questions, or student.' });
      return;
    }

    const { filename, content } = await AnalyticsService.generateCSVReport(teacherId, type, id);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(content);
  } catch (error: any) {
    if (error.message === 'SESSION_NOT_FOUND') {
      res.status(404).json({ error: 'Not Found', message: 'Session not found or unauthorized' });
      return;
    }
    if (error.message === 'STUDENT_NOT_FOUND') {
      res.status(404).json({ error: 'Not Found', message: 'Student not found' });
      return;
    }
    if (error.message === 'STUDENT_NOT_AUTHORIZED_FOR_TEACHER') {
      res.status(403).json({ error: 'Forbidden', message: 'Student not authorized for teacher' });
      return;
    }
    next(error);
  }
}

export async function getTeacherDashboard(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const teacherId = req.user!.sub;
    const rangeParam = req.query.range as string | undefined;
    const range: '7d' | '30d' | '90d' =
      rangeParam === '30d' || rangeParam === '90d' ? rangeParam : '7d';
    const data = await AnalyticsService.getTeacherDashboardData(teacherId, range);
    res.status(200).json(data);
  } catch (error) {
    next(error);
  }
}

export async function getTeacherStudentsDirectory(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const teacherId = req.user!.sub;
    const { search, sortBy, sortOrder } = req.query as {
      search?: string;
      sortBy?: 'points' | 'quizzes' | 'name';
      sortOrder?: 'asc' | 'desc';
    };
    const data = await AnalyticsService.getTeacherStudentsDirectory(teacherId, {
      search,
      sortBy,
      sortOrder,
    });
    res.status(200).json(data);
  } catch (error) {
    next(error);
  }
}
