import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { redisClient } from '../db/redis';

const localHits = new Map<string, { count: number; expiresAt: number }>();

function clientKey(req: Request): string {
  const ctx = req.authContext;
  if (ctx?.mode === 'user' && ctx.userId) return `user:${ctx.userId}`;
  if (ctx?.mode === 'guest' && ctx.guestTokenHash) return `guest:${ctx.guestTokenHash}`;
  const ip = req.ip ?? req.socket.remoteAddress ?? 'unknown';
  return `ip:${ip}`;
}

function localIncrement(key: string, windowMs: number): number {
  const now = Date.now();
  const entry = localHits.get(key);
  if (!entry || entry.expiresAt <= now) {
    localHits.set(key, { count: 1, expiresAt: now + windowMs });
    return 1;
  }
  entry.count += 1;
  return entry.count;
}

export function rateLimit(windowMs = env.RATE_LIMIT_WINDOW_MS, max = env.RATE_LIMIT_MAX_REQUESTS) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const key = clientKey(req);
    const windowSeconds = Math.ceil(windowMs / 1000);
    const redisKey = `ratelimit:${key}`;

    let count: number;
    try {
      if (!redisClient.isOpen) throw new Error('redis not connected');
      count = await redisClient.incr(redisKey);
      if (count === 1) {
        await redisClient.expire(redisKey, windowSeconds);
      }
    } catch {
      count = localIncrement(key, windowMs);
    }

    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, max - count)));

    if (count > max) {
      res.setHeader('Retry-After', String(windowSeconds));
      res.status(429).json({ error: 'Too many requests' });
      return;
    }

    next();
  };
}
