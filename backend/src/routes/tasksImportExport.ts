import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { requireAuth, requireSession } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';
import { query } from '../db/pool';
import { scopeFromAuthContext, listOwnedWorkspaceIds } from '../services/workspaceAccess';

export const tasksImportExportRouter = Router();

tasksImportExportRouter.use(requireSession);

const importSchema = z.object({
  tasks: z.array(
    z.object({
      title: z.string().min(1).max(240),
      notes: z.string().optional(),
      status: z.enum(['todo', 'in_progress', 'done', 'archived']).optional(),
      priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
      dueDate: z.string().optional(),
      position: z.number().int().min(0).optional(),
      tags: z.array(z.string()).optional(),
      properties: z.record(z.unknown()).optional(),
    }),
  ),
});

/** GET /api/v1/tasks/export — export all tasks in a workspace as JSON. */
tasksImportExportRouter.get(
  '/export',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const scope = scopeFromAuthContext(req.authContext);
      if (!scope) {
        throw new HttpError(401, 'Unauthorized');
      }
      const ownedIds = await listOwnedWorkspaceIds(scope);
      if (ownedIds.length === 0) {
        res.status(200).json({ tasks: [] });
        return;
      }

      const params: unknown[] = [ownedIds];
      const result = await query(
        `SELECT id, workspace_id, parent_task_id, title, description, icon,
                status, priority, position, properties, due_at, completed_at,
                is_archived, created_at, updated_at
         FROM tasks
         WHERE workspace_id = ANY($1::uuid[])
         ORDER BY position ASC, created_at ASC`,
        params,
      );

      const exportData = result.rows.map((row) => ({
        id: row.id,
        workspaceId: row.workspace_id,
        parentTaskId: row.parent_task_id,
        title: row.title,
        notes: row.description ?? '',
        icon: row.icon ?? '✅',
        status: row.status,
        priority: row.priority,
        position: row.position,
        tags: (row.properties as Record<string, unknown> | null)?.tags
          ? Array.isArray((row.properties as Record<string, unknown>).tags)
            ? (row.properties as Record<string, unknown>).tags
            : []
          : [],
        dueDate: row.due_at ? new Date(row.due_at as string).toISOString().slice(0, 10) : undefined,
        completedAt: row.completed_at ? new Date(row.completed_at as string).toISOString() : undefined,
        isArchived: row.is_archived,
        createdAt: new Date(row.created_at as string).toISOString(),
        updatedAt: new Date(row.updated_at as string).toISOString(),
      }));

      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', 'attachment; filename="tasks-export.json"');
      res.status(200).json({ tasks: exportData, exportedAt: new Date().toISOString() });
    } catch (err) {
      next(err);
    }
  },
);

/** POST /api/v1/tasks/import — import tasks from JSON. */
tasksImportExportRouter.post(
  '/import',
  requireSession,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const scope = scopeFromAuthContext(req.authContext);
      if (!scope) {
        throw new HttpError(401, 'Unauthorized');
      }

      const input = importSchema.parse(req.body);

      const ownedIds = await listOwnedWorkspaceIds(scope);
      if (ownedIds.length === 0) {
        throw new HttpError(400, 'No workspace to import into');
      }
      const targetWorkspaceId = ownedIds[0];

      const imported: Array<{ id: string; title: string }> = [];
      for (const task of input.tasks) {
        const status = task.status ?? 'todo';
        const priority = task.priority ?? 'medium';
        const position = task.position ?? 0;
        const description = task.notes ?? '';
        const properties: Record<string, unknown> = {};
        if (task.tags) properties.tags = task.tags;
        if (task.properties) Object.assign(properties, task.properties);

        const result = await query(
          `INSERT INTO tasks (
             workspace_id, parent_task_id, title, description, icon,
             status, priority, position, properties, due_at, completed_at
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11)
           RETURNING id, title`,
          [
            targetWorkspaceId,
            null,
            task.title,
            description,
            '✅',
            status,
            priority,
            position,
            JSON.stringify(properties),
            task.dueDate ?? null,
            null,
          ],
        );
        if (result.rows[0]) {
          imported.push({ id: String(result.rows[0].id), title: String(result.rows[0].title) });
        }
      }

      res.status(201).json({ imported, count: imported.length });
    } catch (err) {
      next(err);
    }
  },
);