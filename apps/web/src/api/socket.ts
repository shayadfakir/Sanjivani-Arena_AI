import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@classquiz/shared';
import { env } from '../config/env';

export type TypedSocketClient = Socket<ServerToClientEvents, ClientToServerEvents>;

export function createQuizSocket(token: string): TypedSocketClient {
  return io(env.VITE_SOCKET_URL || env.VITE_API_URL, {
    auth: {
      token,
    },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 15,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
  });
}
