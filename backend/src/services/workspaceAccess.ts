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

/** Stable key identifying a session across the user and guest modes. */
export function scopeKey(scope: WorkspaceScope): string {
  return scope.mode === 'user'
    ? `user:${scope.userId}`
    : `guest:${scope.guestSessionId}`;
}

/* ------------------------------------------------------------------ */
/*  Permissions                                                        */
/* ------------------------------------------------------------------ */

/** Levels stored in workspace_shares.permission, least to most capable. */
export type Permission = 'view' | 'comment' | 'edit' | 'admin';

/** What a session may do with a workspace. */
export type Role = 'owner' | Permission;

const RANK: Record<Role, number> = {
  view: 1,
  comment: 2,
  edit: 3,
  admin: 4,
  owner: 5,
};

/** True when `role` is at least as capable as `needed`. */
export function hasPermission(role: Role, needed: Permission): boolean {
  return RANK[role] >= RANK[needed];
}

/** ACCESS is the minimum level needed to read a workspace's tasks. */
export const ACCESS: Permission = 'view';

/**
 * Resolve the session's role on a workspace.
 *
 * Two grants exist and the strongest wins:
 *   1. an explicit workspace_shares row (requires a user account)
 *   2. membership of the team that owns the workspace — 'edit', because a team
 *      member is a collaborator, not an admin
 *
 * Guests can be neither sharees nor team members, so a guest session is owner
 * or nothing. Returns null when the workspace is not visible at all.
 */
export async function resolveWorkspaceRole(
  workspaceId: string,
  scope: WorkspaceScope,
): Promise<Role | null> {
  const userId = scope.mode === 'user' ? scope.userId : null;
  const result = await query<{
    owner_id: string | null;
    guest_session_id: string | null;
    permission: string | null;
    is_team_member: boolean | null;
  }>(
    `SELECT w.owner_id,
            w.guest_session_id,
            s.permission,
            (SELECT TRUE
               FROM teams t
               JOIN team_members m ON m.team_id = t.id
              WHERE t.id = w.team_id AND m.user_id = $2) AS is_team_member
       FROM workspaces w
       LEFT JOIN workspace_shares s
         ON s.workspace_id = w.id
        AND s.shared_with_user_id = $2
        AND (s.expires_at IS NULL OR s.expires_at > NOW())
      WHERE w.id = $1`,
    [workspaceId, userId],
  );

  const row = result.rows[0];
  if (!row) return null;
  if (userId && row.owner_id === userId) return 'owner';
  if (scope.mode === 'guest' && row.guest_session_id === scope.guestSessionId) {
    return 'owner';
  }

  const shareRank = row.permission
    ? RANK[row.permission as Permission] ?? 0
    : 0;
  const teamRank = row.is_team_member ? RANK.edit : 0;
  const best = Math.max(shareRank, teamRank);
  if (best === 0) return null;
  if (best >= RANK.admin) return 'admin';
  if (best >= RANK.edit) return 'edit';
  if (best >= RANK.comment) return 'comment';
  return 'view';
}

/**
 * Every workspace the session can see, with the role it holds there.
 * Shared workspaces are included so they reach the sidebar and the task list.
 */
export async function listAccessibleWorkspaces(
  scope: WorkspaceScope,
): Promise<{ id: string; role: Role }[]> {
  // Guests are never sharees: workspace_shares targets a user account.
  if (scope.mode === 'guest') {
    const params: unknown[] = [scope.guestSessionId];
    const owned = await query<{ id: string }>(
      `SELECT id FROM workspaces WHERE guest_session_id = $1 ORDER BY created_at ASC`,
      params,
    );
    return owned.rows.map((row) => ({ id: row.id, role: 'owner' as Role }));
  }

  const result = await query<{ id: string; role: string }>(
    `SELECT w.id,
            CASE
              WHEN w.owner_id = $1 THEN 'owner'
              WHEN w.team_id IN (SELECT team_id FROM team_members WHERE user_id = $1)
                THEN COALESCE(s.permission, 'edit')
              ELSE s.permission
            END AS role
       FROM workspaces w
       LEFT JOIN LATERAL (
         SELECT permission
           FROM workspace_shares
          WHERE workspace_id = w.id
            AND shared_with_user_id = $1
            AND (expires_at IS NULL OR expires_at > NOW())
          ORDER BY CASE permission
                     WHEN 'admin' THEN 1 WHEN 'edit' THEN 2
                     WHEN 'comment' THEN 3 WHEN 'view' THEN 4 ELSE 5
                   END
          LIMIT 1
       ) s ON TRUE
      WHERE w.owner_id = $1
         OR s.permission IS NOT NULL
         OR w.team_id IN (SELECT team_id FROM team_members WHERE user_id = $1)
      ORDER BY w.created_at ASC`,
    [scope.userId],
  );

  return result.rows.map((row) => ({ id: row.id, role: row.role as Role }));
}

/**
 * Sessions allowed to observe a workspace.
 * Must stay in step with the task read path (resolveWorkspaceRole): anyone who
 * can read tasks here can also receive the live event stream.
 */
export async function listWorkspaceAudience(
  workspaceId: string,
): Promise<Set<string>> {
  const [ownerRes, shareRes, teamRes] = await Promise.all([
    query<{ owner_id: string | null; guest_session_id: string | null }>(
      'SELECT owner_id, guest_session_id FROM workspaces WHERE id = $1',
      [workspaceId],
    ),
    query<{ shared_with_user_id: string | null }>(
      `SELECT shared_with_user_id
         FROM workspace_shares
        WHERE workspace_id = $1
          AND shared_with_user_id IS NOT NULL
          AND (expires_at IS NULL OR expires_at > NOW())`,
      [workspaceId],
    ),
    query<{ user_id: string }>(
      `SELECT m.user_id
         FROM workspaces w
         JOIN team_members m ON m.team_id = w.team_id
        WHERE w.id = $1`,
      [workspaceId],
    ),
  ]);

  const audience = new Set<string>();
  const row = ownerRes.rows[0];
  if (row?.owner_id) audience.add(`user:${row.owner_id}`);
  if (row?.guest_session_id) audience.add(`guest:${row.guest_session_id}`);
  for (const share of shareRes.rows) {
    if (share.shared_with_user_id) {
      audience.add(`user:${share.shared_with_user_id}`);
    }
  }
  for (const member of teamRes.rows) {
    audience.add(`user:${member.user_id}`);
  }
  return audience;
}

export function normalizeWorkspaceSlug(value: string): string {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug.length >= 2 ? slug.slice(0, 80) : 'default-workspace';
}

/**
 * Resolve a workspace the session can access by id or slug.
 *
 * `createIfMissing` is only honest for owners: a sharee referencing an unknown
 * slug must not silently receive a brand-new workspace. Anyone passing this
 * check holds at least ACCESS, and callers that mutate must ask for 'edit'.
 */
export async function resolveOwnedWorkspace(
  workspaceIdOrSlug: string,
  scope: WorkspaceScope,
  createIfMissing: boolean,
  needed: Permission = ACCESS,
): Promise<string> {
  const isUuid = uuidSchema.safeParse(workspaceIdOrSlug).success;
  const slug = isUuid ? null : normalizeWorkspaceSlug(workspaceIdOrSlug);
  const ownerValue = scope.mode === 'guest' ? scope.guestSessionId : scope.userId;
  const ownerColumn = scope.mode === 'guest' ? 'guest_session_id' : 'owner_id';

  const owned = isUuid
    ? await query<{ id: string }>(
        `SELECT id FROM workspaces WHERE id = $1 AND ${ownerColumn} = $2`,
        [workspaceIdOrSlug, ownerValue],
      )
    : await query<{ id: string }>(
        `SELECT id FROM workspaces WHERE slug = $1 AND ${ownerColumn} = $2`,
        [slug, ownerValue],
      );

  if (owned.rows[0]) return owned.rows[0].id;

  // Not the owner: an explicit share of sufficient rank is the only other way in.
  const targetId = isUuid
    ? workspaceIdOrSlug
    : (await query<{ id: string }>('SELECT id FROM workspaces WHERE slug = $1', [slug]))
        .rows[0]?.id;

  if (targetId) {
    const role = await resolveWorkspaceRole(targetId, scope);
    if (role && hasPermission(role, needed)) return targetId;
    if (role) {
      throw new HttpError(403, `Requires '${needed}' permission on this workspace`);
    }
    throw new HttpError(404, 'Workspace not found');
  }

  // Creating is an owner-only act: a sharee must not conjure workspaces by slug.
  if (!createIfMissing || !hasPermission('owner', needed)) {
    throw new HttpError(404, 'Workspace not found');
  }

  const displayName =
    workspaceIdOrSlug
      .replace(/^ws[-_]?/i, '')
      .replace(/[-_]+/g, ' ')
      .trim() || 'Workspace';

  try {
    const inserted = await query<{ id: string }>(
      `INSERT INTO workspaces (name, slug, icon, is_personal, ${ownerColumn})
       VALUES ($1, $2, $3, TRUE, $4)
       RETURNING id`,
      [displayName.slice(0, 120), slug ?? 'default-workspace', '📝', ownerValue],
    );
    if (inserted.rows[0]) return inserted.rows[0].id;
  } catch (err) {
    if ((err as { code?: string }).code !== '23505') throw err;
  }

  const reselect = await query<{ id: string }>(
    `SELECT id FROM workspaces WHERE slug = $1 AND ${ownerColumn} = $2`,
    [slug, ownerValue],
  );
  if (reselect.rows[0]) return reselect.rows[0].id;

  throw new HttpError(409, 'Workspace slug conflict');
}

/**
 * Verify a task's workspace grants the session at least `needed`.
 * Throws 404 when the task does not exist or is not visible at all; throws 403
 * when the session can read it but lacks the permission to change it.
 */
export async function assertTaskAccess(
  taskId: string,
  scope: WorkspaceScope,
  needed: Permission = ACCESS,
): Promise<string> {
  const result = await query<{ workspace_id: string }>(
    `SELECT workspace_id FROM tasks WHERE id = $1`,
    [taskId],
  );
  const row = result.rows[0];
  if (!row) throw new HttpError(404, 'Task not found');

  const role = await resolveWorkspaceRole(row.workspace_id, scope);
  if (!role) throw new HttpError(404, 'Task not found');
  if (!hasPermission(role, needed)) {
    throw new HttpError(403, `Requires '${needed}' permission on this workspace`);
  }
  return row.workspace_id;
}

/** Verify the session fully controls a workspace (owner or 'admin' share). */
export async function assertWorkspaceAdmin(
  workspaceId: string,
  scope: WorkspaceScope,
): Promise<Role> {
  const role = await resolveWorkspaceRole(workspaceId, scope);
  if (!role) throw new HttpError(404, 'Workspace not found');
  if (!hasPermission(role, 'admin')) {
    throw new HttpError(403, 'Requires admin permission on this workspace');
  }
  return role;
}
