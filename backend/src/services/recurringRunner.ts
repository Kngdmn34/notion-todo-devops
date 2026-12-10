import { pool } from '../db/pool';

/** Advisory-lock key shared by every replica; only one runs a tick at a time. */
const LOCK_KEY = 918_273_645;

const TICK_MS = 60_000;

interface DueRow {
  id: string;
  task_id: string;
  recurrence_rule: string;
  title: string;
  workspace_id: string;
  status: string;
  priority: string;
  description: string | null;
  icon: string | null;
  position: number;
  properties: Record<string, unknown> | null;
}

function nextOccurrence(from: Date, rule: string): Date {
  const next = new Date(from);
  if (rule === 'daily') next.setDate(next.getDate() + 1);
  else if (rule === 'weekly') next.setDate(next.getDate() + 7);
  else if (rule === 'monthly') next.setMonth(next.getMonth() + 1);
  else next.setDate(next.getDate() + 1);
  return next;
}

/**
 * Generate the next instance of every due recurring task and advance its
 * schedule. Runs inside a transaction holding an advisory lock so that two
 * replicas can never clone the same task twice.
 *
 * Returns the number of tasks generated, or null when another replica held
 * the lock.
 */
export async function generateDueRecurrences(): Promise<number | null> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const lock = await client.query<{ locked: boolean }>(
      'SELECT pg_try_advisory_xact_lock($1) AS locked',
      [LOCK_KEY],
    );
    if (!lock.rows[0]?.locked) {
      await client.query('ROLLBACK');
      return null;
    }

    const due = await client.query<DueRow>(
      `SELECT tr.id, tr.task_id, tr.recurrence_rule, tr.next_due_at,
              t.title, t.workspace_id, t.status, t.priority, t.description,
              t.icon, t.position, t.properties
       FROM task_recurrence tr
       JOIN tasks t ON t.id = tr.task_id
       WHERE tr.next_due_at IS NOT NULL AND tr.next_due_at <= NOW()
         AND t.is_archived = false
       FOR UPDATE OF tr SKIP LOCKED
       LIMIT 200`,
    );

    for (const row of due.rows) {
      // Clone the task as a fresh todo; due_at moves to the next occurrence.
      const nextDue = nextOccurrence(new Date(), row.recurrence_rule);
      // Properties carry over wholesale; scheduling is per-occurrence so drop it.
      const properties: Record<string, unknown> = { ...(row.properties ?? {}) };
      delete properties.scheduledFor;

      await client.query(
        `INSERT INTO tasks
           (workspace_id, title, description, icon, status, priority, position,
            properties, due_at)
         VALUES ($1, $2, $3, $4, 'todo', $5, $6, $7::jsonb, $8)`,
        [
          row.workspace_id,
          row.title,
          row.description ?? '',
          row.icon ?? null,
          row.priority,
          row.position,
          JSON.stringify(properties),
          nextDue.toISOString(),
        ],
      );

      await client.query(
        `UPDATE task_recurrence
         SET next_due_at = $2, last_generated_at = NOW()
         WHERE id = $1`,
        [row.id, nextDue.toISOString()],
      );
    }

    await client.query('COMMIT');
    return due.rowCount ?? 0;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

/** Start the polling loop. Returns a stop function for graceful shutdown. */
export function startRecurringRunner(): () => void {
  let timer: NodeJS.Timeout | null = null;
  let stopped = false;

  const tick = async (): Promise<void> => {
    if (stopped) return;
    try {
      const generated = await generateDueRecurrences();
      if (generated) console.log(`Recurring runner generated ${generated} task(s)`);
    } catch (err) {
      console.error('Recurring runner tick failed:', err);
    }
  };

  void tick();
  timer = setInterval(() => void tick(), TICK_MS);
  timer.unref?.();

  return () => {
    stopped = true;
    if (timer) clearInterval(timer);
  };
}