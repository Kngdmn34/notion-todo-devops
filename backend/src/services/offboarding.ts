import { pool } from '../db/pool';

export interface OffboardResult {
  /** Teams the person was removed from. */
  teamsDismissed: { id: string; name: string }[];
  /** Workspace shares revoked. */
  sharesRevoked: { id: string; workspaceId: string; permission: string }[];
  /** Workspaces they owned, handed over to the org owner. */
  workspacesReassigned: { id: string; name: string }[];
}

/**
 * Remove a person from an organization in one shot: every team membership, the
 * workspace shares granted to them inside the org, and ownership of any
 * team-owned workspace they held. Writes one audit entry describing the whole
 * operation, so an admin can answer "what did that button actually do?".
 *
 * Runs in a single transaction. A half-offboarded person — membership deleted
 * but still holding an admin share — would be worse than none at all.
 */
export async function offboardMember(
  orgId: string,
  targetUserId: string,
  actorUserId: string,
): Promise<OffboardResult> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Team memberships inside this organization only.
    const teamRows = await client.query<{ id: string; name: string }>(
      `DELETE FROM team_members m
         USING teams t
         WHERE m.team_id = t.id
           AND t.organization_id = $1
           AND m.user_id = $2
       RETURNING m.team_id AS id, t.name`,
      [orgId, targetUserId],
    );
    const teamsDismissed = teamRows.rows;

    // 2. Shares on workspaces owned by teams inside the org. Personal
    //    workspaces they own are untouched.
    const shareRows = await client.query<{
      id: string;
      workspace_id: string;
      permission: string;
    }>(
      `DELETE FROM workspace_shares s
         USING workspaces w, teams t
         WHERE s.workspace_id = w.id
           AND t.id = w.team_id
           AND t.organization_id = $1
           AND s.shared_with_user_id = $2
       RETURNING s.id, s.workspace_id, s.permission`,
      [orgId, targetUserId],
    );
    const sharesRevoked = shareRows.rows.map((row) => ({
      id: row.id,
      workspaceId: row.workspace_id,
      permission: row.permission,
    }));

    // 3. Hand back any team-owned workspace they still own, so a departing
    //    owner cannot strand a board that nobody can administer.
    const orgOwner = await client.query<{ owner_id: string }>(
      'SELECT owner_id FROM organizations WHERE id = $1',
      [orgId],
    );
    const newOwner = orgOwner.rows[0]?.owner_id;
    let workspacesReassigned: { id: string; name: string }[] = [];
    if (newOwner && newOwner !== targetUserId) {
      const moved = await client.query<{ id: string; name: string }>(
        `UPDATE workspaces w
            SET owner_id = $3
          WHERE w.owner_id = $2
            AND w.team_id IN (SELECT id FROM teams WHERE organization_id = $1)
        RETURNING w.id, w.name`,
        [orgId, targetUserId, newOwner],
      );
      workspacesReassigned = moved.rows;
    }

    // 4. One audit entry for the whole operation.
    await client.query(
      `INSERT INTO activity_feed (organization_id, user_id, action, details)
       VALUES ($1, $2, 'member.offboarded', $3)`,
      [
        orgId,
        actorUserId,
        JSON.stringify({
          offboardedUserId: targetUserId,
          teamsDismissed: teamsDismissed.map((t) => t.id),
          sharesRevoked: sharesRevoked.length,
          workspacesReassigned: workspacesReassigned.map((w) => w.id),
        }),
      ],
    );

    await client.query('COMMIT');
    return { teamsDismissed, sharesRevoked, workspacesReassigned };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}