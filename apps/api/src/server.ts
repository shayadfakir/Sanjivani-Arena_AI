import express, { type Express, type Request, type Response, type NextFunction } from 'express';
import http from 'http';
import cors from 'cors';
import helmet from 'helmet';
import { Server as SocketIOServer } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents, ServerEnv } from '@classquiz/shared';
import { healthRouter } from './routes/health.js';
import { authRouter } from './routes/auth.js';
import { quizRouter } from './routes/quiz.js';
import { sessionRouter } from './routes/session.js';
import { analyticsRouter } from './routes/analytics.js';
import { mongoSanitize } from './middleware/security.js';
import { initSocket } from './socket/index.js';
import { logger } from './config/logger.js';

export interface AppInstance {
  app: Express;
  httpServer: http.Server;
  io: SocketIOServer<ClientToServerEvents, ServerToClientEvents>;
}

export function createApp(env: ServerEnv): AppInstance {
  const app = express();
  const httpServer = http.createServer(app);

  const configuredOrigins = env.CLIENT_URL
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  const allowedOrigins = Array.from(
    new Set([...configuredOrigins, 'http://localhost:5173', 'http://127.0.0.1:5173'])
  );

  // Security Middlewares
  app.use(
    helmet({
      contentSecurityPolicy: false, // Managed by frontend hosting
    })
  );

  app.use(
    cors({
      origin: allowedOrigins,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(mongoSanitize);

  // Socket.IO Setup
  const io = new SocketIOServer<ClientToServerEvents, ServerToClientEvents>(httpServer, {
    cors: {
      origin: allowedOrigins,
      methods: ['GET', 'POST'],
      credentials: true,
    },
    pingInterval: 10000,
    pingTimeout: 5000,
    maxHttpBufferSize: 1e6, // 1MB
  });

  // Initialize WebSockets
  initSocket(io as any);

  // Attach Routes
  app.use('/api', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/quizzes', quizRouter);
  app.use('/api/sessions', sessionRouter);
  app.use('/api/analytics', analyticsRouter);

  // 404 Handler
  app.use((req: Request, res: Response) => {
    res.status(404).json({
      error: 'Not Found',
      message: `Endpoint ${req.method} ${req.originalUrl} not found`,
    });
  });

  // Centralized Error Handler
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    logger.error('Unhandled request error:', { error: err.message, stack: err.stack });

    // Handle MongoDB duplicate key collision safely
    if (err.code === 11000) {
      res.status(409).json({
        error: 'Conflict',
        message: 'A resource with this identifier already exists',
      });
      return;
    }

    res.status(err.status || 500).json({
      error: err.name || 'Internal Server Error',
      message: env.NODE_ENV === 'production' ? 'An unexpected error occurred' : err.message,
    });
  });

  return { app, httpServer, io };
}
