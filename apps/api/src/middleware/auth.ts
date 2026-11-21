import type { Request, Response, NextFunction } from 'express';
import type { JwtPayload, ProjectorTokenPayload } from '@classquiz/shared';
import { verifyAccessToken, verifyDisplayToken } from '../utils/tokens.js';

export interface AuthenticatedRequest extends Request {
  user?: JwtPayload;
  projector?: ProjectorTokenPayload;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Authentication token required',
    });
    return;
  }

  const token = authHeader.split(' ')[1];

  try {
    const payload = verifyAccessToken(token);
    req.user = payload;
    next();
  } catch (error: any) {
    res.status(401).json({
      error: 'Unauthorized',
      message: error.name === 'TokenExpiredError' ? 'Token expired' : 'Invalid token',
    });
  }
}

export function requireTeacher(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (req.user?.role !== 'teacher') {
      res.status(403).json({
        error: 'Forbidden',
        message: 'Teacher privileges required for this action',
      });
      return;
    }
    next();
  });
}

export function requireStudent(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (req.user?.role !== 'student') {
      res.status(403).json({
        error: 'Forbidden',
        message: 'Student privileges required for this action',
      });
      return;
    }
    next();
  });
}

export function requireProjectorOrTeacher(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : (req.query.token as string);

  if (!token) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Display or Teacher token required',
    });
    return;
  }

  // First try verifying as a projector display token
  try {
    const displayPayload = verifyDisplayToken(token);
    req.projector = displayPayload;
    return next();
  } catch {
    // If not projector token, try verifying as teacher JWT
    try {
      const teacherPayload = verifyAccessToken(token);
      if (teacherPayload.role === 'teacher') {
        req.user = teacherPayload;
        return next();
      }
    } catch {
      // Both failed
    }
  }

  res.status(401).json({
    error: 'Unauthorized',
    message: 'Invalid or expired display authorization token',
  });
}
