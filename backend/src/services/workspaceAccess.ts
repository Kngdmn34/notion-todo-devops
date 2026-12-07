import { z } from 'zod';
import type { AuthContext } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';
import { query } from '../db/pool';

export interface WorkspaceScope {
  mode: 'user' | 'guest';
  userId?: string;
  guestSessionId?: string;
}

export function scopeFromAuthContext(ctx: AuthContext | undefined): WorkspaceScope | null {
  if (!ctx) return null;
  if (ctx.mode === 'user' && ctx.userId) {
    return { mode: 'user', userId: ctx.userId };
  }
  if (ctx.mode === 'guest' && ctx.guestSessionId) {
    return { mode: 'guest', guestSessionId: ctx.guestSessionId };
  }
  return null;
}

const uuidSchema = z.string().uuid();

function ownerClause(scope: WorkspaceScope, params: unknown[]): { clause: string; push: (v: unknown) => void } {
  if (scope.mode === 'guest') {
    const idx = params.length + 1;
    return {
      clause: `guest_session_id = $${idx}`,
      push: (v: unknown) => params.push(v),
    };
  }
  const idx = params.length + 1;
  return {
    clause: `owner_id = $${idx}`,
    push: (v: unknown) => params.push(v),
  };
}

export async function listOwnedWorkspaceIds(scope: WorkspaceScope): Promise<string[]> {
  const params: unknown[] = [];
  const owner = ownerClause(scope, params);
  params.push(scope.mode === 'guest' ? scope.guestSessionId : scope.userId);
  const result = await query<{ id: string }>(
    `SELECT id FROM workspaces WHERE ${owner.clause} ORDER BY created_at ASC`,
    params,
  );
  return result.rows.map((row) => row.id);
}

export function normalizeWorkspaceSlug(value: string): string {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug.length >= 2 ? slug.slice(0, 80) : 'default-workspace';
}

export async function resolveOwnedWorkspace(
  workspaceIdOrSlug: string,
  scope: WorkspaceScope,
  createIfMissing: boolean,
): Promise<string> {
  const isUuid = uuidSchema.safeParse(workspaceIdOrSlug).success;

  if (isUuid) {
    const params: unknown[] = [workspaceIdOrSlug];
    const owner = ownerClause(scope, params);
    params.push(scope.mode === 'guest' ? scope.guestSessionId : scope.userId);
    const result = await query<{ id: string }>(
      `SELECT id FROM workspaces WHERE id = $1 AND ${owner.clause}`,
      params,
    );
    if (result.rows[0]) return result.rows[0].id;
    throw new HttpError(404, 'Workspace not found');
  }

  const slug = normalizeWorkspaceSlug(workspaceIdOrSlug);
  const params: unknown[] = [slug];
  const owner = ownerClause(scope, params);
  params.push(scope.mode === 'guest' ? scope.guestSessionId : scope.userId);
  const result = await query<{ id: string }>(
    `SELECT id FROM workspaces WHERE slug = $1 AND ${owner.clause}`,
    params,
  );
  if (result.rows[0]) return result.rows[0].id;

  if (!createIfMissing) {
    throw new HttpError(404, 'Workspace not found');
  }

  const displayName =
    workspaceIdOrSlug
      .replace(/^ws[-_]?/i, '')
      .replace(/[-_]+/g, ' ')
      .trim() || 'Workspace';

  const ownerColumn = scope.mode === 'guest' ? 'guest_session_id' : 'owner_id';
  const insertParams: unknown[] = [displayName.slice(0, 120), slug, '📝', scope.mode === 'guest' ? scope.guestSessionId : scope.userId];
  try {
    const inserted = await query<{ id: string }>(
      `INSERT INTO workspaces (name, slug, icon, is_personal, ${ownerColumn})
       VALUES ($1, $2, $3, TRUE, $4)
       RETURNING id`,
      insertParams,
    );
    if (inserted.rows[0]) return inserted.rows[0].id;
  } catch (err) {
    if ((err as { code?: string }).code !== '23505') throw err;
  }

  const reselect = await query<{ id: string }>(
    `SELECT id FROM workspaces WHERE slug = $1 AND ${ownerClause(scope, [slug])}`,
    [slug, scope.mode === 'guest' ? scope.guestSessionId : scope.userId],
  );
  if (reselect.rows[0]) return reselect.rows[0].id;

  throw new HttpError(409, 'Workspace slug conflict');
}

/**
 * Verify a task belongs to a workspace owned by the current session.
 * Throws 404 when the task does not exist or is not accessible.
 */
export async function assertTaskAccess(
  taskId: string,
  scope: WorkspaceScope,
): Promise<string> {
  const ownedIds = await listOwnedWorkspaceIds(scope);
  const result = await query<{ workspace_id: string }>(
    `SELECT workspace_id FROM tasks WHERE id = $1`,
    [taskId],
  );
  const row = result.rows[0];
  if (!row || !ownedIds.includes(row.workspace_id)) {
    throw new HttpError(404, 'Task not found');
  }
  return row.workspace_id;
}
