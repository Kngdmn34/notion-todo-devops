import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { requireAuth, requireSession } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';
import { query } from '../db/pool';
import { scopeFromAuthContext } from '../services/workspaceAccess';
import { assertTaskAccess } from '../services/workspaceAccess';

export const taskDependenciesRouter = Router();

taskDependenciesRouter.use(requireSession);

const addDependencySchema = z.object({
  taskId: z.string().uuid(),
  dependsOnId: z.string().uuid(),
});

/** GET /api/v1/tasks/:id/dependencies — list dependencies of a task. */
taskDependenciesRouter.get(
  '/:taskId/dependencies',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { taskId } = z.object({ taskId: z.string().uuid() }).parse(req.params);

      const scope = scopeFromAuthContext(req.authContext);
      if (!scope) {
        throw new HttpError(401, 'Unauthorized');
      }
      await assertTaskAccess(taskId, scope);

      const result = await query(
        `SELECT td.depends_on_id AS dependencyId,
                t.title AS dependencyTitle,
                t.status AS dependencyStatus
         FROM task_dependencies td
         JOIN tasks t ON t.id = td.depends_on_id
         WHERE td.task_id = $1`,
        [taskId],
      );
      res.status(200).json({ dependencies: result.rows });
    } catch (err) {
      next(err);
    }
  },
);

/** POST /api/v1/tasks/:id/dependencies — add a dependency (prerequisite) to a task. */
taskDependenciesRouter.post(
  '/:taskId/dependencies',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { taskId } = z.object({ taskId: z.string().uuid() }).parse(req.params);
      const { dependsOnId } = addDependencySchema.parse(req.body);

      const scope = scopeFromAuthContext(req.authContext);
      if (!scope) {
        throw new HttpError(401, 'Unauthorized');
      }
      await assertTaskAccess(taskId, scope, 'edit');
      await assertTaskAccess(dependsOnId, scope, 'edit');

      if (taskId === dependsOnId) {
        throw new HttpError(400, 'A task cannot depend on itself');
      }

      await query(
        `INSERT INTO task_dependencies (task_id, depends_on_id)
         VALUES ($1, $2)
         ON CONFLICT (task_id, depends_on_id) DO NOTHING`,
        [taskId, dependsOnId],
      );
      res.status(201).json({ message: 'Dependency added' });
    } catch (err) {
      next(err);
    }
  },
);

/** DELETE /api/v1/tasks/:id/dependencies/:dependsOnId — remove a dependency. */
taskDependenciesRouter.delete(
  '/:taskId/dependencies/:dependsOnId',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { taskId, dependsOnId } = z
        .object({ taskId: z.string().uuid(), dependsOnId: z.string().uuid() })
        .parse(req.params);

      const scope = scopeFromAuthContext(req.authContext);
      if (!scope) {
        throw new HttpError(401, 'Unauthorized');
      }
      await assertTaskAccess(taskId, scope, 'edit');

      await query(
        'DELETE FROM task_dependencies WHERE task_id = $1 AND depends_on_id = $2',
        [taskId, dependsOnId],
      );
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },
);

/** GET /api/v1/tasks/:id/dependents — list tasks that depend on this task. */
taskDependenciesRouter.get(
  '/:taskId/dependents',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { taskId } = z.object({ taskId: z.string().uuid() }).parse(req.params);

      const scope = scopeFromAuthContext(req.authContext);
      if (!scope) {
        throw new HttpError(401, 'Unauthorized');
      }
      await assertTaskAccess(taskId, scope);

      const result = await query(
        `SELECT td.task_id AS dependentId,
                t.title AS dependentTitle,
                t.status AS dependentStatus
         FROM task_dependencies td
         JOIN tasks t ON t.id = td.task_id
         WHERE td.depends_on_id = $1`,
        [taskId],
      );
      res.status(200).json({ dependents: result.rows });
    } catch (err) {
      next(err);
    }
  },
);