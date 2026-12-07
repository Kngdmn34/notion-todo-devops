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

interface UserRow {
  id: string;
  email: string;
  display_name: string;
  email_verified: boolean;
}

interface UserRowWithHash extends UserRow {
  password_hash: string;
}

function signToken(userId: string): string {
  return jwt.sign({ userId }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

function generateVerificationToken(): string {
  return crypto.randomBytes(32).toString('hex');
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

      res.status(200).json({
        user: { id: user.id, email: user.email, displayName: user.display_name },
        token: signToken(user.id),
      });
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
