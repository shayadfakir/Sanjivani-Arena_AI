import { Router } from 'express';
import {
  listQuizzes,
  createQuiz,
  getQuiz,
  updateQuiz,
  deleteQuiz,
  duplicateQuiz,
  scheduleQuiz,
  cancelSchedule,
  listScheduledQuizzes,
} from '../controllers/quiz.controller.js';
import { requireTeacher } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { CreateQuizSchema, UpdateQuizSchema, ScheduleQuizSchema } from '@classquiz/shared';

export const quizRouter = Router();

// All routes require teacher authentication
quizRouter.use(requireTeacher);

// Quiz listing and scheduled queries
quizRouter.get('/', listQuizzes);
quizRouter.get('/scheduled', listScheduledQuizzes);
quizRouter.post('/', validateBody(CreateQuizSchema), createQuiz);

// Single Quiz operations
quizRouter.get('/:id', getQuiz);
quizRouter.put('/:id', validateBody(UpdateQuizSchema), updateQuiz);
quizRouter.delete('/:id', deleteQuiz);

// Special Quiz actions
quizRouter.post('/:id/duplicate', duplicateQuiz);
quizRouter.post('/:id/schedule', validateBody(ScheduleQuizSchema), scheduleQuiz);
quizRouter.delete('/:id/schedule', cancelSchedule);
