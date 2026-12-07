-- =============================================================================
-- Notion-Inspired To-Do Application — PostgreSQL Schema Template
-- Target Database: notion_todo (PostgreSQL 15+)
-- Core Tables: users, workspaces, guest_sessions, tasks, task_access_control
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- Helper trigger function to maintain updated_at timestamps automatically
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- -----------------------------------------------------------------------------
-- 1. users: Registered accounts authenticated via JWT
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name  TEXT NOT NULL,
  avatar_url    TEXT,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email_lower ON users (LOWER(email));

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. workspaces: Notion-style top-level spaces containing pages/tasks
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS workspaces (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL,
  slug        TEXT NOT NULL,
  icon        TEXT DEFAULT '📝',
  owner_id    UUID REFERENCES users(id) ON DELETE SET NULL,
  guest_session_id UUID REFERENCES guest_sessions(id) ON DELETE CASCADE,
  is_personal BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- NOTE: slug is unique per owner, enforced by partial unique indexes
-- (see migrations/002_workspace_ownership.sql), not globally.

CREATE INDEX IF NOT EXISTS idx_workspaces_owner_id ON workspaces (owner_id);
CREATE INDEX IF NOT EXISTS idx_workspaces_guest_session_id
  ON workspaces (guest_session_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_workspaces_guest_slug
  ON workspaces (guest_session_id, slug)
  WHERE guest_session_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_workspaces_user_slug
  ON workspaces (owner_id, slug)
  WHERE guest_session_id IS NULL AND owner_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_workspaces_updated_at ON workspaces;
CREATE TRIGGER trg_workspaces_updated_at
  BEFORE UPDATE ON workspaces
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. guest_sessions: Anonymous client sessions via X-Guest-Token header
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS guest_sessions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash   TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL DEFAULT 'Guest',
  workspace_id UUID REFERENCES workspaces(id) ON DELETE SET NULL,
  expires_at   TIMESTAMPTZ NOT NULL,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_guest_sessions_expires_at ON guest_sessions (expires_at);
CREATE INDEX IF NOT EXISTS idx_guest_sessions_workspace_id ON guest_sessions (workspace_id);

-- -----------------------------------------------------------------------------
-- 4. tasks: Hierarchical Notion-style tasks / sub-tasks with JSONB properties
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tasks (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id        UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  parent_task_id      UUID REFERENCES tasks(id) ON DELETE CASCADE,
  created_by_user_id  UUID REFERENCES users(id) ON DELETE SET NULL,
  created_by_guest_id UUID REFERENCES guest_sessions(id) ON DELETE SET NULL,
  title               TEXT NOT NULL,
  description         TEXT DEFAULT '',
  icon                TEXT DEFAULT '✅',
  status              TEXT NOT NULL DEFAULT 'todo'
                        CHECK (status IN ('todo', 'in_progress', 'done', 'archived')),
  priority            TEXT NOT NULL DEFAULT 'medium'
                        CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  position            INTEGER NOT NULL DEFAULT 0,
  properties          JSONB NOT NULL DEFAULT '{}'::jsonb,
  due_at              TIMESTAMPTZ,
  completed_at        TIMESTAMPTZ,
  is_archived         BOOLEAN NOT NULL DEFAULT FALSE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tasks_workspace_status_pos
  ON tasks (workspace_id, is_archived, status, position);
CREATE INDEX IF NOT EXISTS idx_tasks_parent_task_id
  ON tasks (parent_task_id);
CREATE INDEX IF NOT EXISTS idx_tasks_properties_gin
  ON tasks USING GIN (properties);

DROP TRIGGER IF EXISTS trg_tasks_updated_at ON tasks;
CREATE TRIGGER trg_tasks_updated_at
  BEFORE UPDATE ON tasks
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. task_access_control: Granular per-task sharing for users, guests, or links
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS task_access_control (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id            UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  user_id            UUID REFERENCES users(id) ON DELETE CASCADE,
  guest_session_id   UUID REFERENCES guest_sessions(id) ON DELETE CASCADE,
  permission         TEXT NOT NULL DEFAULT 'view'
                       CHECK (permission IN ('view', 'comment', 'edit', 'admin')),
  share_token        TEXT UNIQUE,
  granted_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  expires_at         TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_tac_principal CHECK (
    user_id IS NOT NULL OR guest_session_id IS NOT NULL OR share_token IS NOT NULL
  )
);

CREATE INDEX IF NOT EXISTS idx_tac_task_id ON task_access_control (task_id);
CREATE INDEX IF NOT EXISTS idx_tac_user_id ON task_access_control (user_id);
CREATE INDEX IF NOT EXISTS idx_tac_guest_session_id ON task_access_control (guest_session_id);

DROP TRIGGER IF EXISTS trg_tac_updated_at ON task_access_control;
CREATE TRIGGER trg_tac_updated_at
  BEFORE UPDATE ON task_access_control
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();