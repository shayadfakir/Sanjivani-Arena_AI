export type UserRole = 'teacher' | 'student';

export interface UserDTO {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface AuthResponse {
  user: UserDTO;
  tokens: AuthTokens;
}

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  name: string;
  prn?: string;
  isGuest?: boolean;
  sessionId?: string;
  iat?: number;
  exp?: number;
}

export interface ProjectorTokenPayload {
  sessionId: string;
  role: 'projector';
  createdAt: number;
}
