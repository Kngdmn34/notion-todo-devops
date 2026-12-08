import { Router, type NextFunction, type Request, type Response } from 'express';
import crypto from 'node:crypto';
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

const shareWorkspaceSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  permission: z.enum(['view', 'comment', 'edit', 'admin']).default('view'),
});

const revokeShareSchema = z.object({
  shareId: z.string().uuid(),
});

function getScope(req: Request) {
  const scope = scopeFromAuthContext(req.authContext);
  if (!scope) {
    throw new HttpError(401, 'Unauthorized');
  }
  return scope;
}

/** Verify the current session owns the given workspace (must be owner, not just shared). */
async function assertWorkspaceOwner(
  workspaceId: string,
  scope: ReturnType<typeof getScope>,
): Promise<void> {
  const ownerColumn = scope.mode === 'guest' ? 'guest_session_id' : 'owner_id';
  const ownerValue = scope.mode === 'guest' ? scope.guestSessionId : scope.userId;
  const result = await query<{ id: string }>(
    `SELECT id FROM workspaces WHERE id = $1 AND ${ownerColumn} = $2`,
    [workspaceId, ownerValue],
  );
  if (!result.rows[0]) {
    throw new HttpError(403, 'Only the workspace owner can share it');
  }
}

/** Resolve a user by email for sharing. */
async function resolveUserByEmail(email: string): Promise<string | null> {
  const result = await query<{ id: string }>(
    'SELECT id FROM users WHERE LOWER(email) = $1',
    [email],
  );
  return result.rows[0]?.id ?? null;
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

/** GET /workspaces/:id/shares — list shares for a workspace (owner only). */
workspacesRouter.get(
  '/:workspaceId/shares',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const scope = getScope(req);
      const { workspaceId } = z.object({ workspaceId: z.string().uuid() }).parse(
        req.params,
      );

      await assertWorkspaceOwner(workspaceId, scope);

      const result = await query(
        `SELECT id, shared_with_user_id, shared_with_guest_session, permission,
                share_token, granted_by_user_id, expires_at, created_at
         FROM workspace_shares
         WHERE workspace_id = $1
         ORDER BY created_at DESC`,
        [workspaceId],
      );
      res.status(200).json({ shares: result.rows });
    } catch (err) {
      next(err);
    }
  },
);

/** POST /workspaces/:id/shares — share a workspace with a user (owner only). */
workspacesRouter.post(
  '/:workspaceId/shares',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const scope = getScope(req);
      const { workspaceId } = z.object({ workspaceId: z.string().uuid() }).parse(
        req.params,
      );
      const input = shareWorkspaceSchema.parse(req.body);

      await assertWorkspaceOwner(workspaceId, scope);

      const sharedWithUserId = await resolveUserByEmail(input.email);
      if (!sharedWithUserId) {
        throw new HttpError(404, 'User not found');
      }
      if (sharedWithUserId === scope.userId) {
        throw new HttpError(400, 'Cannot share a workspace with yourself');
      }

      const shareToken = crypto.randomBytes(16).toString('hex');
      const result = await query(
        `INSERT INTO workspace_shares (
           workspace_id, shared_with_user_id, permission, share_token, granted_by_user_id
         )
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, workspace_id, shared_with_user_id, permission, share_token, created_at`,
        [workspaceId, sharedWithUserId, input.permission, shareToken, scope.userId],
      );

      res.status(201).json({ share: result.rows[0] });
    } catch (err) {
      next(err);
    }
  },
);

/** DELETE /workspaces/:id/shares/:shareId — revoke a share (owner only). */
workspacesRouter.delete(
  '/:workspaceId/shares/:shareId',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const scope = getScope(req);
      const { workspaceId, shareId } = z
        .object({ workspaceId: z.string().uuid(), shareId: z.string().uuid() })
        .parse(req.params);

      await assertWorkspaceOwner(workspaceId, scope);

      const result = await query(
        `DELETE FROM workspace_shares
         WHERE id = $1 AND workspace_id = $2
         RETURNING id`,
        [shareId, workspaceId],
      );

      if (result.rowCount === 0) {
        throw new HttpError(404, 'Share not found');
      }

      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },
);

