import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { query } from '../db/pool';

export interface AuthContext {
  mode: 'user' | 'guest' | 'anonymous';
  userId?: string;
  bearerToken?: string;
  guestTokenHash?: string;
  /** Set by requireSession after validating the guest token against the DB. */
  guestSessionId?: string;
}

declare global {
  namespace Express {
    interface Request {
      authContext?: AuthContext;
    }
  }
}

export function hashGuestToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function attachAuthContext(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.header('authorization');
  const guestToken = req.header('x-guest-token');

  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    try {
      const decoded = jwt.verify(token, env.JWT_SECRET) as { userId: string };
      req.authContext = {
        mode: 'user',
        userId: decoded.userId,
        bearerToken: token,
      };
    } catch {
      if (token.length > 0) {
        req.authContext = {
          mode: 'guest',
          guestTokenHash: hashGuestToken(token),
        };
      } else {
        req.authContext = { mode: 'anonymous' };
      }
    }
  } else if (guestToken && guestToken.trim().length > 0) {
    req.authContext = {
      mode: 'guest',
      guestTokenHash: hashGuestToken(guestToken.trim()),
    };
  } else {
    req.authContext = {
      mode: 'anonymous',
    };
  }

  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (req.authContext?.mode === 'user') {
    next();
  } else {
    res.status(401).json({ error: 'Unauthorized' });
  }
}

export async function requireSession(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const ctx = req.authContext;

  if (!ctx || ctx.mode === 'anonymous') {
    res.status(401).json({ error: 'Unauthorized', message: 'A guest session token (X-Guest-Token) or a Bearer JWT is required.' });
    return;
  }

  if (ctx.mode === 'user') {
    next();
    return;
  }

  try {
    const tokenHash = ctx.guestTokenHash as string;
    const result = await query<{ id: string }>(
      `UPDATE guest_sessions
         SET last_seen_at = NOW()
       WHERE token_hash = $1 AND expires_at > NOW()
       RETURNING id`,
      [tokenHash],
    );
    const session = result.rows[0];
    if (!session) {
      res.status(401).json({ error: 'Unauthorized', message: 'Guest session not found or expired.' });
      return;
    }
    ctx.guestSessionId = session.id;
    next();
  } catch (err) {
    next(err);
  }
}
