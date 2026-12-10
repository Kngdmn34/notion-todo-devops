"use client";

import type { SyncStatus, TaskItem } from "@/types/todo";

export interface SyncQueueItem {
  id: string;
  operation: "create" | "update" | "delete";
  task: Partial<TaskItem>;
  timestamp: string;
  retryCount: number;
}

const STORAGE_KEY = "nofira_sync_queue_v1";
const MAX_RETRIES = 5;

export class SyncEngine {
  private queue: SyncQueueItem[] = [];
  private listeners: Array<(status: { pending: number; synced: boolean }) => void> = [];
  private online = true;
  private syncing = false;

  constructor() {
    this.loadQueue();
    if (typeof window !== "undefined") {
      window.addEventListener("online", () => {
        this.online = true;
        // flush() must be called by the UI layer with sync callbacks
      });
      window.addEventListener("offline", () => {
        this.online = false;
      });
    }
  }

  private loadQueue(): void {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) this.queue = JSON.parse(raw);
    } catch {
      this.queue = [];
    }
    this.notify();
  }

  private saveQueue(): void {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.queue));
    } catch {
      // quota exceeded — keep in memory only
    }
    this.notify();
  }

  private notify(): void {
    const pending = this.queue.filter((q) => q.retryCount < MAX_RETRIES).length;
    for (const fn of this.listeners) fn({ pending, synced: pending === 0 });
  }

  onStatusChange(fn: (status: { pending: number; synced: boolean }) => void): () => void {
    this.listeners.push(fn);
    return () => {
      this.listeners = this.listeners.filter((f) => f !== fn);
    };
  }

  getPendingCount(): number {
    return this.queue.filter((q) => q.retryCount < MAX_RETRIES).length;
  }

  /** Returns how many pending entries exist for a given task id (for pending badges). */
  pendingFor(taskId: string): number {
    return this.queue.filter((q) => q.task.id === taskId && q.retryCount < MAX_RETRIES).length;
  }

  /** Check whether a given task id has any pending sync entry. */
  isPending(taskId: string): boolean {
    return this.pendingFor(taskId) > 0;
  }

  isOnline(): boolean {
    return this.online;
  }

  isSyncing(): boolean {
    return this.syncing;
  }

  /** Signal that the browser came back online; UI should call flush(). */
  reconnect(): void {
    this.online = true;
  }

  /** Record a local change that needs to be synced to the backend. */
  record(operation: SyncQueueItem["operation"], task: Partial<TaskItem>): void {
    if (!task.id) return;
    // Remove any existing pending entry for the same task id + operation to avoid duplicates
    this.queue = this.queue.filter(
      (q) => !(q.task.id === task.id && q.operation === operation)
    );
    this.queue.push({
      id: `${operation}_${task.id}_${Date.now()}`,
      operation,
      task: { ...task, updatedAt: new Date().toISOString() },
      timestamp: new Date().toISOString(),
      retryCount: 0,
    });
    this.saveQueue();
  }

  /** Clear a queue entry once the backend confirms the change. */
  confirm(queueId: string): void {
    this.queue = this.queue.filter((q) => q.id !== queueId);
    this.saveQueue();
  }

  /** Mark all queue entries as synced (used after a successful full pull). */
  markAllSynced(): void {
    this.queue = [];
    this.saveQueue();
  }

  /** Retry all pending queue entries against the provided sync functions. */
  async flush({
    createTask,
    updateTask,
    deleteTask,
  }: {
    createTask: (task: TaskItem) => Promise<boolean>;
    updateTask: (id: string, patch: Partial<TaskItem>) => Promise<boolean>;
    deleteTask: (id: string) => Promise<boolean>;
  }): Promise<{ ok: number; failed: number }> {
    if (!this.online) return { ok: 0, failed: this.queue.length };
    if (this.syncing) return { ok: 0, failed: 0 };
    this.syncing = true;

    let ok = 0;
    let failed = 0;
    const remaining: SyncQueueItem[] = [];

    for (const item of this.queue) {
      let success = false;
      try {
        if (item.operation === "create") {
          success = await createTask(item.task as TaskItem);
        } else if (item.operation === "update") {
          success = await updateTask(item.task.id as string, item.task);
        } else if (item.operation === "delete") {
          success = await deleteTask(item.task.id as string);
        }
      } catch {
        success = false;
      }

      if (success) {
        ok += 1;
        // entry removed from queue below
      } else {
        failed += 1;
        item.retryCount += 1;
        if (item.retryCount < MAX_RETRIES) {
          remaining.push(item);
        }
      }
    }

    this.queue = remaining;
    this.saveQueue();
    this.syncing = false;
    this.notify();
    return { ok, failed };
  }
}

export const syncEngine = new SyncEngine();