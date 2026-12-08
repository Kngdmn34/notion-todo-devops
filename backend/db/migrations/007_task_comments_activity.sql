-- Task comments and activity feed.
-- Comments are nested under tasks; activity feed records who changed what and when.

CREATE TABLE IF NOT EXISTS task_comments (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id     UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  user_id     UUID REFERENCES users(id) ON DELETE SET NULL,
  guest_session_id UUID REFERENCES guest_sessions(id) ON DELETE SET NULL,
  body        TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_comment_principal CHECK (
    user_id IS NOT NULL OR guest_session_id IS NOT NULL
  )
);

CREATE INDEX IF NOT EXISTS idx_task_comments_task_id ON task_comments (task_id);
CREATE INDEX IF NOT EXISTS idx_task_comments_user_id ON task_comments (user_id);
CREATE INDEX IF NOT EXISTS idx_task_comments_created_at ON task_comments (created_at);

COMMENT ON TABLE task_comments IS 'Comments attached to tasks.';
COMMENT ON COLUMN task_comments.body IS 'Comment text (supports plain text / Markdown in future).';

-- Activity feed: audit log of task and workspace mutations.
CREATE TABLE IF NOT EXISTS activity_feed (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id     UUID REFERENCES tasks(id) ON DELETE SET NULL,
  workspace_id UUID REFERENCES workspaces(id) ON DELETE SET NULL,
  user_id     UUID REFERENCES users(id) ON DELETE SET NULL,
  guest_session_id UUID REFERENCES guest_sessions(id) ON DELETE SET NULL,
  action      TEXT NOT NULL,
  details     JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_feed_task_id ON activity_feed (task_id);
CREATE INDEX IF NOT EXISTS idx_activity_feed_workspace_id ON activity_feed (workspace_id);
CREATE INDEX IF NOT EXISTS idx_activity_feed_created_at ON activity_feed (created_at DESC);

COMMENT ON TABLE activity_feed IS 'Audit trail of task and workspace changes.';
COMMENT ON COLUMN activity_feed.action IS 'Action name (e.g., task.created, task.updated, task.deleted, comment.created).';
COMMENT ON COLUMN activity_feed.details IS 'Structured payload describing what changed (before/after values).';