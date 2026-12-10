-- Audit trail for organization-level actions (offboarding and friends).
-- Existing rows describe task activity; these are workspace/team/org scoped.

ALTER TABLE activity_feed
  ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS team_id UUID REFERENCES teams(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_activity_feed_organization_id
  ON activity_feed (organization_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_activity_feed_team_id
  ON activity_feed (team_id, created_at DESC);

COMMENT ON COLUMN activity_feed.organization_id IS 'Set for org-scoped audit events (offboarding, team changes).';
COMMENT ON COLUMN activity_feed.team_id IS 'Set when the event concerns one team.';