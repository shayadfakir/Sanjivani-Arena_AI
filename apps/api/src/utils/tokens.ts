import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import type { IUser } from '../models/User.js';
import { User } from '../models/User.js';
import { RefreshToken } from '../models/RefreshToken.js';
import type { AuthTokens, JwtPayload, ProjectorTokenPayload } from '@classquiz/shared';
import { env } from '../config/env.js';

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function generateAuthTokens(user: IUser): Promise<AuthTokens> {
  const payload: JwtPayload = {
    sub: user._id.toString(),
    email: user.email,
    role: user.role,
    name: user.name,
  };

  const accessToken = jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as any,
  });

  const rawRefreshToken = crypto.randomBytes(40).toString('hex');
  const tokenHash = hashToken(rawRefreshToken);

  // 7 days expiration for refresh token
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await RefreshToken.create({
    tokenHash,
    userId: user._id,
    expiresAt,
  });

  return {
    accessToken,
    refreshToken: rawRefreshToken,
    expiresIn: 86400, // 1 day
  };
}

export async function rotateRefreshToken(rawOldToken: string): Promise<AuthTokens> {
  const oldHash = hashToken(rawOldToken);
  const tokenDoc = await RefreshToken.findOne({ tokenHash: oldHash });

  if (!tokenDoc || tokenDoc.revokedAt || tokenDoc.expiresAt < new Date()) {
    throw new Error('INVALID_REFRESH_TOKEN');
  }

  // Atomically invalidate old token
  await RefreshToken.deleteOne({ _id: tokenDoc._id });

  const user = await User.findById(tokenDoc.userId);
  if (!user) {
    throw new Error('USER_NOT_FOUND');
  }

  return generateAuthTokens(user);
}

export async function revokeRefreshToken(rawToken: string): Promise<boolean> {
  const tokenHash = hashToken(rawToken);
  const result = await RefreshToken.deleteOne({ tokenHash });
  return (result.deletedCount ?? 0) > 0;
}

export async function revokeAllUserTokens(userId: string): Promise<void> {
  await RefreshToken.deleteMany({ userId });
}

export function generateDisplayToken(sessionId: string): string {
  const payload: ProjectorTokenPayload = {
    sessionId,
    role: 'projector',
    createdAt: Date.now(),
  };

  return jwt.sign(payload, env.PROJECTOR_SECRET, {
    expiresIn: '24h',
  });
}

export function generateRoomCode(): string {
  const charset = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code = '';
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) {
    code += charset[bytes[i] % charset.length];
  }
  return code;
}

export function generateGuestStudentToken(input: {
  studentId: string;
  name: string;
  prn?: string;
  sessionId: string;
}): string {
  const payload: JwtPayload = {
    sub: input.studentId,
    email: `guest_${input.studentId}@classquiz.local`,
    role: 'student',
    name: input.name,
    prn: input.prn || '',
    isGuest: true,
    sessionId: input.sessionId,
  };

  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: '12h',
  });
}

export function verifyAccessToken(token: string): JwtPayload {
  return jwt.verify(token, env.JWT_SECRET) as JwtPayload;
}

export function verifyDisplayToken(token: string): ProjectorTokenPayload {
  return jwt.verify(token, env.PROJECTOR_SECRET) as ProjectorTokenPayload;
}
