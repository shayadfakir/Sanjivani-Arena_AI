import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { createApp } from './server.js';

// Connect to MongoDB
try {
  const conn = await connectDatabase(env.MONGODB_URI);
  logger.info(`📦 MongoDB Active Database: ${conn.connection.name}`);
} catch (err: any) {
  logger.error('Database connection failed, starting server in offline mode:', { error: err.message });
}

const { httpServer } = createApp(env);

const server = httpServer.listen(env.PORT, env.HOST, () => {
  logger.info(`🚀 ClassQuiz API Server running on http://${env.HOST}:${env.PORT} [${env.NODE_ENV}]`);
  logger.info(`📡 Client Origin allowed: ${env.CLIENT_URL}`);
});

// Graceful shutdown handling
const shutdown = async (signal: string) => {
  logger.info(`Received ${signal}. Gracefully closing server...`);
  await disconnectDatabase();
  server.close(() => {
    logger.info('HTTP server closed. Exiting process.');
    process.exit(0);
  });

  setTimeout(() => {
    logger.error('Could not close connections in time, forcefully shutting down');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', { promise, reason });
});

process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception thrown:', { error: error.message, stack: error.stack });
  process.exit(1);
});
