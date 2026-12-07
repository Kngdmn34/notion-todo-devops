-- Workspace ownership for guest sessions.
-- Fixes: unauthenticated workspace listing + cross-session data leaks.

ALTER TABLE workspaces
  ADD COLUMN IF NOT EXISTS guest_session_id UUID REFERENCES guest_sessions(id) ON DELETE CASCADE;

-- Backfill: link existing workspaces to the guest session that uses them.
UPDATE workspaces w
   SET guest_session_id = gs.id
  FROM guest_sessions gs
 WHERE gs.workspace_id = w.id
   AND w.guest_session_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_workspaces_guest_session_id
  ON workspaces (guest_session_id);

-- Slugs are now unique per owner (guest session or user), not globally,
-- so every guest session can have its own "ws-guest" / "ws-inbox" workspace.
ALTER TABLE workspaces DROP CONSTRAINT IF EXISTS workspaces_slug_key;

CREATE UNIQUE INDEX IF NOT EXISTS uq_workspaces_guest_slug
  ON workspaces (guest_session_id, slug)
  WHERE guest_session_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_workspaces_user_slug
  ON workspaces (owner_id, slug)
  WHERE guest_session_id IS NULL AND owner_id IS NOT NULL;
