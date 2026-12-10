import type { TaskPriority } from "@/types/todo";

export interface QuickAddResult {
  /** Task title with the capture tokens removed. May be empty. */
  title: string;
  priority?: TaskPriority;
  tags: string[];
  /** Local calendar day in YYYY-MM-DD form. */
  dueDate?: string;
}

const PRIORITY_WORDS: Record<string, TaskPriority> = {
  low: "low",
  l: "low",
  medium: "medium",
  med: "medium",
  m: "medium",
  high: "high",
  h: "high",
  urgent: "urgent",
  u: "urgent",
};

const WEEKDAYS: Record<string, number> = {
  sunday: 0,
  sun: 0,
  monday: 1,
  mon: 1,
  tuesday: 2,
  tue: 2,
  tues: 2,
  wednesday: 3,
  wed: 3,
  thursday: 4,
  thu: 4,
  thur: 4,
  thurs: 4,
  friday: 5,
  fri: 5,
  saturday: 6,
  sat: 6,
};

const MONTHS: Record<string, number> = {
  january: 1,
  jan: 1,
  february: 2,
  feb: 2,
  march: 3,
  mar: 3,
  april: 4,
  apr: 4,
  may: 5,
  june: 6,
  jun: 6,
  july: 7,
  jul: 7,
  august: 8,
  aug: 8,
  september: 9,
  sep: 9,
  sept: 9,
  october: 10,
  oct: 10,
  november: 11,
  nov: 11,
  december: 12,
  dec: 12,
};

/** Format a Date as a local YYYY-MM-DD key. */
export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Today as a local YYYY-MM-DD key. */
export function todayKey(base: Date = new Date()): string {
  return toDateKey(base);
}

/** Return a local YYYY-MM-DD key `days` from `base`. */
export function addDaysKey(days: number, base: Date = new Date()): string {
  const date = new Date(base);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

/**
 * Parse a stored due date into a local Date. Date-only values are treated as
 * local midnight so they don't drift a day across time zones.
 */
export function parseDueDate(value: string | undefined): Date | null {
  if (!value) return null;
  const key = value.slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDueKey(value: string, base: Date = new Date()): string {
  const date = parseDueDate(value);
  if (!date) return value;
  const key = toDateKey(date);
  if (key === todayKey(base)) return "Today";
  if (key === addDaysKey(1, base)) return "Tomorrow";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function makeKey(year: number, month: number, day: number): string | undefined {
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return undefined;
  }
  return toDateKey(date);
}

function upcomingWeekday(target: number, base: Date): string {
  const diff = (target - base.getDay() + 7) % 7 || 7;
  return addDaysKey(diff, base);
}

function explicitKey(
  year: number | undefined,
  month: number,
  day: number,
  base: Date
): string | undefined {
  const resolvedYear = year ?? base.getFullYear();
  const key = makeKey(resolvedYear, month, day);
  if (!key) return undefined;
  if (year === undefined && key < todayKey(base)) {
    return makeKey(resolvedYear + 1, month, day);
  }
  return key;
}

type DateRule = {
  re: RegExp;
  resolve: (match: RegExpMatchArray, base: Date) => string | undefined;
};

const DATE_RULES: DateRule[] = [
  {
    re: /\b(today|tonight)\b/i,
    resolve: (_match, base) => todayKey(base),
  },
  {
    re: /\b(tomorrow|tmrw|tmr)\b/i,
    resolve: (_match, base) => addDaysKey(1, base),
  },
  {
    re: /\bnext\s+week\b/i,
    resolve: (_match, base) => addDaysKey(7, base),
  },
  {
    re: /\bin\s+(\d{1,3})\s+(day|days|week|weeks)\b/i,
    resolve: (match, base) => {
      const amount = Number(match[1]);
      const weeks = /^week/i.test(match[2]) ? 7 : 1;
      return addDaysKey(amount * weeks, base);
    },
  },
  {
    re: /\bnext\s+(monday|mon|tuesday|tue|tues|wednesday|wed|thursday|thu|thur|thurs|friday|fri|saturday|sat|sunday|sun)\b/i,
    resolve: (match, base) => {
      const weekday = WEEKDAYS[match[1].toLowerCase()];
      return weekday === undefined
        ? undefined
        : upcomingWeekday(weekday, base);
    },
  },
  {
    re: /\b(monday|mon|tuesday|tue|tues|wednesday|wed|thursday|thu|thur|thurs|friday|fri|saturday|sat|sunday|sun)\b/i,
    resolve: (match, base) => {
      const weekday = WEEKDAYS[match[1].toLowerCase()];
      return weekday === undefined
        ? undefined
        : upcomingWeekday(weekday, base);
    },
  },
  {
    re: /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/,
    resolve: (match) =>
      makeKey(Number(match[1]), Number(match[2]), Number(match[3])),
  },
  {
    re: /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/,
    resolve: (match, base) => {
      const month = Number(match[1]);
      const day = Number(match[2]);
      let year: number | undefined;
      if (match[3]) {
        year = Number(match[3]);
        if (year < 100) year += 2000;
      }
      return explicitKey(year, month, day, base);
    },
  },
  {
    re: /\b(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sep|sept|october|oct|november|nov|december|dec)\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b/i,
    resolve: (match, base) => {
      const month = MONTHS[match[1].toLowerCase().replace(/\.$/, "")];
      return month === undefined
        ? undefined
        : explicitKey(undefined, month, Number(match[2]), base);
    },
  },
  {
    re: /\b(\d{1,2})(?:st|nd|rd|th)?\s+(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sep|sept|october|oct|november|nov|december|dec)\.?\b/i,
    resolve: (match, base) => {
      const month = MONTHS[match[2].toLowerCase().replace(/\.$/, "")];
      return month === undefined
        ? undefined
        : explicitKey(undefined, month, Number(match[1]), base);
    },
  },
];

/**
 * Turn a natural-language capture string into structured task fields.
 * Supported tokens: `#tag`, `!low|!medium|!high|!urgent`, and dates such as
 * `today`, `tomorrow`, `fri`, `next week`, `in 3 days`, `Dec 20`, `2026-12-20`,
 * and `12/20`.
 */
export function parseQuickAdd(
  input: string,
  base: Date = new Date()
): QuickAddResult {
  let text = ` ${input} `;
  const tags: string[] = [];
  let priority: TaskPriority | undefined;
  let dueDate: string | undefined;

  text = text.replace(
    /(^|\s)#([\p{L}\p{N}_-]+)/gu,
    (_match, prefix: string, rawTag: string) => {
      const tag = rawTag
        .replace(/^[_-]+|[_-]+$/g, "")
        .replace(/-/g, "-")
        .toLowerCase();
      if (tag) tags.push(tag);
      return prefix;
    }
  );

  text = text.replace(
    /(^|\s)!(low|medium|med|high|urgent|l|m|h|u)\b/gi,
    (_match, prefix: string, word: string) => {
      const resolved = PRIORITY_WORDS[word.toLowerCase()];
      if (resolved) priority = resolved;
      return prefix;
    }
  );

  for (const rule of DATE_RULES) {
    const match = text.match(rule.re);
    if (!match) continue;
    const key = rule.resolve(match, base);
    if (!key) continue;
    dueDate = key;
    text = text.replace(rule.re, " ");
    break;
  }

  const title = text
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\s+(on|at|by|due|for)$/i, "")
    .trim();

  return {
    title,
    priority,
    tags: Array.from(new Set(tags)),
    dueDate,
  };
}
