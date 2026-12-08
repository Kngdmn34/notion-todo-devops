import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth';
import { scopeFromAuthContext } from '../services/workspaceAccess';
import { HttpError } from '../middleware/errorHandler';
import { query } from '../db/pool';

export const tasksReorderRouter = Router();

const reorderSchema = z.object({
  taskId: z.string().uuid(),
  newPosition: z.coerce.number().int().min(0),
});

/** PATCH /api/v1/tasks/:id/reorder — change a task's position within its workspace. */
tasksReorderRouter.patch(
  '/:id/reorder',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
      const { newPosition } = reorderSchema.parse(req.body);

      const scope = scopeFromAuthContext(req.authContext);
      if (!scope) {
        throw new HttpError(401, 'Unauthorized');
      }

      const result = await query<{ workspace_id: string }>(
        `SELECT workspace_id FROM tasks WHERE id = $1`,
        [id],
      );
      const row = result.rows[0];
      if (!row) {
        throw new HttpError(404, 'Task not found');
      }

      const scopeCheck = await query<{ id: string }>(
        `SELECT id FROM workspaces WHERE id = $1 AND ${scope.mode === 'guest' ? 'guest_session_id' : 'owner_id'} = $2`,
        [row.workspace_id, scope.mode === 'guest' ? scope.guestSessionId : scope.userId],
      );
      if (!scopeCheck.rows[0]) {
        throw new HttpError(404, 'Task not found');
      }

      await query(
        `UPDATE tasks SET position = $1 WHERE id = $2`,
        [newPosition, id],
      );

      res.status(200).json({ id, position: newPosition });
    } catch (err) {
      next(err);
    }
  },
);