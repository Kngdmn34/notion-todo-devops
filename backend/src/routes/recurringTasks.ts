import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { requireAuth, requireSession } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';
import { query } from '../db/pool';
import { scopeFromAuthContext } from '../services/workspaceAccess';
import { assertTaskAccess } from '../services/workspaceAccess';

export const recurringTasksRouter = Router();

recurringTasksRouter.use(requireSession);

const setRecurrenceSchema = z.object({
  rule: z.enum(['daily', 'weekly', 'monthly']),
});

const upsertRecurrenceSchema = z.object({
  taskId: z.string().uuid(),
  rule: z.enum(['daily', 'weekly', 'monthly']),
});

/** POST /api/v1/tasks/:id/recurrence — set recurring schedule on a task. */
recurringTasksRouter.post(
  '/:taskId/recurrence',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { taskId } = z.object({ taskId: z.string().uuid() }).parse(req.params);
      const { rule } = setRecurrenceSchema.parse(req.body);

      const scope = scopeFromAuthContext(req.authContext);
      if (!scope) {
        throw new HttpError(401, 'Unauthorized');
      }
      await assertTaskAccess(taskId, scope);

      const now = new Date();
      let nextDue = new Date(now);
      if (rule === 'daily') nextDue.setDate(nextDue.getDate() + 1);
      if (rule === 'weekly') nextDue.setDate(nextDue.getDate() + 7);
      if (rule === 'monthly') nextDue.setMonth(nextDue.getMonth() + 1);

      await query(
        `INSERT INTO task_recurrence (task_id, recurrence_rule, next_due_at)
         VALUES ($1, $2, $3)
         ON CONFLICT (task_id) DO UPDATE SET
           recurrence_rule = EXCLUDED.recurrence_rule,
           next_due_at = EXCLUDED.next_due_at`,
        [taskId, rule, nextDue.toISOString()],
      );

      res.status(200).json({ message: 'Recurrence set', rule, nextDue: nextDue.toISOString() });
    } catch (err) {
      next(err);
    }
  },
);

/** DELETE /api/v1/tasks/:id/recurrence — remove recurring schedule. */
recurringTasksRouter.delete(
  '/:taskId/recurrence',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { taskId } = z.object({ taskId: z.string().uuid() }).parse(req.params);

      const scope = scopeFromAuthContext(req.authContext);
      if (!scope) {
        throw new HttpError(401, 'Unauthorized');
      }
      await assertTaskAccess(taskId, scope);

      await query('DELETE FROM task_recurrence WHERE task_id = $1', [taskId]);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },
);

/** GET /api/v1/recurring/due — list tasks due for recurrence generation (cron job target). */
recurringTasksRouter.get(
  '/due',
  async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const now = new Date().toISOString();
      const result = await query(
        `SELECT tr.task_id, tr.recurrence_rule, t.title, t.workspace_id, t.status, t.priority, t.properties
         FROM task_recurrence tr
         JOIN tasks t ON t.id = tr.task_id
         WHERE tr.next_due_at <= $1`,
        [now],
      );
      res.status(200).json({ due: result.rows });
    } catch (err) {
      next(err);
    }
  },
);