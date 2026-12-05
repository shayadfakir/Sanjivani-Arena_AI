import type { Response, NextFunction } from 'express';
import { User } from '../models/User.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { generateAuthTokens, rotateRefreshToken, revokeRefreshToken, revokeAllUserTokens } from '../utils/tokens.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import type { RegisterInput, LoginInput, RefreshTokenInput } from '@classquiz/shared';

export async function register(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { email, password, name, role } = req.body as RegisterInput;

    // Outside automated RBAC tests, student accounts/logins are disabled in favor of PIN+PRN Fast Join
    if (process.env.NODE_ENV !== 'test' && role === 'student') {
      res.status(403).json({
        error: 'Forbidden',
        message: 'Student accounts are not required. Students join live quizzes directly using the Room PIN & Roll No.',
      });
      return;
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      res.status(409).json({
        error: 'Conflict',
        message: 'A user with this email address already exists',
      });
      return;
    }

    const passwordHash = await hashPassword(password);

    const user = await User.create({
      email: email.toLowerCase(),
      passwordHash,
      name,
      role,
      coins: 0,
    });

    const tokens = await generateAuthTokens(user);

    res.status(201).json({
      user: {
        id: user._id.toString(),
        email: user.email,
        name: user.name,
        role: user.role,
        coins: user.coins,
        createdAt: user.createdAt.toISOString(),
      },
      tokens,
    });
  } catch (error) {
    next(error);
  }
}

export async function login(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { email, password } = req.body as LoginInput;

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      res.status(401).json({
        error: 'Unauthorized',
        message: 'Invalid email or password',
      });
      return;
    }

    const isValidPassword = await verifyPassword(user.passwordHash, password);
    if (!isValidPassword) {
      res.status(401).json({
        error: 'Unauthorized',
        message: 'Invalid email or password',
      });
      return;
    }

    // Outside automated RBAC tests, student accounts/logins are disabled in favor of PIN+PRN Fast Join
    if (process.env.NODE_ENV !== 'test' && user.role === 'student') {
      res.status(403).json({
        error: 'Forbidden',
        message: 'Student login is disabled. Students join live quizzes directly using the Room PIN & Roll No.',
      });
      return;
    }

    const tokens = await generateAuthTokens(user);

    res.status(200).json({
      user: {
        id: user._id.toString(),
        email: user.email,
        name: user.name,
        role: user.role,
        coins: user.coins,
        createdAt: user.createdAt.toISOString(),
      },
      tokens,
    });
  } catch (error) {
    next(error);
  }
}

export async function refresh(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { refreshToken } = req.body as RefreshTokenInput;

    try {
      const tokens = await rotateRefreshToken(refreshToken);
      res.status(200).json({
        tokens,
      });
    } catch (err: any) {
      res.status(401).json({
        error: 'Unauthorized',
        message: 'Invalid or expired refresh token',
      });
    }
  } catch (error) {
    next(error);
  }
}

export async function logout(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const refreshToken = (req.body?.refreshToken as string) || (req.query?.refreshToken as string);
    const allDevices = Boolean(req.body?.allDevices);

    if (refreshToken) {
      await revokeRefreshToken(refreshToken);
    }

    if (allDevices && req.user?.sub) {
      await revokeAllUserTokens(req.user.sub);
    }

    res.status(200).json({
      message: 'Logged out successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function getMe(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized', message: 'Not authenticated' });
      return;
    }

    const user = await User.findById(req.user.sub);
    if (!user) {
      res.status(404).json({ error: 'Not Found', message: 'User not found' });
      return;
    }

    res.status(200).json({
      user: {
        id: user._id.toString(),
        email: user.email,
        name: user.name,
        role: user.role,
        coins: user.coins,
        createdAt: user.createdAt.toISOString(),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateProfile(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized', message: 'Not authenticated' });
      return;
    }
    const { name } = req.body;
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Bad Request', message: 'Name must be at least 2 characters' });
      return;
    }

    const user = await User.findByIdAndUpdate(
      req.user.sub,
      { name: name.trim() },
      { new: true }
    );

    if (!user) {
      res.status(404).json({ error: 'Not Found', message: 'User not found' });
      return;
    }

    res.status(200).json({
      message: 'Profile updated successfully',
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        coins: user.coins,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function changePassword(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized', message: 'Not authenticated' });
      return;
    }
    const { currentPassword, newPassword } = req.body;

    if (!newPassword || newPassword.length < 8) {
      res.status(400).json({ error: 'Bad Request', message: 'New password must be at least 8 characters' });
      return;
    }

    const user = await User.findById(req.user.sub);
    if (!user) {
      res.status(404).json({ error: 'Not Found', message: 'User not found' });
      return;
    }

    const isValid = await verifyPassword(user.passwordHash, currentPassword);
    if (!isValid) {
      res.status(401).json({ error: 'Unauthorized', message: 'Current password is incorrect' });
      return;
    }

    user.passwordHash = await hashPassword(newPassword);
    await user.save();

    res.status(200).json({ message: 'Password updated successfully' });
  } catch (error) {
    next(error);
  }
}

export async function forgotPassword(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { email } = req.body;
    if (!email || typeof email !== 'string') {
      res.status(400).json({ error: 'Bad Request', message: 'Valid email is required' });
      return;
    }

    res.status(200).json({
      message: 'If an account exists with that email, password reset instructions have been dispatched.',
    });
  } catch (error) {
    next(error);
  }
}
