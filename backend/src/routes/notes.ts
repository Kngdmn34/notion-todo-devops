import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { requireSession } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';
import { env } from '../config/env';
import { query, withTransaction } from '../db/pool';
import {
  resolveOwnedWorkspace,
  scopeFromAuthContext,
} from '../services/workspaceAccess';
import {
  createNoteSchema,
  isSafeImageUrl,
  updateNoteSchema,
  type NoteBlock,
} from '../services/notes';
import { MAX_IMAGE_BYTES, detectMime } from '../services/noteImages';

const uploadImageSchema = z.object({
  workspaceId: z.string().uuid().optional(),
  // Required: an image with no note is unreachable for deletion and would leak
  // bytes forever. Attachment is what makes the image findable later.
  noteId: z.string().uuid(),
  mimeType: z.string().max(64).optional(),
  data: z.string().min(1),
});

export const notesRouter = Router();

notesRouter.use(requireSession);

function getScope(req: Request) {
  const scope = scopeFromAuthContext(req.authContext);
  if (!scope) {
    throw new HttpError(401, 'Unauthorized');
  }
  return scope;
}

interface NoteRow {
  id: string;
  workspace_id: string;
  parent_note_id: string | null;
  title: string;
  icon: string;
  blocks: NoteBlock[];
  is_archived: boolean;
  position: number;
  created_at: string;
  updated_at: string;
}

const NOTE_COLUMNS = [
  'id', 'workspace_id', 'parent_note_id', 'title', 'icon', 'blocks',
  'is_archived', 'position', 'created_at', 'updated_at',
].join(', ');

/**
 * Image sources are re-validated on read as well as on write: a row written
 * before this check existed must not be able to reach the renderer.
 */
function sanitizeBlocks(blocks: NoteBlock[]): NoteBlock[] {
  return blocks.map((block) => {
    if (block.type !== 'image') return block;
    const safe = Boolean(block.url) && isSafeImageUrl(block.url as string);
    return safe ? block : { ...block, url: undefined };
  });
}

function mapNoteRow(row: NoteRow) {
  const blocks = Array.isArray(row.blocks) ? row.blocks : [];
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    parentNoteId: row.parent_note_id,
    title: row.title,
    icon: row.icon,
    blocks: sanitizeBlocks(blocks),
    isArchived: row.is_archived,
    position: row.position,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** GET /notes?workspaceId= - list notes in a workspace. */
notesRouter.get(
  '/',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const scope = getScope(req);
      const workspaceId = String(req.query.workspaceId ?? '');
      if (!z.string().uuid().safeParse(workspaceId).success) {
        throw new HttpError(400, 'workspaceId must be a UUID');
      }
      // Reading a note needs only view access to its workspace.
      await resolveOwnedWorkspace(workspaceId, scope, false, 'view');

      const result = await query<NoteRow>(
        `SELECT ${NOTE_COLUMNS} FROM notes
         WHERE workspace_id = $1 AND is_archived = FALSE
         ORDER BY position ASC, created_at ASC`,
        [workspaceId],
      );
      res.json({ notes: result.rows.map(mapNoteRow) });
    } catch (err) {
      next(err);
    }
  },
);

/** POST /notes - create a note. */
notesRouter.post(
  '/',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const scope = getScope(req);
      const input = createNoteSchema.parse(req.body ?? {});

      // Writing needs edit rights, exactly like creating a task.
      const resolved = await resolveOwnedWorkspace(
        input.workspaceId ?? '',
        scope,
        true,
        'edit',
      );

      const userId = scope.mode === 'user' ? scope.userId : null;
      const guestId = scope.mode === 'guest' ? scope.guestSessionId : null;

      const result = await query<NoteRow>(
        `INSERT INTO notes (workspace_id, parent_note_id, title, icon, blocks,
                            created_by, created_by_guest)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7)
         RETURNING ${NOTE_COLUMNS}`,
        [
          resolved,
          input.parentNoteId ?? null,
          input.title ?? '',
          input.icon ?? '\u{1F4C4}',
          JSON.stringify(input.blocks ?? []),
          userId,
          guestId,
        ],
      );
      const created = result.rows[0];
      if (!created) throw new HttpError(500, 'Failed to create note');
      res.status(201).json({ note: mapNoteRow(created) });
    } catch (err) {
      next(err);
    }
  },
);

/** PATCH /notes/:noteId - update title, icon, blocks, or position. */
notesRouter.patch(
  '/:noteId',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const scope = getScope(req);
      const noteId = req.params.noteId as string;
      if (!z.string().uuid().safeParse(noteId).success) {
        throw new HttpError(400, 'Invalid note ID');
      }

      const existing = await query<{ workspace_id: string }>(
        `SELECT workspace_id FROM notes WHERE id = $1`,
        [noteId],
      );
      const row = existing.rows[0];
      if (!row) throw new HttpError(404, 'Note not found');
      await resolveOwnedWorkspace(row.workspace_id, scope, false, 'edit');

      const input = updateNoteSchema.parse(req.body ?? {});
      const updates: string[] = [];
      const params: unknown[] = [];

      const push = (column: string, value: unknown) => {
        params.push(value);
        updates.push(`${column} = $${params.length}`);
      };

      if (input.title !== undefined) push('title', input.title);
      if (input.icon !== undefined) push('icon', input.icon);
      if (input.isArchived !== undefined) push('is_archived', input.isArchived);
      if (input.position !== undefined) push('position', input.position);
      if (input.blocks !== undefined) {
        params.push(JSON.stringify(input.blocks));
        updates.push(`blocks = $${params.length}::jsonb`);
      }

      if (updates.length === 0) {
        throw new HttpError(400, 'No fields provided to update');
      }

      params.push(noteId);
      // Same rule as reads: an archived note is gone, so it cannot be edited.
      const result = await query<NoteRow>(
        `UPDATE notes SET ${updates.join(', ')} WHERE id = $${params.length}
           AND is_archived = FALSE
         RETURNING ${NOTE_COLUMNS}`,
        params,
      );
      const updated = result.rows[0];
      if (!updated) throw new HttpError(404, 'Note not found');
      res.json({ note: mapNoteRow(updated) });
    } catch (err) {
      next(err);
    }
  },
);

/** DELETE /notes/:noteId - archive a note (recoverable). */
notesRouter.delete(
  '/:noteId',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const scope = getScope(req);
      const noteId = req.params.noteId as string;
      if (!z.string().uuid().safeParse(noteId).success) {
        throw new HttpError(400, 'Invalid note ID');
      }
      const existing = await query<{ workspace_id: string }>(
        `SELECT workspace_id FROM notes WHERE id = $1`,
        [noteId],
      );
      const row = existing.rows[0];
      if (!row) throw new HttpError(404, 'Note not found');
      await resolveOwnedWorkspace(row.workspace_id, scope, false, 'edit');

      // ?purge=true removes the note and its image bytes for good. Archiving is
      // the default because it is recoverable; purge exists so storage can
      // actually be reclaimed, which is impossible while the bytes have no owner.
      if (req.query.purge === 'true') {
        const purged = await withTransaction(async (tx) => {
          const images = await tx<{ count: string }>(
            `WITH removed AS (
               DELETE FROM note_images WHERE note_id = $1 RETURNING 1
             )
             SELECT count(*)::text AS count FROM removed`,
            [noteId],
          );
          await tx(`DELETE FROM notes WHERE id = $1`, [noteId]);
          return Number(images.rows[0]?.count ?? 0);
        });
        res.status(200).json({ deleted: true, imagesRemoved: purged });
        return;
      }

      await query(
        `UPDATE notes SET is_archived = TRUE WHERE id = $1`,
        [noteId],
      );
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);

/** GET /notes/:noteId - a single note. */
notesRouter.get(
  '/:noteId',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const scope = getScope(req);
      const noteId = req.params.noteId as string;
      if (!z.string().uuid().safeParse(noteId).success) {
        throw new HttpError(400, 'Invalid note ID');
      }
      // Archived notes are deleted from the user's point of view: they are
      // excluded from the list, so fetching one by id must agree.
      const result = await query<NoteRow>(
        `SELECT ${NOTE_COLUMNS} FROM notes WHERE id = $1 AND is_archived = FALSE`,
        [noteId],
      );
      const row = result.rows[0];
      if (!row) throw new HttpError(404, 'Note not found');
      await resolveOwnedWorkspace(row.workspace_id, scope, false, 'view');
      res.json({ note: mapNoteRow(row) });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /notes/images - upload one image, returned as a URL for an image block.
 *
 * The body is an { data, mimeType } envelope rather than a raw upload so the
 * client can send it with the same JSON path as everything else. Size and
 * magic bytes are both enforced here; the declared type alone is not trusted.
 */
notesRouter.post(
  '/images',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const scope = getScope(req);
      const input = uploadImageSchema.parse(req.body ?? {});
      const buffer = Buffer.from(input.data, 'base64');

      if (buffer.length === 0) {
        throw new HttpError(400, 'Image is empty');
      }
      if (buffer.length > MAX_IMAGE_BYTES) {
        throw new HttpError(413, 'Image is larger than 6 MB');
      }

      const detected = detectMime(buffer);
      if (!detected) {
        throw new HttpError(415, 'Not a supported image (png, jpeg, gif, webp)');
      }
      if (input.mimeType && input.mimeType !== detected) {
        throw new HttpError(415, 'Declared type does not match the file contents');
      }

      const workspaceId = await resolveOwnedWorkspace(
        input.workspaceId ?? '',
        scope,
        true,
        'edit',
      );

      // The note is always resolved from the authenticated scope; a client-sent
      // id is never trusted for ownership, only used to look the note up.
      const owner = await query<{ workspace_id: string }>(
        `SELECT workspace_id FROM notes WHERE id = $1 AND is_archived = FALSE`,
        [input.noteId],
      );
      if (!owner.rows[0] || owner.rows[0].workspace_id !== workspaceId) {
        throw new HttpError(404, 'Note not found');
      }
      const noteId = input.noteId;

      const inserted = await query<{ id: string; byte_size: number; public_slug: string }>(
        `INSERT INTO note_images (note_id, workspace_id, mime_type, byte_size, data, public_slug)
         VALUES ($1, $2, $3, $4, $5, encode(gen_random_bytes(16), 'hex'))
         RETURNING id, byte_size, public_slug`,
        [noteId, workspaceId, detected, buffer.length, buffer],
      );
      const row = inserted.rows[0];
      if (!row) throw new HttpError(500, 'Failed to store image');

      const base = env.API_BASE_URL.replace(/\/$/, '');
      res.status(201).json({
        image: {
          id: row.id,
          url: `${base}/api/v1/public/notes/images/${row.public_slug}`,
          mimeType: detected,
          byteSize: row.byte_size,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

/** GET /notes/images/:imageId - serve image bytes to anyone who can view the workspace. */
notesRouter.get(
  '/images/:imageId',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const scope = getScope(req);
      const imageId = req.params.imageId as string;
      if (!z.string().uuid().safeParse(imageId).success) {
        throw new HttpError(400, 'Invalid image ID');
      }

      const found = await query<{ workspace_id: string; mime_type: string; data: Buffer }>(
        `SELECT workspace_id, mime_type, data FROM note_images WHERE id = $1`,
        [imageId],
      );
      const row = found.rows[0];
      if (!row) throw new HttpError(404, 'Image not found');
      await resolveOwnedWorkspace(row.workspace_id, scope, false, 'view');

      res.setHeader('Content-Type', row.mime_type);
      res.setHeader('Cache-Control', 'private, max-age=86400');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(row.data);
    } catch (err) {
      next(err);
    }
  },
);