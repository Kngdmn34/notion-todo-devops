-- Notes: standalone documents scoped to a workspace.
--
-- A note is a list of blocks, not HTML. Storing blocks keeps the data
-- queryable and makes rendering a whitelist rather than a sanitizer: the
-- client never receives markup it has to trust.

CREATE TABLE IF NOT EXISTS notes (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id     UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  parent_note_id   UUID REFERENCES notes(id) ON DELETE CASCADE,
  title            TEXT NOT NULL DEFAULT '',
  icon             TEXT NOT NULL DEFAULT '📄',
  -- [{ id, type, text, level?, children?, url?, caption?, checked? }]
  blocks           JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_archived      BOOLEAN NOT NULL DEFAULT FALSE,
  position         INTEGER NOT NULL DEFAULT 0,
  created_by       UUID REFERENCES users(id) ON DELETE SET NULL,
  created_by_guest UUID REFERENCES guest_sessions(id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notes_workspace ON notes (workspace_id, position);
CREATE INDEX IF NOT EXISTS idx_notes_parent ON notes (parent_note_id);

-- Case-insensitive search over title and block text.
CREATE INDEX IF NOT EXISTS idx_notes_title_trgm ON notes (lower(title));

CREATE OR REPLACE FUNCTION set_notes_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_notes_updated_at ON notes;
CREATE TRIGGER trg_notes_updated_at
  BEFORE UPDATE ON notes
  FOR EACH ROW EXECUTE FUNCTION set_notes_updated_at();

COMMENT ON TABLE notes IS 'Standalone documents; blocks are a typed JSON array, never HTML.';
COMMENT ON COLUMN notes.blocks IS 'Typed block array. Renderer whitelists block types.';