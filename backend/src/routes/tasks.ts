import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { requireSession } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';
import { query } from '../db/pool';
import {
  ACCESS,
  assertTaskAccess,
  hasPermission,
  listAccessibleWorkspaces,
  resolveOwnedWorkspace,
  resolveWorkspaceRole,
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
  const scheduledFor =
    typeof props.scheduledFor === 'string' ? props.scheduledFor : undefined;
  const estMinutes =
    typeof props.estMinutes === 'number' ? props.estMinutes : undefined;
  const energyLevel =
    props.energyLevel === 'low' ||
    props.energyLevel === 'medium' ||
    props.energyLevel === 'high'
      ? props.energyLevel
      : undefined;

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
    scheduledFor,
    estMinutes,
    energyLevel,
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
  /** HH:MM slot within the day, assigned by Plan My Day. */
  scheduledFor: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable().optional(),
  /** Planned effort in minutes, used for daily capacity. */
  estMinutes: z.number().int().min(0).max(24 * 60).nullable().optional(),
  energyLevel: z.enum(['low', 'medium', 'high']).nullable().optional(),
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
  /** HH:MM slot within the day, assigned by Plan My Day. */
  scheduledFor: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable().optional(),
  /** Planned effort in minutes, used for daily capacity. */
  estMinutes: z.number().int().min(0).max(24 * 60).nullable().optional(),
  energyLevel: z.enum(['low', 'medium', 'high']).nullable().optional(),
  parentTaskId: z.string().uuid().nullable().optional(),
});

tasksRouter.get(
  '/',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const scope = getScope(req);
      const workspaceId =
        typeof req.query.workspaceId === 'string' ? req.query.workspaceId : undefined;
      const includeArchived = req.query.includeArchived === 'true';

      const accessible = await listAccessibleWorkspaces(scope);
      if (accessible.length === 0) {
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
        params.push(accessible.map((w) => w.id));
        conditions.push(`workspace_id = ANY($${params.length}::uuid[])`);
      }

      if (!includeArchived) {
        conditions.push('is_archived = FALSE');
      }
      conditions.push('deleted_at IS NULL');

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

/** POST /api/v1/tasks/:id/restore — undo a soft delete, subtree included. */
tasksRouter.post(
  '/:id/restore',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const taskId = z.string().uuid().parse(req.params.id);
      const scope = getScope(req);

      const { rows } = await query<{ workspace_id: string }>(
        'SELECT workspace_id FROM tasks WHERE id = $1',
        [taskId],
      );
      const target = rows[0];
      if (!target) throw new HttpError(404, 'Task not found');

      const workspaceId = await assertTaskAccess(taskId, scope, 'edit');

      const result = await query<{ id: string }>(
        `WITH RECURSIVE subtree AS (
           SELECT id FROM tasks WHERE id = $1
           UNION ALL
           SELECT t.id FROM tasks t
           JOIN subtree s ON t.parent_task_id = s.id
         )
         UPDATE tasks
         SET deleted_at = NULL, updated_at = NOW()
         WHERE id IN (SELECT id FROM subtree) AND deleted_at IS NOT NULL
         RETURNING id`,
        [taskId],
      );

      const restoredIds = result.rows.map((row) => row.id);
      broadcastEvent(workspaceId, 'task.restored', { taskId, restoredIds });

      res.status(200).json({ restoredIds });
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

      // Creating is a write: a 'view' or 'comment' sharee must not get this far.
      const resolvedWorkspaceId = await resolveOwnedWorkspace(
        input.workspaceId,
        scope,
        true,
        'edit',
      );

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
      // Effort and scheduling live in the properties blob; without them here a
      // task created with an estimate would silently lose it.
      const properties = {
        ...input.properties,
        ...(input.tags !== undefined ? { tags: input.tags } : {}),
        ...(input.estMinutes !== undefined ? { estMinutes: input.estMinutes } : {}),
        ...(input.scheduledFor !== undefined
          ? { scheduledFor: input.scheduledFor }
          : {}),
        ...(input.energyLevel !== undefined
          ? { energyLevel: input.energyLevel }
          : {}),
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
      broadcastEvent(resolvedWorkspaceId, 'task.created', {
        task: mapTaskRow(created),
      });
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

      await assertTaskAccess(taskId, scope, 'edit');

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

      if (input.dueDate !== undefined || input.dueAt !== undefined) {
        pushField('due_at', input.dueDate ?? input.dueAt ?? null);
      }
      if (input.isArchived !== undefined) pushField('is_archived', input.isArchived);
      if (input.parentTaskId !== undefined) {
        pushField('parent_task_id', input.parentTaskId);
      }

      // Everything that lives in the properties JSONB blob — free-form properties,
      // tags, and the scheduling fields Plan My Day writes — is merged into a
      // single assignment. Postgres rejects two assignments to the same column.
      const propertyPatch: Record<string, unknown> = {};
      if (input.tags !== undefined) propertyPatch.tags = input.tags;
      if (input.scheduledFor !== undefined) propertyPatch.scheduledFor = input.scheduledFor;
      if (input.estMinutes !== undefined) propertyPatch.estMinutes = input.estMinutes;
      if (input.energyLevel !== undefined) propertyPatch.energyLevel = input.energyLevel;
      if (Object.keys(propertyPatch).length > 0 || input.properties !== undefined) {
        params.push(JSON.stringify(propertyPatch));
        params.push(JSON.stringify(input.properties ?? {}));
        updates.push(
          `properties = COALESCE(properties, '{}'::jsonb) || $${params.length - 1}::jsonb || $${params.length}::jsonb`,
        );
      }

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
      broadcastEvent(updated.workspace_id, 'task.updated', {
        task: mapTaskRow(updated),
      });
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

      const workspaceId = await assertTaskAccess(taskId, scope, 'edit');

      // Soft delete: the row survives so the UI can offer Undo. Sub-tasks are
      // trashed recursively in one statement, so restoring the parent brings
      // the whole subtree back together.
      const result = await query<{ id: string }>(
        `WITH RECURSIVE subtree AS (
           SELECT id FROM tasks WHERE id = $1 AND deleted_at IS NULL
           UNION ALL
           SELECT t.id FROM tasks t
           JOIN subtree s ON t.parent_task_id = s.id
           WHERE t.deleted_at IS NULL
         )
         UPDATE tasks
         SET deleted_at = NOW(), updated_at = NOW()
         WHERE id IN (SELECT id FROM subtree)
         RETURNING id`,
        [taskId],
      );

      if (result.rowCount === 0) {
        throw new HttpError(404, 'Task not found');
      }

      const deletedIds = result.rows.map((row) => row.id);

      // Broadcast real-time update to connected clients.
      broadcastEvent(workspaceId, 'task.deleted', { taskId, deletedIds });

      res.status(200).json({ deletedIds });
    } catch (err) {
      next(err);
    }
  },
);
