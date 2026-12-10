import type { AuthContext } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';
import { query } from '../db/pool';

export interface OrgScope {
  userId: string;
}

/** Organizations are a user-only concept: guests own personal workspaces only. */
export function requireUserScope(ctx: AuthContext | undefined): OrgScope {
  if (!ctx || ctx.mode !== 'user' || !ctx.userId) {
    throw new HttpError(401, 'Sign in to manage teams');
  }
  return { userId: ctx.userId };
}

export type TeamRole = 'owner' | 'member';

export function normalizeOrgSlug(value: string): string {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug.length >= 2 ? slug.slice(0, 80) : 'org';
}

/** The team a workspace belongs to, or null for a personal workspace. */
export async function workspaceTeamId(workspaceId: string): Promise<string | null> {
  const result = await query<{ team_id: string | null }>(
    'SELECT team_id FROM workspaces WHERE id = $1',
    [workspaceId],
  );
  return result.rows[0]?.team_id ?? null;
}

/**
 * Resolve the level a user holds on a team.
 * Team 'owner' administers the team; 'member' is a plain participant.
 */
export async function resolveTeamRole(
  teamId: string,
  userId: string,
): Promise<TeamRole | null> {
  const result = await query<{ role: string }>(
    'SELECT role FROM team_members WHERE team_id = $1 AND user_id = $2',
    [teamId, userId],
  );
  const row = result.rows[0];
  if (row) return row.role as TeamRole;

  // Organization owners implicitly own every team inside it.
  const orgOwner = await query<{ id: string }>(
    `SELECT t.id FROM teams t
       JOIN organizations o ON o.id = t.organization_id
      WHERE t.id = $1 AND o.owner_id = $2`,
    [teamId, userId],
  );
  return orgOwner.rows[0] ? 'owner' : null;
}

export async function assertTeamAdmin(teamId: string, userId: string): Promise<TeamRole> {
  const role = await resolveTeamRole(teamId, userId);
  if (!role) throw new HttpError(404, 'Team not found');
  if (role !== 'owner') {
    throw new HttpError(403, 'Only a team owner can do that');
  }
  return role;
}

export async function assertOrgMember(orgId: string, userId: string): Promise<void> {
  const result = await query<{ id: string }>(
    `SELECT o.id FROM organizations o
      WHERE o.id = $1
        AND (o.owner_id = $2
             OR EXISTS (SELECT 1 FROM teams t
                          JOIN team_members m ON m.team_id = t.id
                         WHERE t.organization_id = o.id AND m.user_id = $2))`,
    [orgId, userId],
  );
  if (!result.rows[0]) throw new HttpError(404, 'Organization not found');
}

export async function assertOrgOwner(orgId: string, userId: string): Promise<void> {
  const result = await query<{ id: string }>(
    'SELECT id FROM organizations WHERE id = $1 AND owner_id = $2',
    [orgId, userId],
  );
  if (!result.rows[0]) throw new HttpError(403, 'Only the organization owner can do that');
}

/** Teams the user belongs to, with their organization for grouping in the UI. */
export async function listUserTeams(userId: string) {
  const result = await query<{
    id: string;
    name: string;
    slug: string;
    role: string;
    organization_id: string;
    organization_name: string;
  }>(
    `SELECT t.id, t.name, t.slug,
            CASE WHEN o.owner_id = $1 THEN 'owner' ELSE m.role END AS role,
            o.id AS organization_id, o.name AS organization_name
       FROM teams t
       JOIN organizations o ON o.id = t.organization_id
       LEFT JOIN team_members m ON m.team_id = t.id AND m.user_id = $1
      WHERE m.user_id = $1 OR o.owner_id = $1
      ORDER BY o.name ASC, t.name ASC`,
    [userId],
  );
  return result.rows;
}