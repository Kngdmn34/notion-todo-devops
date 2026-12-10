-- A task has at most one recurrence rule, so task_id must be unique.
-- The POST /recurring-tasks/:taskId/recurrence upsert relies on this for
-- its ON CONFLICT (task_id) clause.

CREATE UNIQUE INDEX IF NOT EXISTS idx_task_recurrence_task_id_unique
  ON task_recurrence (task_id);

COMMENT ON INDEX idx_task_recurrence_task_id_unique IS 'One recurrence rule per task.';