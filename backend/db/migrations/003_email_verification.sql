-- Email verification for registered users.
-- Adds email_verified flag and a single-use verification token to users.
-- Registration creates the user unverified; login is blocked until verified.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS email_verification_token TEXT;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS email_verification_expires_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_users_email_verification_token
  ON users (email_verification_token)
  WHERE email_verification_token IS NOT NULL;

-- Comments for clarity (PostgreSQL stores them separately from DDL):
COMMENT ON COLUMN users.email_verified IS 'True once the user has confirmed their email via /auth/verify-email.';
COMMENT ON COLUMN users.email_verification_token IS 'Single-use token emailed to the user for email confirmation.';
COMMENT ON COLUMN users.email_verification_expires_at IS 'Expiry timestamp for the email verification token.';