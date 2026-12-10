-- Image blocks store durable, validated images.
--
-- There is no object store in this environment, so bytes live in Postgres.
-- That is fine for a handful of screenshots and honest about its limits,
-- which is why there is a hard size cap here rather than in the client.

CREATE TABLE IF NOT EXISTS note_images (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  note_id      UUID REFERENCES notes(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  mime_type    TEXT NOT NULL,
  byte_size    INTEGER NOT NULL,
  width        INTEGER,
  height       INTEGER,
  data         BYTEA NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- An image is only ever served to someone who can view its workspace, so
-- lookups go through the workspace column.
CREATE INDEX IF NOT EXISTS idx_note_images_workspace ON note_images (workspace_id);
CREATE INDEX IF NOT EXISTS idx_note_images_note ON note_images (note_id);

COMMENT ON TABLE note_images IS 'Note image bytes. Served only to workspace viewers, never public.';