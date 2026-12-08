import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { requireSession } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';
import { query } from '../db/pool';
import {
  assertTaskAccess,
  listOwnedWorkspaceIds,
  resolveOwnedWorkspace,
  scopeFromAuthContext,
} from '../services/workspaceAccess';
import { broadcastEvent } from './sse';

export const tasksRouter = Router();

tasksRouter.use(requireSession);

const statusEnum = z.enum(['todo', 'in_progress', 'done', 'archived']);
const priorityEnum = z.enum(['low', 'medium', 'high', 'urgent']);

interface TaskRow {
  id: string;
  workspace_id: string;
  parent_task_id: string | null;
  title: string;
  description: string | null;
  icon: string | null;
  status: 'todo' | 'in_progress' | 'done' | 'archived';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  position: number;
  properties: Record<string, unknown> | null;
  due_at: string | Date | null;
  completed_at: string | Date | null;
  is_archived: boolean;
  created_at: string | Date;
  updated_at: string | Date;
}

function mapTaskRow(row: TaskRow) {
  const props =
    row.properties && typeof row.properties === 'object' ? row.properties : {};
  const tags = Array.isArray(props.tags)
    ? props.tags.filter((tag): tag is string => typeof tag === 'string')
    : [];

  return {
    id: row.id,
    workspaceId: row.workspace_id,
    parentTaskId: row.parent_task_id,
    title: row.title,
    notes: row.description ?? '',
    description: row.description ?? '',
    icon: row.icon ?? '✅',
    status: row.status,
    done: row.status === 'done',
    priority: row.priority,
    position: row.position,
    tags,
    properties: props,
    dueDate: row.due_at ? new Date(row.due_at).toISOString() : undefined,
    dueAt: row.due_at,
    completedAt: row.completed_at,
    isArchived: row.is_archived,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

function getScope(req: Request) {
  const scope = scopeFromAuthContext(req.authContext);
  if (!scope) {
    throw new HttpError(401, 'Unauthorized');
  }
  return scope;
}

const createTaskSchema = z.object({
  workspaceId: z.string().trim().min(1).max(120),
  parentTaskId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(1).max(240),
  notes: z.string().max(10000).optional(),
  description: z.string().max(10000).optional(),
  icon: z.string().max(16).optional().default('✅'),
  status: statusEnum.optional().default('todo'),
  done: z.boolean().optional(),
  priority: priorityEnum.optional().default('medium'),
  position: z.number().int().min(0).optional().default(0),
  tags: z.array(z.string().trim().min(1).max(64)).max(50).optional(),
  properties: z.record(z.unknown()).optional().default({}),
  dueDate: z.string().nullable().optional(),
  dueAt: z.string().datetime().nullable().optional(),
});

const updateTaskSchema = z.object({
  title: z.string().trim().min(1).max(240).optional(),
  notes: z.string().max(10000).optional(),
  description: z.string().max(10000).optional(),
  icon: z.string().max(16).optional(),
  status: statusEnum.optional(),
  /** Convenience flag: done=true sets status 'done', done=false sets 'todo'. */
  done: z.boolean().optional(),
  priority: priorityEnum.optional(),
  position: z.number().int().min(0).optional(),
  tags: z.array(z.string().trim().min(1).max(64)).max(50).optional(),
  properties: z.record(z.unknown()).optional(),
  dueDate: z.string().nullable().optional(),
  dueAt: z.string().datetime().nullable().optional(),
  isArchived: z.boolean().optional(),
});

tasksRouter.get(
  '/',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const scope = getScope(req);
      const workspaceId =
        typeof req.query.workspaceId === 'string' ? req.query.workspaceId : undefined;
      const includeArchived = req.query.includeArchived === 'true';

      const ownedIds = await listOwnedWorkspaceIds(scope);
      if (ownedIds.length === 0) {
        res.status(200).json({ tasks: [] });
        return;
      }

      const conditions: string[] = [];
      const params: unknown[] = [];

      if (workspaceId) {
        const resolvedWorkspaceId = await resolveOwnedWorkspace(workspaceId, scope, false);
        params.push(resolvedWorkspaceId);
        conditions.push(`workspace_id = $${params.length}`);
      } else {
        params.push(ownedIds);
        conditions.push(`workspace_id = ANY($${params.length}::uuid[])`);
      }

      if (!includeArchived) {
        conditions.push('is_archived = FALSE');
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const result = await query<TaskRow>(
        `SELECT id, workspace_id, parent_task_id, title, description, icon,
                status, priority, position, properties, due_at, completed_at,
                is_archived, created_at, updated_at
         FROM tasks
         ${whereClause}
         ORDER BY position ASC, created_at DESC`,
        params,
      );

      res.status(200).json({ tasks: result.rows.map(mapTaskRow) });
    } catch (err) {
      next(err);
    }
  },
);

tasksRouter.post(
  '/',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const scope = getScope(req);
      const input = createTaskSchema.parse(req.body);

      const resolvedWorkspaceId = await resolveOwnedWorkspace(input.workspaceId, scope, true);

      if (input.parentTaskId) {
        const parent = await query<{ id: string }>(
          `SELECT id FROM tasks WHERE id = $1 AND workspace_id = $2`,
          [input.parentTaskId, resolvedWorkspaceId],
        );
        if (!parent.rows[0]) {
          throw new HttpError(400, 'Parent task must be in the same workspace');
        }
      }

      const status = input.done !== undefined && input.status === 'todo'
        ? (input.done ? 'done' : 'todo')
        : input.status;
      const completedAt = status === 'done' ? new Date().toISOString() : null;
      const description = input.notes ?? input.description ?? '';
      const dueAt = input.dueDate ?? input.dueAt ?? null;
      const properties = {
        ...input.properties,
        ...(input.tags !== undefined ? { tags: input.tags } : {}),
      };

      const result = await query<TaskRow>(
        `INSERT INTO tasks (
           workspace_id, parent_task_id, title, description, icon,
           status, priority, position, properties, due_at, completed_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11)
         RETURNING id, workspace_id, parent_task_id, title, description, icon,
                   status, priority, position, properties, due_at, completed_at,
                   is_archived, created_at, updated_at`,
        [
          resolvedWorkspaceId,
          input.parentTaskId ?? null,
          input.title,
          description,
          input.icon,
          status,
          input.priority,
          input.position,
          JSON.stringify(properties),
          dueAt,
          completedAt,
        ],
      );

      const created = result.rows[0];
      if (!created) {
        throw new HttpError(500, 'Failed to create task');
      }

      res.status(201).json({ task: mapTaskRow(created) });

      // Broadcast real-time update to connected clients.
      broadcastEvent('task.created', { task: mapTaskRow(created) });
    } catch (err) {
      next(err);
    }
  },
);

tasksRouter.patch(
  '/:id',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const taskId = z.string().uuid().parse(req.params.id);
      const scope = getScope(req);
      const input = updateTaskSchema.parse(req.body);

      await assertTaskAccess(taskId, scope);

      const updates: string[] = [];
      const params: unknown[] = [];

      const pushField = (column: string, value: unknown, cast = '') => {
        params.push(value);
        updates.push(`${column} = $${params.length}${cast}`);
      };

      if (input.title !== undefined) pushField('title', input.title);
      if (input.notes !== undefined || input.description !== undefined) {
        pushField('description', input.notes ?? input.description ?? '');
      }
      if (input.icon !== undefined) pushField('icon', input.icon);

      let status = input.status;
      if (status === undefined && input.done !== undefined) {
        status = input.done ? 'done' : 'todo';
      }
      if (status !== undefined) {
        pushField('status', status);
        pushField('completed_at', status === 'done' ? new Date().toISOString() : null);
      }

      if (input.priority !== undefined) pushField('priority', input.priority);
      if (input.position !== undefined) pushField('position', input.position);

      if (input.properties !== undefined && input.tags !== undefined) {
        pushField(
          'properties',
          JSON.stringify({ ...input.properties, tags: input.tags }),
          '::jsonb',
        );
      } else if (input.properties !== undefined) {
        pushField('properties', JSON.stringify(input.properties), '::jsonb');
      } else if (input.tags !== undefined) {
        params.push(JSON.stringify(input.tags));
        updates.push(
          `properties = jsonb_set(COALESCE(properties, '{}'::jsonb), '{tags}', $${params.length}::jsonb, true)`,
        );
      }

      if (input.dueDate !== undefined || input.dueAt !== undefined) {
        pushField('due_at', input.dueDate ?? input.dueAt ?? null);
      }
      if (input.isArchived !== undefined) pushField('is_archived', input.isArchived);

      if (updates.length === 0) {
        throw new HttpError(400, 'No fields provided to update');
      }

      params.push(taskId);
      const result = await query<TaskRow>(
        `UPDATE tasks
         SET ${updates.join(', ')}
         WHERE id = $${params.length}
         RETURNING id, workspace_id, parent_task_id, title, description, icon,
                   status, priority, position, properties, due_at, completed_at,
                   is_archived, created_at, updated_at`,
        params,
      );

      const updated = result.rows[0];
      if (result.rowCount === 0 || !updated) {
        throw new HttpError(404, 'Task not found');
      }

      res.status(200).json({ task: mapTaskRow(updated) });

      // Broadcast real-time update to connected clients.
      broadcastEvent('task.updated', { task: mapTaskRow(updated) });
    } catch (err) {
      next(err);
    }
  },
);

tasksRouter.delete(
  '/:id',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const taskId = z.string().uuid().parse(req.params.id);
      const scope = getScope(req);

      await assertTaskAccess(taskId, scope);

      const result = await query('DELETE FROM tasks WHERE id = $1 RETURNING id', [taskId]);

      if (result.rowCount === 0) {
        throw new HttpError(404, 'Task not found');
      }

      // Broadcast real-time update to connected clients.
      broadcastEvent('task.deleted', { taskId });

      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },
);
