-- Two-factor authentication (TOTP) for registered users.
-- Stores TOTP secret and recovery codes; verified at login after password check.

CREATE TABLE IF NOT EXISTS user_totp (
  user_id          UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  secret           TEXT NOT NULL,
  backup_codes     TEXT[] NOT NULL DEFAULT '{}',
  enabled_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_used_at     TIMESTAMPTZ
);

COMMENT ON TABLE user_totp IS 'TOTP two-factor authentication state per user.';
COMMENT ON COLUMN user_totp.secret IS 'Base32-encoded TOTP secret key.';
COMMENT ON COLUMN user_totp.backup_codes IS 'Array of single-use backup codes (hashed in production).';

-- Recovery codes for account lockout scenarios.
CREATE TABLE IF NOT EXISTS totp_backup_codes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash   TEXT NOT NULL,
  used_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_totp_backup_codes_user_id ON totp_backup_codes (user_id);
CREATE INDEX IF NOT EXISTS idx_totp_backup_codes_hash ON totp_backup_codes (code_hash);

COMMENT ON TABLE totp_backup_codes IS 'Single-use backup codes for TOTP account recovery.';