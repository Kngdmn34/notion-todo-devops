"use client";

const STORAGE_KEY = "nofira_ritual_v1";

export interface RitualDay {
  date: string; // YYYY-MM-DD local date
  picks: string[]; // task ids chosen in the morning (max 3)
  completedCount: number;
  rolloverCount: number;
  reflection?: string; // one-line evening reflection
  reflectionSavedAt?: string; // ISO timestamp
}

const DAYS_TO_KEEP = 30;

export function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function loadRitual(): RitualDay {
  if (typeof window === "undefined") return emptyRitual(todayKey());
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyRitual(todayKey());
    const all: Record<string, RitualDay> = JSON.parse(raw);
    const today = all[todayKey()];
    if (!today) return emptyRitual(todayKey());
    // prune old days
    const keys = Object.keys(all).sort().slice(-DAYS_TO_KEEP);
    for (const k of Object.keys(all)) {
      if (!keys.includes(k)) delete all[k];
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
    return today;
  } catch {
    return emptyRitual(todayKey());
  }
}

function emptyRitual(date: string): RitualDay {
  return { date, picks: [], completedCount: 0, rolloverCount: 0 };
}

export function saveRitual(day: RitualDay): void {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const all: Record<string, RitualDay> = raw ? JSON.parse(raw) : {};
    all[day.date] = day;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // quota exceeded — keep in memory only
  }
}

export function pickTask(taskId: string): void {
  const day = loadRitual();
  if (day.picks.includes(taskId)) return;
  if (day.picks.length >= 3) return; // daily cap
  day.picks.push(taskId);
  saveRitual(day);
}

export function unpickTask(taskId: string): void {
  const day = loadRitual();
  day.picks = day.picks.filter((id) => id !== taskId);
  saveRitual(day);
}

export function completePick(taskId: string): void {
  const day = loadRitual();
  if (!day.picks.includes(taskId)) return;
  day.completedCount += 1;
  day.picks = day.picks.filter((id) => id !== taskId);
  saveRitual(day);
}

export function rolloverPick(taskId: string): void {
  const day = loadRitual();
  if (!day.picks.includes(taskId)) return;
  day.rolloverCount += 1;
  day.picks = day.picks.filter((id) => id !== taskId);
  saveRitual(day);
}

export function saveReflection(text: string): void {
  const day = loadRitual();
  day.reflection = text;
  day.reflectionSavedAt = new Date().toISOString();
  saveRitual(day);
}

export function loadRecentRituals(): RitualDay[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const all: Record<string, RitualDay> = JSON.parse(raw);
    return Object.values(all).sort((a, b) => b.date.localeCompare(a.date));
  } catch {
    return [];
  }
}