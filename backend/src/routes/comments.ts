import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { requireSession } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';
import { query } from '../db/pool';
import {
  assertTaskAccess,
  scopeFromAuthContext,
} from '../services/workspaceAccess';

export const commentsRouter = Router();

commentsRouter.use(requireSession);

const createCommentSchema = z.object({
  body: z.string().trim().min(1).max(5000),
});

/** GET /tasks/:taskId/comments — list comments for a task. */
commentsRouter.get(
  '/tasks/:taskId/comments',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const taskId = req.params.taskId as string | undefined;
      if (!taskId || !z.string().uuid().safeParse(taskId).success) {
        throw new HttpError(400, 'Invalid task ID');
      }

      // Verify task access.
      const scope = scopeFromAuthContext(req.authContext);
      if (!scope) {
        throw new HttpError(401, 'Unauthorized');
      }
      await assertTaskAccess(taskId, scope);

      const result = await query(
        `SELECT id, task_id, user_id, guest_session_id, body, created_at, updated_at
         FROM task_comments
         WHERE task_id = $1
         ORDER BY created_at ASC`,
        [taskId],
      );
      res.status(200).json({ comments: result.rows });
    } catch (err) {
      next(err);
    }
  },
);

/** POST /api/v1/tasks/:taskId/comments — create a comment. */
commentsRouter.post(
  '/tasks/:taskId/comments',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { taskId } = z.object({ taskId: z.string().uuid() }).parse(req.params);
      const { body } = createCommentSchema.parse(req.body);

      const scope = scopeFromAuthContext(req.authContext);
      if (!scope) {
        throw new HttpError(401, 'Unauthorized');
      }
      await assertTaskAccess(taskId, scope, 'comment');

      const userId = scope.mode === 'user' ? scope.userId : null;
      const guestSessionId =
        scope.mode === 'guest' ? scope.guestSessionId : null;

      const result = await query(
        `INSERT INTO task_comments (task_id, user_id, guest_session_id, body)
         VALUES ($1, $2, $3, $4)
         RETURNING id, task_id, user_id, guest_session_id, body, created_at, updated_at`,
        [taskId, userId, guestSessionId, body],
      );

      const inserted = result.rows[0];
      if (!inserted) {
        throw new HttpError(500, 'Failed to create comment');
      }

      // Activity feed entry.
      await query(
        `INSERT INTO activity_feed (task_id, user_id, guest_session_id, action, details)
         VALUES ($1, $2, $3, 'comment.created', $4)`,
        [
          taskId,
          userId,
          guestSessionId,
          JSON.stringify({ commentId: inserted.id, bodyLength: body.length }),
        ],
      );

      res.status(201).json({ comment: inserted });
    } catch (err) {
      next(err);
    }
  },
);