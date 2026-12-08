-- Recurring tasks: tasks that auto-duplicate on a schedule.
-- recurrence_rule is a human-readable cron-like expression (e.g., "daily", "weekly", "monthly").

CREATE TABLE IF NOT EXISTS task_recurrence (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id           UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  recurrence_rule   TEXT NOT NULL,
  next_due_at       TIMESTAMPTZ,
  last_generated_at TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_task_recurrence_task_id ON task_recurrence (task_id);
CREATE INDEX IF NOT EXISTS idx_task_recurrence_next_due ON task_recurrence (next_due_at);

COMMENT ON TABLE task_recurrence IS 'Defines recurring schedule for a task.';
COMMENT ON COLUMN task_recurrence.recurrence_rule IS 'Cron-like schedule (daily, weekly, monthly, custom).';
COMMENT ON COLUMN task_recurrence.next_due_at IS 'Next scheduled generation time.';