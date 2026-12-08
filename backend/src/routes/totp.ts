import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import crypto from 'node:crypto';
import { requireAuth } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';
import { query } from '../db/pool';

export const totpRouter = Router();

totpRouter.use(requireAuth);

const enableTotpSchema = z.object({
  code: z.string().length(6),
});

const verifyTotpSchema = z.object({
  code: z.string().length(6),
});

const BASE32_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32ToHex(base32: string): string {
  let bits = '';
  let hex = '';
  for (let i = 0; i < base32.length; i++) {
    const ch = base32[i];
    if (ch === undefined) continue;
    const val = BASE32_CHARS.indexOf(ch.toUpperCase());
    if (val === -1) continue;
    bits += val.toString(2).padStart(5, '0');
  }
  for (let i = 0; i + 4 <= bits.length; i += 4) {
    hex += parseInt(bits.substring(i, i + 4), 2).toString(16);
  }
  return hex;
}

function generateTOTP(hexSecret: string, timeStep = 30): string {
  let time = Math.floor(Date.now() / 1000 / timeStep);
  const timeBuffer = Buffer.alloc(8);
  for (let i = 7; i >= 0; i--) {
    timeBuffer[i] = time & 0xff;
    time = Math.floor(time / 256);
  }
  const hmac = crypto
    .createHmac('sha1', Buffer.from(hexSecret, 'hex'))
    .update(timeBuffer)
    .digest();
  const lastByte = hmac[hmac.length - 1] ?? 0;
  const offset = lastByte & 0xf;
  const b0 = hmac[offset] ?? 0;
  const b1 = hmac[offset + 1] ?? 0;
  const b2 = hmac[offset + 2] ?? 0;
  const b3 = hmac[offset + 3] ?? 0;
  const binary =
    ((b0 & 0x7f) << 24) |
    (b1 << 16) |
    (b2 << 8) |
    b3;
  const otp = (binary % 1000000).toString().padStart(6, '0');
  return otp;
}

function generateRandomBase32(length = 16): string {
  const bytes = crypto.randomBytes(length);
  let result = '';
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if (b === undefined) continue;
    result += BASE32_CHARS[b % BASE32_CHARS.length];
  }
  return result;
}

/** POST /api/v1/totp/setup — generate TOTP secret and backup codes. */
totpRouter.post(
  '/setup',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = res.locals.userId as string | undefined;
      if (!userId) {
        throw new HttpError(401, 'Unauthorized');
      }
      const secret = generateRandomBase32(16);
      const backupCodes = Array.from({ length: 8 }, () =>
        crypto.randomBytes(4).toString('hex'),
      );

      await query(
        `INSERT INTO user_totp (user_id, secret, backup_codes)
         VALUES ($1, $2, $3)
         ON CONFLICT (user_id) DO UPDATE SET secret = EXCLUDED.secret, backup_codes = EXCLUDED.backup_codes`,
        [userId, secret, backupCodes],
      );

      res.status(200).json({
        secret,
        backupCodes,
        otpauthUrl: `otpauth://totp/NotionTodo:${encodeURIComponent(userId)}?secret=${secret}&issuer=NotionTodo`,
      });
    } catch (err) {
      next(err);
    }
  },
);

/** POST /api/v1/totp/verify — verify TOTP code and enable 2FA. */
totpRouter.post(
  '/verify',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = res.locals.userId as string | undefined;
      if (!userId) {
        throw new HttpError(401, 'Unauthorized');
      }
      const { code } = verifyTotpSchema.parse(req.body);

      const result = await query<{ secret: string }>(
        'SELECT secret FROM user_totp WHERE user_id = $1',
        [userId],
      );
      const row = result.rows[0];
      if (!row) {
        throw new HttpError(404, 'TOTP not set up');
      }

      const hexSecret = base32ToHex(row.secret);
      const expected = generateTOTP(hexSecret);
      if (code !== expected) {
        throw new HttpError(400, 'Invalid verification code');
      }

      res.status(200).json({ message: 'TOTP enabled successfully' });
    } catch (err) {
      next(err);
    }
  },
);

/** POST /api/v1/totp/disable — disable 2FA. */
totpRouter.post(
  '/disable',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = res.locals.userId as string | undefined;
      if (!userId) {
        throw new HttpError(401, 'Unauthorized');
      }
      await query('DELETE FROM user_totp WHERE user_id = $1', [userId]);
      res.status(200).json({ message: 'TOTP disabled' });
    } catch (err) {
      next(err);
    }
  },
);