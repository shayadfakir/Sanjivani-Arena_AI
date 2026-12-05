import { Router } from 'express';
import {
  register,
  login,
  refresh,
  logout,
  getMe,
  updateProfile,
  changePassword,
  forgotPassword,
} from '../controllers/auth.controller.js';
import { validateBody } from '../middleware/validate.js';
import { requireAuth, requireTeacher, requireStudent } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/security.js';
import { RegisterSchema, LoginSchema, RefreshTokenSchema } from '@classquiz/shared';

export const authRouter = Router();

authRouter.post('/register', authRateLimiter, validateBody(RegisterSchema), register);
authRouter.post('/login', authRateLimiter, validateBody(LoginSchema), login);
authRouter.post('/refresh', validateBody(RefreshTokenSchema), refresh);
authRouter.post('/logout', logout);
authRouter.get('/me', requireAuth, getMe);
authRouter.put('/profile', requireAuth, updateProfile);
authRouter.put('/password', requireAuth, changePassword);
authRouter.post('/forgot-password', authRateLimiter, forgotPassword);

// Test routes for role authorization testing
if (process.env.NODE_ENV === 'test') {
  authRouter.get('/test-teacher', requireTeacher, (_req, res) => {
    res.json({ message: 'Teacher access granted' });
  });

  authRouter.get('/test-student', requireStudent, (_req, res) => {
    res.json({ message: 'Student access granted' });
  });
}
