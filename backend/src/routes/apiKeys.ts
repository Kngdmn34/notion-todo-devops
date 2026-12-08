import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import crypto from 'node:crypto';
import { requireAuth } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';
import { query } from '../db/pool';

export const apiKeysRouter = Router();

apiKeysRouter.use(requireAuth);

const createApiKeySchema = z.object({
  name: z.string().trim().min(1).max(80),
  scopes: z.array(z.enum(['read', 'write', 'admin'])).default(['read']),
  expiresInDays: z.coerce.number().int().positive().max(365).optional(),
});

function generateApiKey(): string {
  return `ntk_${crypto.randomBytes(24).toString('hex')}`;
}

function hashKey(key: string): string {
  return crypto.createHash('sha256').update(key).digest('hex');
}

/** GET /api/v1/api-keys — list the current user's API keys (hashes only, no plaintext). */
apiKeysRouter.get(
  '/',
  async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = (res as Response & { locals?: { userId?: string } })
        .locals?.userId;
      const result = await query(
        `SELECT id, name, scopes, last_used_at, expires_at, created_at
         FROM api_keys
         WHERE user_id = $1
         ORDER BY created_at DESC`,
        [userId],
      );
      res.status(200).json({ apiKeys: result.rows });
    } catch (err) {
      next(err);
    }
  },
);

/** POST /api/v1/api-keys — create a new API key (plaintext returned once). */
apiKeysRouter.post(
  '/',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = (res as Response & { locals?: { userId?: string } })
        .locals?.userId;
      const { name, scopes, expiresInDays } = createApiKeySchema.parse(req.body);

      const plainKey = generateApiKey();
      const keyHash = hashKey(plainKey);
      const expiresAt = expiresInDays
        ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000).toISOString()
        : null;

      const result = await query(
        `INSERT INTO api_keys (name, key_hash, user_id, scopes, expires_at)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, name, scopes, expires_at, created_at`,
        [name, keyHash, userId, scopes, expiresAt],
      );

      res.status(201).json({
        apiKey: result.rows[0],
        // Plaintext shown only once — client must copy it now.
        plainKey,
      });
    } catch (err) {
      next(err);
    }
  },
);

/** DELETE /api/v1/api-keys/:id — revoke an API key. */
apiKeysRouter.delete(
  '/:id',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = (res as Response & { locals?: { userId?: string } })
        .locals?.userId;
      const { id } = z.object({ id: z.string().uuid() }).parse(req.params);

      const result = await query(
        `DELETE FROM api_keys WHERE id = $1 AND user_id = $2 RETURNING id`,
        [id, userId],
      );

      if (result.rowCount === 0) {
        throw new HttpError(404, 'API key not found');
      }

      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },
);