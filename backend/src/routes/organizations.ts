import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';
import { query } from '../db/pool';
import { offboardMember } from '../services/offboarding';
import {
  assertOrgMember,
  assertOrgOwner,
  assertTeamAdmin,
  listUserTeams,
  normalizeOrgSlug,
  requireUserScope,
} from '../services/teams';

export const organizationsRouter = Router();

/** Organizations are for signed-in users only; guests keep their personal space. */
organizationsRouter.use(requireAuth);

const createOrgSchema = z.object({
  name: z.string().trim().min(1).max(120),
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/).optional(),
  icon: z.string().trim().max(16).optional(),
  domain: z.string().trim().toLowerCase().max(255).optional(),
});

const createTeamSchema = z.object({
  name: z.string().trim().min(1).max(120),
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/).optional(),
  description: z.string().trim().max(2000).optional(),
});

const addMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  role: z.enum(['owner', 'member']).default('member'),
});

const idSchema = z.object({ orgId: z.string().uuid() });
const offboardSchema = z.object({
  orgId: z.string().uuid(),
  userId: z.string().uuid(),
});
const teamIdSchema = z.object({ orgId: z.string().uuid(), teamId: z.string().uuid() });
const memberSchema = z.object({
  orgId: z.string().uuid(),
  teamId: z.string().uuid(),
  userId: z.string().uuid(),
});

async function resolveUserByEmail(email: string): Promise<string | null> {
  const result = await query<{ id: string }>('SELECT id FROM users WHERE LOWER(email) = $1', [
    email,
  ]);
  return result.rows[0]?.id ?? null;
}

/** GET /organizations — every organization the caller can see, with its teams. */
organizationsRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { userId } = requireUserScope(req.authContext);
    const teams = await listUserTeams(userId);

    const orgIds = [...new Set(teams.map((t) => t.organization_id))];
    const orgs =
      orgIds.length === 0
        ? []
        : (
            await query<{ id: string; name: string; slug: string; icon: string | null }>(
              `SELECT id, name, slug, icon FROM organizations WHERE id = ANY($1::uuid[]) ORDER BY name ASC`,
              [orgIds],
            )
          ).rows;

    res.status(200).json({
      organizations: orgs.map((org) => ({
        ...org,
        teams: teams
          .filter((t) => t.organization_id === org.id)
          .map((t) => ({ id: t.id, name: t.name, slug: t.slug, role: t.role })),
      })),
    });
  } catch (err) {
    next(err);
  }
});

/** POST /organizations — create a tenant owned by the caller. */
organizationsRouter.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { userId } = requireUserScope(req.authContext);
    const input = createOrgSchema.parse(req.body);
    const slug = normalizeOrgSlug(input.slug ?? input.name);

    const result = await query(
      `INSERT INTO organizations (name, slug, icon, domain, owner_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, slug, icon, domain, owner_id, created_at`,
      [input.name, slug, input.icon ?? '🏢', input.domain ?? null, userId],
    );
    res.status(201).json({ organization: result.rows[0] });
  } catch (err) {
    if ((err as { code?: string }).code === '23505') {
      next(new HttpError(409, 'That organization slug is taken'));
      return;
    }
    next(err);
  }
});

/** GET /organizations/:orgId — one organization with its teams. */
organizationsRouter.get(
  '/:orgId',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId } = requireUserScope(req.authContext);
      const { orgId } = idSchema.parse(req.params);
      await assertOrgMember(orgId, userId);

      const org = await query(
        `SELECT id, name, slug, icon, domain, owner_id, created_at
           FROM organizations WHERE id = $1`,
        [orgId],
      );
      const teams = await query(
        `SELECT t.id, t.name, t.slug, t.description,
                (SELECT COUNT(*) FROM team_members m WHERE m.team_id = t.id) AS member_count
           FROM teams t WHERE t.organization_id = $1 ORDER BY t.name ASC`,
        [orgId],
      );
      res.status(200).json({ organization: org.rows[0], teams: teams.rows });
    } catch (err) {
      next(err);
    }
  },
);

/** POST /organizations/:orgId/teams — create a team (org owner only). */
organizationsRouter.post(
  '/:orgId/teams',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId } = requireUserScope(req.authContext);
      const { orgId } = idSchema.parse(req.params);
      const input = createTeamSchema.parse(req.body);
      await assertOrgOwner(orgId, userId);

      const slug = normalizeOrgSlug(input.slug ?? input.name);
      const result = await query(
        `INSERT INTO teams (organization_id, name, slug, description)
         VALUES ($1, $2, $3, $4)
         RETURNING id, organization_id, name, slug, description, created_at`,
        [orgId, input.name, slug, input.description ?? null],
      );
      res.status(201).json({ team: result.rows[0] });
    } catch (err) {
      if ((err as { code?: string }).code === '23505') {
        next(new HttpError(409, 'That team slug is already used in this organization'));
        return;
      }
      next(err);
    }
  },
);

/** GET /organizations/:orgId/teams/:teamId/members — roster. */
organizationsRouter.get(
  '/:orgId/teams/:teamId/members',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId } = requireUserScope(req.authContext);
      const { orgId, teamId } = teamIdSchema.parse(req.params);
      await assertOrgMember(orgId, userId);

      const result = await query(
        `SELECT m.id, m.user_id, m.role, m.joined_at, u.email, u.display_name, u.avatar_url
           FROM team_members m
           JOIN users u ON u.id = m.user_id
          WHERE m.team_id = $1
          ORDER BY m.role ASC, u.display_name ASC`,
        [teamId],
      );
      res.status(200).json({ members: result.rows });
    } catch (err) {
      next(err);
    }
  },
);

/** POST /organizations/:orgId/teams/:teamId/members — add someone by email. */
organizationsRouter.post(
  '/:orgId/teams/:teamId/members',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId } = requireUserScope(req.authContext);
      const { orgId, teamId } = teamIdSchema.parse(req.params);
      const input = addMemberSchema.parse(req.body);
      await assertTeamAdmin(teamId, userId);

      const memberId = await resolveUserByEmail(input.email);
      if (!memberId) throw new HttpError(404, 'No account with that email');

      const result = await query(
        `INSERT INTO team_members (team_id, user_id, role, invited_by)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (team_id, user_id) DO UPDATE SET role = EXCLUDED.role
         RETURNING id, team_id, user_id, role, joined_at`,
        [teamId, memberId, input.role, userId],
      );
      res.status(201).json({ member: result.rows[0] });
    } catch (err) {
      next(err);
    }
  },
);

/** DELETE /organizations/:orgId/teams/:teamId/members/:userId — remove someone. */
organizationsRouter.delete(
  '/:orgId/teams/:teamId/members/:userId',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId } = requireUserScope(req.authContext);
      const { teamId, userId: targetId } = memberSchema.parse(req.params);
      await assertTeamAdmin(teamId, userId);

      const result = await query(
        'DELETE FROM team_members WHERE team_id = $1 AND user_id = $2 RETURNING id',
        [teamId, targetId],
      );
      if (result.rowCount === 0) throw new HttpError(404, 'That person is not on this team');

      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },
);
/**
 * POST /organizations/:orgId/offboard/:userId — one-click offboarding.
 *
 * Everything a departing person could still reach inside the organization goes
 * away in a single transaction, and the audit trail records exactly what was
 * removed. Org owners only: this revokes other people's access.
 */
organizationsRouter.post(
  '/:orgId/offboard/:userId',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId } = requireUserScope(req.authContext);
      const { orgId, userId: targetId } = offboardSchema.parse(req.params);

      if (targetId === userId) {
        throw new HttpError(400, 'You cannot offboard yourself');
      }
      await assertOrgOwner(orgId, userId);

      const target = await query<{ id: string; email: string; display_name: string }>(
        'SELECT id, email, display_name FROM users WHERE id = $1',
        [targetId],
      );
      const person = target.rows[0];
      if (!person) throw new HttpError(404, 'No account with that id');

      const orgOwner = await query<{ owner_id: string }>(
        'SELECT owner_id FROM organizations WHERE id = $1',
        [orgId],
      );
      if (orgOwner.rows[0]?.owner_id === targetId) {
        throw new HttpError(400, 'Transfer ownership before offboarding the owner');
      }

      const result = await offboardMember(orgId, targetId, userId);

      res.status(200).json({
        person: { id: person.id, email: person.email, displayName: person.display_name },
        ...result,
        summary: {
          teams: result.teamsDismissed.length,
          shares: result.sharesRevoked.length,
          workspaces: result.workspacesReassigned.length,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

/** GET /organizations/:orgId/activity — the audit trail for this organization. */
organizationsRouter.get(
  '/:orgId/activity',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId } = requireUserScope(req.authContext);
      const { orgId } = idSchema.parse(req.params);
      await assertOrgMember(orgId, userId);

      const result = await query(
        `SELECT a.id, a.action, a.details, a.created_at,
                a.user_id, u.display_name AS actor_name
           FROM activity_feed a
           LEFT JOIN users u ON u.id = a.user_id
          WHERE a.organization_id = $1
          ORDER BY a.created_at DESC
          LIMIT 100`,
        [orgId],
      );
      res.status(200).json({ activity: result.rows });
    } catch (err) {
      next(err);
    }
  },
);
