import { apiRequest } from './client';
import type { LiveSession, LiveSessionSettings } from '@classquiz/shared';

export interface CreateSessionResponse {
  session: LiveSession;
  roomCode: string;
  displayToken: string;
}

export interface GetSessionResponse {
  session: LiveSession & {
    participants: Array<{
      studentId: string;
      displayName: string;
      joinedAt: string;
      isOnline: boolean;
      totalScore: number;
      totalCoins: number;
      streak: number;
    }>;
  };
}

export interface GetSessionByCodeResponse {
  session: {
    id: string;
    roomCode: string;
    quizTitle: string;
    state: string;
    totalQuestions: number;
    participantsCount: number;
    activeParticipantsCount: number;
    maxParticipants: number;
  };
}

export async function createLiveSession(
  quizId: string,
  settings?: Partial<LiveSessionSettings>
): Promise<CreateSessionResponse> {
  return apiRequest<CreateSessionResponse>('/api/sessions', {
    method: 'POST',
    body: JSON.stringify({ quizId, settings }),
  });
}

export async function fetchLiveSession(sessionId: string): Promise<GetSessionResponse> {
  return apiRequest<GetSessionResponse>(`/api/sessions/${sessionId}`);
}

export async function fetchLiveSessionForProjector(
  sessionId: string,
  token?: string
): Promise<GetSessionResponse> {
  return apiRequest<GetSessionResponse>(
    `/api/sessions/${sessionId}/projector${token ? `?token=${encodeURIComponent(token)}` : ''}`
  );
}

export async function fetchSessionByRoomCode(roomCode: string): Promise<GetSessionByCodeResponse> {
  return apiRequest<GetSessionByCodeResponse>(
    `/api/sessions/code/${roomCode.toUpperCase().trim()}`
  );
}

export async function cancelLiveSession(sessionId: string): Promise<{ message: string; sessionId: string }> {
  return apiRequest<{ message: string; sessionId: string }>(
    `/api/sessions/${sessionId}/cancel`,
    {
      method: 'POST',
    }
  );
}
