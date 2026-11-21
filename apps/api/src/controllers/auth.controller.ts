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
