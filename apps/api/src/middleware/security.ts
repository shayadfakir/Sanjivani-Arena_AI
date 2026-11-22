import type { Request, Response, NextFunction } from 'express';
import { logger } from '../config/logger.js';

interface RateLimitRecord {
  count: number;
  resetAt: number;
}

/**
 * In-memory sliding-window rate limiter for high-performance protection
 * on single-node or free-tier deployments without requiring Redis.
 */
export function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  message?: string;
  keyGenerator?: (req: Request) => string;
}) {
  const {
    windowMs,
    maxRequests,
    message = 'Too many requests, please try again later.',
    keyGenerator = (req: Request) => {
      const forwarded = req.headers['x-forwarded-for'];
      if (typeof forwarded === 'string') {
        return forwarded.split(',')[0].trim();
      }
      return req.ip || req.socket.remoteAddress || 'unknown-ip';
    },
  } = options;

  const hits = new Map<string, RateLimitRecord>();

  // Periodic cleanup of expired entries every 2 minutes
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, record] of hits.entries()) {
      if (now > record.resetAt) {
        hits.delete(key);
      }
    }
  }, 2 * 60 * 1000);

  // Unref timer so it doesn't hold open test runs
  if (cleanupTimer.unref) {
    cleanupTimer.unref();
  }

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = keyGenerator(req);
    const now = Date.now();
    const record = hits.get(key);

    if (!record || now > record.resetAt) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      res.setHeader('X-RateLimit-Limit', maxRequests);
      res.setHeader('X-RateLimit-Remaining', maxRequests - 1);
      return next();
    }

    if (record.count >= maxRequests) {
      const retryAfterSeconds = Math.ceil((record.resetAt - now) / 1000);
      res.setHeader('X-RateLimit-Limit', maxRequests);
      res.setHeader('X-RateLimit-Remaining', 0);
      res.setHeader('Retry-After', retryAfterSeconds);
      logger.warn(`Rate limit exceeded for IP: ${key} on ${req.method} ${req.originalUrl}`);
      res.status(429).json({
        error: 'Too Many Requests',
        message,
        retryAfterSeconds,
      });
      return;
    }

    record.count += 1;
    res.setHeader('X-RateLimit-Limit', maxRequests);
    res.setHeader('X-RateLimit-Remaining', maxRequests - record.count);
    next();
  };
}

/**
 * Strict rate limiter for Authentication endpoints (Login, Register)
 * Prevents credential brute forcing and account enumeration.
 */
export const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 20, // 20 attempts per 15 minutes
  message: 'Too many authentication attempts. Please try again after 15 minutes.',
});

/**
 * General API rate limiter for REST routes
 */
export const apiRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 600, // 600 requests per 15 minutes
  message: 'API rate limit exceeded. Please slow down your requests.',
});

/**
 * Deep sanitization of objects to prevent NoSQL query operator injection ($gt, $where, etc.)
 */
function sanitizeObject(obj: any): any {
  if (obj === null || typeof obj !== 'object') {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(sanitizeObject);
  }

  const cleaned: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    // Prohibit keys starting with $ or containing a period
    if (key.startsWith('$') || key.includes('.')) {
      logger.warn(`NoSQL injection attempt blocked: illegal key "${key}"`);
      continue;
    }
    cleaned[key] = sanitizeObject(value);
  }
  return cleaned;
}

/**
 * Middleware: NoSQL Injection Sanitizer
 */
export function mongoSanitize(req: Request, _res: Response, next: NextFunction): void {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeObject(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeObject(req.query);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizeObject(req.params);
  }
  next();
}

/**
 * Mass-assignment protection middleware:
 * Whitelists allowed body fields on sensitive endpoints
 */
export function whitelistBodyFields(allowedFields: string[]) {
  const allowedSet = new Set(allowedFields);
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
      const sanitized: Record<string, any> = {};
      for (const key of Object.keys(req.body)) {
        if (allowedSet.has(key)) {
          sanitized[key] = req.body[key];
        }
      }
      req.body = sanitized;
    }
    next();
  };
}
