import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { requireSession } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';
import { query } from '../db/pool';
import { normalizeWorkspaceSlug, scopeFromAuthContext } from '../services/workspaceAccess';

export const workspacesRouter = Router();

workspacesRouter.use(requireSession);

const createWorkspaceSchema = z.object({
  name: z.string().trim().min(1).max(120),
  /** Optional: derived from the name when omitted. */
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/)
    .optional(),
  icon: z.string().trim().max(16).optional(),
  isPersonal: z.boolean().optional().default(true),
});

function getScope(req: Request) {
  const scope = scopeFromAuthContext(req.authContext);
  if (!scope) {
    throw new HttpError(401, 'Unauthorized');
  }
  return scope;
}

workspacesRouter.get(
  '/',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const scope = getScope(req);
      const params: unknown[] = [];
      const ownerValue = scope.mode === 'guest' ? scope.guestSessionId : scope.userId;
      params.push(ownerValue);
      const ownerClause =
        scope.mode === 'guest' ? 'guest_session_id = $1' : 'owner_id = $1';

      const result = await query(
        `SELECT id, name, slug, icon, owner_id, guest_session_id, is_personal, created_at, updated_at
         FROM workspaces
         WHERE ${ownerClause}
         ORDER BY created_at ASC`,
        params,
      );
      res.status(200).json({ workspaces: result.rows });
    } catch (err) {
      next(err);
    }
  },
);

workspacesRouter.post(
  '/',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const scope = getScope(req);
      const input = createWorkspaceSchema.parse(req.body);

      const ownerColumn = scope.mode === 'guest' ? 'guest_session_id' : 'owner_id';
      const ownerValue = scope.mode === 'guest' ? scope.guestSessionId : scope.userId;
      // 72 leaves room for the "-2".."-50" suffix appended below.
      const baseSlug = normalizeWorkspaceSlug(input.slug ?? input.name).slice(0, 72);

      // Same-name workspaces are a normal flow, so fall back to a numeric suffix.
      let normalizedSlug = baseSlug;
      let slugFree = false;
      for (let attempt = 1; attempt <= 50; attempt++) {
        normalizedSlug =
          attempt === 1 ? baseSlug : `${baseSlug}-${attempt}`;
        const conflict = await query<{ id: string }>(
          `SELECT id FROM workspaces WHERE slug = $1 AND ${ownerColumn} = $2`,
          [normalizedSlug, ownerValue],
        );
        if (!conflict.rows[0]) {
          slugFree = true;
          break;
        }
      }
      if (!slugFree) {
        throw new HttpError(409, 'Could not find a unique slug for this workspace');
      }

      const result = await query(
        `INSERT INTO workspaces (name, slug, icon, is_personal, ${ownerColumn})
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, name, slug, icon, owner_id, guest_session_id, is_personal, created_at, updated_at`,
        [input.name, normalizedSlug, input.icon ?? '📝', input.isPersonal, ownerValue],
      );

      if (scope.mode === 'guest' && result.rows[0]) {
        await query(
          `UPDATE guest_sessions
             SET workspace_id = $1
           WHERE id = $2 AND workspace_id IS NULL`,
          [result.rows[0].id, ownerValue],
        );
      }

      res.status(201).json({ workspace: result.rows[0] });
    } catch (err) {
      next(err);
    }
  },
);
