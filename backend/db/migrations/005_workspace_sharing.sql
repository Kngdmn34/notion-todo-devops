-- Workspace sharing: allow workspace owners to invite other users.
-- Uses the existing task_access_control pattern extended to workspaces.

CREATE TABLE IF NOT EXISTS workspace_shares (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id       UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  shared_with_user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  shared_with_guest_session UUID REFERENCES guest_sessions(id) ON DELETE CASCADE,
  permission         TEXT NOT NULL DEFAULT 'view'
                       CHECK (permission IN ('view', 'comment', 'edit', 'admin')),
  share_token        TEXT UNIQUE,
  granted_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  expires_at         TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_ws_share_principal CHECK (
    shared_with_user_id IS NOT NULL OR shared_with_guest_session IS NOT NULL OR share_token IS NOT NULL
  )
);

CREATE INDEX IF NOT EXISTS idx_ws_shares_workspace_id ON workspace_shares (workspace_id);
CREATE INDEX IF NOT EXISTS idx_ws_shares_user_id ON workspace_shares (shared_with_user_id);
CREATE INDEX IF NOT EXISTS idx_ws_shares_token ON workspace_shares (share_token);
CREATE INDEX IF NOT EXISTS idx_ws_shares_expires_at ON workspace_shares (expires_at);

COMMENT ON TABLE workspace_shares IS 'Workspace-level sharing: grants another user or guest session access to a workspace.';
COMMENT ON COLUMN workspace_shares.permission IS 'view/comment/edit/admin permission level.';
COMMENT ON COLUMN workspace_shares.share_token IS 'Public invite link token (optional).';