import type { TaskItem, TaskPriority } from "@/types/todo";
import { addDaysKey, todayKey } from "@/lib/quickAdd";

/** Minutes of focused work that count as one full day by default. */
export const DEFAULT_DAILY_CAPACITY = 360;

/** Fallback effort for a task with no estimate. Matches Plan My Day. */
export const DEFAULT_TASK_MINUTES = 45;

const PRIORITY_ORDER: Record<TaskPriority, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

export interface CapacityDay {
  /** Local YYYY-MM-DD. */
  key: string;
  label: string;
  /** Short weekday for axis labels. */
  weekday: string;
  isToday: boolean;
  /** Sum of planned effort for open tasks landing on this day. */
  minutes: number;
  tasks: TaskItem[];
  /** How many of those minutes were guessed rather than estimated. */
  estimatedMinutes: number;
  /** Minutes beyond capacity; 0 when the day is fine. */
  overMinutes: number;
  /** 0–1+ share of capacity used (capped for drawing). */
  load: number;
  level: "light" | "balanced" | "heavy" | "over";
}

export interface CapacityReport {
  days: CapacityDay[];
  capacityPerDay: number;
  totalMinutes: number;
  totalTasks: number;
  /** Tasks that count toward a day but have no date. */
  unscheduled: TaskItem[];
  unscheduledMinutes: number;
  overDays: number;
  busiest: CapacityDay | null;
}

export function effortOf(task: TaskItem): {
  minutes: number;
  estimated: boolean;
} {
  const raw = task.estMinutes;
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) {
    return { minutes: Math.round(raw), estimated: false };
  }
  return { minutes: DEFAULT_TASK_MINUTES, estimated: true };
}

/**
 * The local day a task is planned for, taken from its due date.
 *
 * Deliberately NOT scheduledFor: that is an HH:MM slot inside a day (Plan My
 * Day assigns it), not a date, so it narrows when - it never picks the day.
 */
export function plannedDay(task: TaskItem): string | undefined {
  const due = task.dueDate?.slice(0, 10);
  return due || undefined;
}

function levelFor(load: number): CapacityDay["level"] {
  if (load > 1) return "over";
  if (load >= 0.75) return "heavy";
  if (load >= 0.4) return "balanced";
  return "light";
}

function dayLabel(key: string, today: string, base: Date): string {
  if (key === today) return "Today";
  if (key === addDaysKey(1, base)) return "Tomorrow";
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function weekdayLabel(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: "short",
  });
}

/**
 * Workload across the next `days` days, counting open tasks only.
 *
 * A task is counted on its scheduled day, or failing that its due date, so the
 * view answers "what does my week look like" rather than "what have I labelled".
 */
export function buildCapacity(
  tasks: TaskItem[],
  options: { days?: number; capacityPerDay?: number; today?: string } = {}
): CapacityReport {
  const span = Math.max(1, options.days ?? 7);
  const capacityPerDay = Math.max(1, options.capacityPerDay ?? DEFAULT_DAILY_CAPACITY);
  const today = options.today ?? todayKey();

  // Derive the window from the same base as the labels, otherwise an
  // overridden "today" shifts the labels but not the columns.
  const base = new Date(`${today}T12:00:00`);

  const dayKeys: string[] = [];
  for (let i = 0; i < span; i += 1) dayKeys.push(addDaysKey(i, base));

  const buckets = new Map<string, { tasks: TaskItem[]; minutes: number; guessed: number }>();
  for (const key of dayKeys) buckets.set(key, { tasks: [], minutes: 0, guessed: 0 });

  const unscheduled: TaskItem[] = [];
  let unscheduledMinutes = 0;
  let totalMinutes = 0;
  let totalTasks = 0;

  for (const task of tasks) {
    // Done and archived work is history, not load.
    if (task.status === "done" || task.isArchived) continue;
    const { minutes, estimated } = effortOf(task);
    const key = plannedDay(task);
    const bucket = key ? buckets.get(key) : undefined;
    if (!bucket) {
      unscheduled.push(task);
      unscheduledMinutes += minutes;
      continue;
    }
    bucket.tasks.push(task);
    bucket.minutes += minutes;
    if (estimated) bucket.guessed += minutes;
    totalMinutes += minutes;
    totalTasks += 1;
  }

  const days: CapacityDay[] = dayKeys.map((key) => {
    const bucket = buckets.get(key)!;
    const overMinutes = Math.max(0, bucket.minutes - capacityPerDay);
    return {
      key,
      label: dayLabel(key, today, base),
      weekday: weekdayLabel(key),
      isToday: key === today,
      minutes: bucket.minutes,
      tasks: bucket.tasks.sort(
        (a, b) =>
          PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] ||
          effortOf(b).minutes - effortOf(a).minutes
      ),
      estimatedMinutes: bucket.guessed,
      overMinutes,
      load: Math.min(1, bucket.minutes / capacityPerDay),
      level: levelFor(bucket.minutes / capacityPerDay),
    };
  });

  const busiest = days.reduce<CapacityDay | null>(
    (best, day) => (!best || day.minutes > best.minutes ? day : best),
    null
  );

  return {
    days,
    capacityPerDay,
    totalMinutes,
    totalTasks,
    unscheduled,
    unscheduledMinutes,
    overDays: days.filter((d) => d.overMinutes > 0).length,
    busiest: busiest && busiest.minutes > 0 ? busiest : null,
  };
}

/** "3h 15m" — compact enough for a dense week strip. */
export function formatMinutes(minutes: number): string {
  if (minutes <= 0) return "0m";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}