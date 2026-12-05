import { Router } from 'express';
import {
  getTeacherOverview,
  getQuizReport,
  getStudentPerformance,
  getStudentDashboard,
  getStudentHistory,
  getStudentSessionDetail,
  exportCSV,
  getTeacherDashboard,
  getTeacherStudentsDirectory,
} from '../controllers/analytics.controller.js';
import { requireAuth, requireTeacher, requireStudent } from '../middleware/auth.js';

export const analyticsRouter = Router();

// --- Teacher Analytics Routes ---
analyticsRouter.get('/teacher/dashboard', requireAuth, requireTeacher, getTeacherDashboard);
analyticsRouter.get('/teacher/students', requireAuth, requireTeacher, getTeacherStudentsDirectory);
analyticsRouter.get('/teacher/overview', requireAuth, requireTeacher, getTeacherOverview);
analyticsRouter.get('/teacher/quiz/:sessionId', requireAuth, requireTeacher, getQuizReport);
analyticsRouter.get('/teacher/student/:studentId', requireAuth, requireTeacher, getStudentPerformance);
analyticsRouter.get('/teacher/export/:type/:id', requireAuth, requireTeacher, exportCSV);

// --- Student Analytics & History Routes ---
analyticsRouter.get('/student/dashboard', requireAuth, requireStudent, getStudentDashboard);
analyticsRouter.get('/student/history', requireAuth, requireStudent, getStudentHistory);
analyticsRouter.get('/student/history/:sessionId', requireAuth, requireStudent, getStudentSessionDetail);
