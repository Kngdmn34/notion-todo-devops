import { Router, type NextFunction, type Request, type Response } from 'express';
import { query } from '../db/pool';
import { HttpError } from '../middleware/errorHandler';

/** Unauthenticated image serving by unguessable slug. */
export const publicNotesRouter = Router();

publicNotesRouter.get('/notes/images/:slug', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const slug = String(req.params.slug ?? '');
    if (!/^[a-f0-9]{32}$/.test(slug)) {
      throw new HttpError(404, 'Image not found');
    }
    const found = await query<{ mime_type: string; data: Buffer }>(
      `SELECT mime_type, data FROM note_images WHERE public_slug = $1`,
      [slug],
    );
    const row = found.rows[0];
    if (!row) throw new HttpError(404, 'Image not found');

    res.setHeader('Content-Type', row.mime_type);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    // Helmet defaults to same-origin, which blocks an <img> on the frontend
    // origin even though CORS allows the fetch. These bytes are inert images.
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Content-Disposition', 'inline');
    res.send(row.data);
  } catch (err) {
    next(err);
  }
});