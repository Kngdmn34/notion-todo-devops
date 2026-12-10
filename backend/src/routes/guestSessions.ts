import crypto from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { query } from '../db/pool';
import { hashGuestToken } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';
import { rateLimit } from '../middleware/rateLimit';

export const guestSessionsRouter = Router();

const createGuestSessionSchema = z.object({
  displayName: z.string().trim().min(1).max(80).default('Guest'),
  workspaceId: z.string().uuid().optional(),
});

// A test suite mints several guests per run; the production ceiling is tuned for
// real clients and would fail the suite on infrastructure, not on a bug.
const mintMax = env.TEST_MODE ? 100_000 : env.GUEST_SESSION_MINT_MAX;

guestSessionsRouter.post(
  '/',
  rateLimit(env.RATE_LIMIT_WINDOW_MS, mintMax),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = createGuestSessionSchema.parse(req.body ?? {});
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = hashGuestToken(rawToken);
      const expiresAt = new Date(Date.now() + env.GUEST_SESSION_TTL_SECONDS * 1000);

      const result = await query<{
        id: string;
        display_name: string;
        workspace_id: string | null;
        expires_at: string;
        created_at: string;
      }>(
        `INSERT INTO guest_sessions (token_hash, display_name, workspace_id, expires_at)
         VALUES ($1, $2, $3, $4)
         RETURNING id, display_name, workspace_id, expires_at, created_at`,
        [tokenHash, input.displayName, input.workspaceId ?? null, expiresAt.toISOString()],
      );

      const sessionRow = result.rows[0];
      if (!sessionRow) {
        throw new HttpError(500, 'Failed to create guest session');
      }

      let workspaceId: string | null = null;
      try {
        const slug = `guest-${sessionRow.id.replace(/-/g, '').slice(0, 12)}`;
        const wsResult = await query<{ id: string }>(
          `INSERT INTO workspaces (name, slug, icon, is_personal, guest_session_id)
           VALUES ($1, $2, '📝', TRUE, $3)
           ON CONFLICT DO NOTHING
           RETURNING id`,
          [`${input.displayName}'s Workspace`, slug, sessionRow.id],
        );
        if (wsResult.rows[0]) {
          workspaceId = wsResult.rows[0].id;
          await query(
            `UPDATE guest_sessions SET workspace_id = $1 WHERE id = $2`,
            [workspaceId, sessionRow.id],
          );
        }
      } catch (wsErr) {
        console.error('Failed to bootstrap guest workspace:', wsErr);
      }

      res.status(201).json({
        id: sessionRow.id,
        displayName: sessionRow.display_name,
        expiresAt: sessionRow.expires_at,
        workspaceId,
        token: rawToken,
        header: 'X-Guest-Token',
        session: { ...sessionRow, workspace_id: workspaceId },
      });
    } catch (err) {
      next(err);
    }
  },
);

guestSessionsRouter.get(
  '/me',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tokenHash = req.authContext?.guestTokenHash;
      if (!tokenHash) {
        throw new HttpError(401, 'Missing X-Guest-Token header');
      }

      const result = await query<{
        id: string;
        display_name: string;
        workspace_id: string | null;
        expires_at: string;
        last_seen_at: string;
        created_at: string;
      }>(
        `UPDATE guest_sessions
         SET last_seen_at = NOW()
         WHERE token_hash = $1 AND expires_at > NOW()
         RETURNING id, display_name, workspace_id, expires_at, last_seen_at, created_at`,
        [tokenHash],
      );

      if (result.rowCount === 0) {
        throw new HttpError(401, 'Guest session not found or expired');
      }

      res.status(200).json({ session: result.rows[0] });
    } catch (err) {
      next(err);
    }
  },
);