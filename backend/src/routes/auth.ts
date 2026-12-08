import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { query } from '../db/pool';
import { env } from '../config/env';
import { HttpError } from '../middleware/errorHandler';
import { requireAuth } from '../middleware/auth';

export const authRouter = Router();

const registerSchema = z.object({
  displayName: z.string().trim().min(1).max(80).optional(),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(200),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(200),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
});

const resetPasswordSchema = z.object({
  token: z.string().min(1),
  password: z.string().min(8).max(200),
});

interface UserRow {
  id: string;
  email: string;
  display_name: string;
  email_verified: boolean;
}

interface UserRowWithHash extends UserRow {
  password_hash: string;
}

function signAccessToken(userId: string): string {
  return jwt.sign({ userId, type: 'access' }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

function signRefreshToken(userId: string): string {
  return jwt.sign({ userId, type: 'refresh' }, env.JWT_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

function generateVerificationToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Dev-mode email delivery: no external SMTP service required.
 * Logs the verification link to stdout so it can be copied and opened locally.
 * Replace this with a real transporter (Resend, SendGrid, SES, etc.) in production.
 */
async function sendVerificationEmail(email: string, token: string): Promise<void> {
  const verifyUrl = `${env.API_BASE_URL ?? 'http://127.0.0.1:4000'}/api/v1/auth/verify-email?token=${token}`;
  console.log('\n────────────────────────────────────────────────────────');
  console.log(`[DEV EMAIL] Email verification for ${email}`);
  console.log(`Verify link: ${verifyUrl}`);
  console.log('────────────────────────────────────────────────────────\n');
}

/**
 * Dev-mode password reset delivery: logs reset link to stdout.
 */
async function sendPasswordResetEmail(email: string, token: string): Promise<void> {
  const resetUrl = `${env.API_BASE_URL ?? 'http://127.0.0.1:4000'}/api/v1/auth/reset-password?token=${token}`;
  console.log('\n────────────────────────────────────────────────────────');
  console.log(`[DEV EMAIL] Password reset for ${email}`);
  console.log(`Reset link: ${resetUrl}`);
  console.log('────────────────────────────────────────────────────────\n');
}

authRouter.post(
  '/register',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { displayName, email, password } = registerSchema.parse(req.body);
      const hashedPassword = await bcrypt.hash(password, 10);
      const name = displayName ?? email.split('@')[0];

      const result = await query<UserRow>(
        `INSERT INTO users (email, password_hash, display_name, email_verified)
         VALUES ($1, $2, $3, FALSE)
         RETURNING id, email, display_name, email_verified`,
        [email, hashedPassword, name],
      );

      const user = result.rows[0];
      if (!user) {
        throw new HttpError(500, 'Failed to create user');
      }

      // Generate and store a single-use email verification token.
      const token = generateVerificationToken();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(); // 24h
      await query(
        `UPDATE users
         SET email_verification_token = $1,
             email_verification_expires_at = $2
         WHERE id = $3`,
        [token, expiresAt, user.id],
      );

      // Send the verification email (dev mode: logged to console).
      await sendVerificationEmail(email, token);

      // Bootstrap a personal workspace for unverified users too; they land in
      // a real workspace once they verify and sign in.
      try {
        await query(
          `INSERT INTO workspaces (name, slug, icon, is_personal, owner_id)
           VALUES ($1, $2, '📝', TRUE, $3)`,
          [`${name}'s Workspace`, 'home', user.id],
        );
      } catch (wsErr) {
        if ((wsErr as { code?: string }).code !== '23505') {
          console.error('Failed to bootstrap user workspace:', wsErr);
        }
      }

      res.status(201).json({
        user: { id: user.id, email: user.email, displayName: user.display_name },
        emailVerified: false,
        message: 'Account created. Please verify your email before signing in.',
      });
    } catch (err) {
      if (
        typeof (err as { code?: string }).code === 'string' &&
        (err as { code: string }).code === '23505'
      ) {
        next(new HttpError(409, 'An account with this email already exists'));
        return;
      }
      next(err);
    }
  },
);

authRouter.post(
  '/login',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { email, password } = loginSchema.parse(req.body);
      const result = await query<UserRowWithHash>(
        'SELECT id, email, display_name, password_hash, email_verified FROM users WHERE LOWER(email) = $1',
        [email],
      );
      const user = result.rows[0];

      const valid = user
        ? await bcrypt.compare(password, user.password_hash)
        : await bcrypt.compare(password, '$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinv');

      if (!user || !valid) {
        throw new HttpError(401, 'Invalid credentials');
      }

      if (!user.email_verified) {
        throw new HttpError(
          403,
          'Email not verified. Check your inbox for the verification link before signing in.',
        );
      }

      // Issue short-lived access token + long-lived refresh token.
      const accessToken = signAccessToken(user.id);
      const refreshTokenPlain = signRefreshToken(user.id);
      const refreshTokenHash = hashToken(refreshTokenPlain);
      const refreshExpiresAt = new Date(
        Date.now() + 7 * 24 * 60 * 60 * 1000,
      ).toISOString(); // 7 days

      await query(
        `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
         VALUES ($1, $2, $3)`,
        [user.id, refreshTokenHash, refreshExpiresAt],
      );

      res.status(200).json({
        user: { id: user.id, email: user.email, displayName: user.display_name },
        token: accessToken,
        refreshToken: refreshTokenPlain,
      });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post(
  '/refresh',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { refreshToken } = refreshSchema.parse(req.body);

      // Verify the JWT signature and expiry.
      let decoded: { userId: string; type: string };
      try {
        decoded = jwt.verify(refreshToken, env.JWT_SECRET) as {
          userId: string;
          type: string;
        };
      } catch {
        throw new HttpError(401, 'Invalid or expired refresh token');
      }

      if (decoded.type !== 'refresh') {
        throw new HttpError(401, 'Invalid token type');
      }

      // Look up the refresh token hash and verify it hasn't been used/revoked.
      const tokenHash = hashToken(refreshToken);
      const result = await query<{ id: string; user_id: string; expires_at: Date }>(
        `SELECT id, user_id, expires_at FROM refresh_tokens
         WHERE token_hash = $1 AND expires_at > NOW()`,
        [tokenHash],
      );

      const stored = result.rows[0];
      if (!stored) {
        throw new HttpError(401, 'Refresh token not found or expired');
      }

      // Rotation: delete the used token and issue a new pair.
      await query('DELETE FROM refresh_tokens WHERE id = $1', [stored.id]);

      const newAccessToken = signAccessToken(stored.user_id);
      const newRefreshTokenPlain = signRefreshToken(stored.user_id);
      const newRefreshTokenHash = hashToken(newRefreshTokenPlain);
      const newRefreshExpiresAt = new Date(
        Date.now() + 7 * 24 * 60 * 60 * 1000,
      ).toISOString();

      await query(
        `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
         VALUES ($1, $2, $3)`,
        [stored.user_id, newRefreshTokenHash, newRefreshExpiresAt],
      );

      res.status(200).json({
        token: newAccessToken,
        refreshToken: newRefreshTokenPlain,
      });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post(
  '/logout',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Revoke all refresh tokens for the current user (full logout).
      await query('DELETE FROM refresh_tokens WHERE user_id = $1', [
        req.authContext?.userId,
      ]);
      res.status(200).json({ message: 'Logged out successfully' });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post(
  '/forgot-password',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { email } = forgotPasswordSchema.parse(req.body);

      const result = await query<{ id: string }>(
        'SELECT id FROM users WHERE LOWER(email) = $1',
        [email],
      );

      // Always return success to prevent email enumeration.
      if (!result.rows[0]) {
        res.status(200).json({
          message: 'If an account exists, a reset link has been logged to server output.',
        });
        return;
      }

      const userId = result.rows[0].id;
      const token = generateVerificationToken();
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hour

      await query(
        `UPDATE users
         SET email_verification_token = $1,
             email_verification_expires_at = $2
         WHERE id = $3`,
        [token, expiresAt, userId],
      );

      await sendPasswordResetEmail(email, token);

      res.status(200).json({
        message: 'If an account exists, a reset link has been logged to server output.',
      });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post(
  '/reset-password',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { token, password } = resetPasswordSchema.parse(req.body);

      const result = await query<{ id: string }>(
        `SELECT id FROM users
         WHERE email_verification_token = $1
           AND email_verification_expires_at > NOW()`,
        [token],
      );

      const user = result.rows[0];
      if (!user) {
        throw new HttpError(400, 'Invalid or expired reset token');
      }

      const hashedPassword = await bcrypt.hash(password, 10);

      await query(
        `UPDATE users
         SET password_hash = $1,
             email_verification_token = NULL,
             email_verification_expires_at = NULL
         WHERE id = $2`,
        [hashedPassword, user.id],
      );

      // Revoke all refresh tokens so the attacker can't keep using old sessions.
      await query('DELETE FROM refresh_tokens WHERE user_id = $1', [user.id]);

      res.status(200).json({ message: 'Password reset successfully. Please sign in again.' });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.get(
  '/verify-email',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { token } = req.query;
      if (typeof token !== 'string') {
        throw new HttpError(400, 'Verification token is required');
      }

      const result = await query<{ id: string; email_verified: boolean }>(
        `SELECT id, email_verified FROM users
         WHERE email_verification_token = $1
           AND email_verification_expires_at > NOW()`,
        [token],
      );

      const user = result.rows[0];
      if (!user) {
        throw new HttpError(400, 'Invalid or expired verification token');
      }

      if (user.email_verified) {
        res.status(200).json({ message: 'Email already verified. You can sign in now.' });
        return;
      }

      await query(
        `UPDATE users
         SET email_verified = TRUE,
             email_verification_token = NULL,
             email_verification_expires_at = NULL
         WHERE id = $1`,
        [user.id],
      );

      res.status(200).json({ message: 'Email verified successfully. You can sign in now.' });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.get(
  '/me',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await query<UserRow>(
        'SELECT id, email, display_name, email_verified FROM users WHERE id = $1',
        [req.authContext?.userId],
      );
      const user = result.rows[0];
      if (!user) {
        throw new HttpError(404, 'User not found');
      }
      res.status(200).json({
        user: {
          id: user.id,
          email: user.email,
          displayName: user.display_name,
          emailVerified: user.email_verified,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);