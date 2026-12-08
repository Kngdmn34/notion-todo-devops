-- API keys for machine-to-machine (service account) authentication.
-- Keys are hashed before storage; only the plaintext value is shown once at creation.

CREATE TABLE IF NOT EXISTS api_keys (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL,
  key_hash    TEXT NOT NULL UNIQUE,
  user_id     UUID REFERENCES users(id) ON DELETE CASCADE,
  scopes      TEXT[] NOT NULL DEFAULT '{}',
  last_used_at TIMESTAMPTZ,
  expires_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_api_keys_user_id ON api_keys (user_id);
CREATE INDEX IF NOT EXISTS idx_api_keys_hash ON api_keys (key_hash);
CREATE INDEX IF NOT EXISTS idx_api_keys_expires_at ON api_keys (expires_at);

COMMENT ON TABLE api_keys IS 'API keys for programmatic (machine-to-machine) access.';
COMMENT ON COLUMN api_keys.key_hash IS 'SHA-256 hash of the API key (never store plaintext).';
COMMENT ON COLUMN api_keys.scopes IS 'Permission scopes (e.g., {read,write,admin}).';
COMMENT ON COLUMN api_keys.last_used_at IS 'Last time the key was used to authenticate a request.';