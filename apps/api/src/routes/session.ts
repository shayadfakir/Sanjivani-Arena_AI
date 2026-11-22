import { Router } from 'express';
import {
  createSession,
  getSession,
  getSessionByCode,
  cancelSession,
  getSessionResults,
  exportSessionCSV,
} from '../controllers/session.controller.js';
import {
  requireAuth,
  requireTeacher,
  requireProjectorOrTeacher,
} from '../middleware/auth.js';

export const sessionRouter = Router();

// Create new live session (Teacher only)
sessionRouter.post('/', requireAuth, requireTeacher, createSession);

// Get session by room code (authenticated student/teacher)
sessionRouter.get('/code/:roomCode', requireAuth, getSessionByCode);

// Get session details (Projector or Teacher with auth/display token)
sessionRouter.get('/:id/projector', requireProjectorOrTeacher, getSession);

// Get session details (Authenticated user)
sessionRouter.get('/:id', requireAuth, getSession);

// Teacher Analytics & Question Breakdown Report
sessionRouter.get('/:id/results', requireAuth, requireTeacher, getSessionResults);

// Export Session Results to CSV
sessionRouter.get('/:id/export/csv', requireAuth, requireTeacher, exportSessionCSV);

// Cancel/Abort session (Teacher only)
sessionRouter.post('/:id/cancel', requireAuth, requireTeacher, cancelSession);
