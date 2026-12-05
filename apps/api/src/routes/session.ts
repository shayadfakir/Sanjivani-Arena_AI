import { Router } from 'express';
import {
  createSession,
  getSession,
  getSessionByCode,
  fastJoinSession,
  cancelSession,
  getSessionResults,
  exportSessionCSV,
  listSessions,
} from '../controllers/session.controller.js';
import {
  requireAuth,
  requireTeacher,
  requireProjectorOrTeacher,
} from '../middleware/auth.js';

export const sessionRouter = Router();

// Fast Join live session (Public - No registration/Argon2 overhead needed)
sessionRouter.post('/fast-join', fastJoinSession);

// Get session by room code (Public room inspection for mobile joining)
sessionRouter.get('/code/:roomCode', getSessionByCode);

// List sessions for teacher
sessionRouter.get('/', requireAuth, requireTeacher, listSessions);

// Create new live session (Teacher only)
sessionRouter.post('/', requireAuth, requireTeacher, createSession);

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
