-- =============================================================================
-- Notion-Inspired To-Do Application — Local Development Seed Template
-- Idempotent seed script for local PostgreSQL (notion_todo)
-- =============================================================================

INSERT INTO users (id, email, password_hash, display_name)
VALUES (
  '11111111-1111-4111-8111-111111111111',
  'demo@notiontodo.local',
  '$2b$10$placeholder.dev.only.password.hash.change.me',
  'Demo Builder'
)
ON CONFLICT (email) DO NOTHING;

INSERT INTO workspaces (id, name, slug, icon, owner_id, is_personal)
VALUES (
  '22222222-2222-4222-8222-222222222222',
  'Personal Workspace',
  'personal-workspace',
  '📋',
  '11111111-1111-4111-8111-111111111111',
  TRUE
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO tasks (
  id,
  workspace_id,
  created_by_user_id,
  title,
  description,
  icon,
  status,
  priority,
  position,
  properties
)
VALUES
  (
    '33333333-3333-4333-8333-333333333331',
    '22222222-2222-4222-8222-222222222222',
    '11111111-1111-4111-8111-111111111111',
    'Set up local Floci & PostgreSQL environment',
    'Verify Floci at http://127.0.0.1:4566 and PostgreSQL on 127.0.0.1:5432.',
    '🚀',
    'in_progress',
    'high',
    0,
    '{"tags": ["setup", "infra"], "estimateMinutes": 30}'::jsonb
  ),
  (
    '33333333-3333-4333-8333-333333333332',
    '22222222-2222-4222-8222-222222222222',
    '11111111-1111-4111-8111-111111111111',
    'Design Notion-style block properties',
    'Support tags, due dates, priority badges, and nested subtasks.',
    '✨',
    'todo',
    'medium',
    1,
    '{"tags": ["product", "ui"], "estimateMinutes": 45}'::jsonb
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO tasks (
  id,
  workspace_id,
  parent_task_id,
  created_by_user_id,
  title,
  description,
  icon,
  status,
  priority,
  position,
  properties
)
VALUES (
  '33333333-3333-4333-8333-333333333333',
  '22222222-2222-4222-8222-222222222222',
  '33333333-3333-4333-8333-333333333331',
  '11111111-1111-4111-8111-111111111111',
  'Run database schema migration',
  'Execute npm run db:migrate inside backend/.',
  '🗄️',
  'todo',
  'high',
  0,
  '{"tags": ["database"]}'::jsonb
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO task_access_control (
  id,
  task_id,
  user_id,
  permission,
  granted_by_user_id
)
VALUES (
  '44444444-4444-4444-8444-444444444441',
  '33333333-3333-4333-8333-333333333331',
  '11111111-1111-4111-8111-111111111111',
  'admin',
  '11111111-1111-4111-8111-111111111111'
)
ON CONFLICT (id) DO NOTHING;