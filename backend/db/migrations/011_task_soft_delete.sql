-- Soft delete: tasks are marked deleted_at instead of being destroyed, so
-- undo-delete can restore a task (and its whole sub-task subtree) losslessly.
-- A partial index keeps the "live tasks" scan fast as deleted rows accumulate.

ALTER TABLE tasks ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_tasks_live_workspace
  ON tasks (workspace_id, position)
  WHERE deleted_at IS NULL;

COMMENT ON COLUMN tasks.deleted_at IS 'When the task was moved to trash; NULL means live.';