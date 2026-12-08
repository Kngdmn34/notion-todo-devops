-- Task dependencies: DAG of task prerequisite relationships.
-- A task can depend on multiple other tasks; cycles are prevented at the application layer.

CREATE TABLE IF NOT EXISTS task_dependencies (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id        UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  depends_on_id  UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (task_id, depends_on_id),
  CONSTRAINT chk_no_self_dependency CHECK (task_id <> depends_on_id)
);

CREATE INDEX IF NOT EXISTS idx_task_deps_task_id ON task_dependencies (task_id);
CREATE INDEX IF NOT EXISTS idx_task_deps_depends_on_id ON task_dependencies (depends_on_id);

COMMENT ON TABLE task_dependencies IS 'DAG of task prerequisite (blocking) relationships.';
COMMENT ON COLUMN task_dependencies.depends_on_id IS 'The task that must be completed before task_id can start.';