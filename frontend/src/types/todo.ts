export type TaskStatus = "todo" | "in_progress" | "done";
export type TaskPriority = "low" | "medium" | "high" | "urgent";
export type ViewMode = "list" | "board" | "table";
export type SmartFilter =
  | "today"
  | "inbox"
  | "upcoming"
  | "someday"
  | "all"
  | "urgent"
  | "completed"
  | "archived";
/** Mirrors the backend Role ladder; "guest" marks an anonymous own workspace. */
export type AccessRole = "owner" | "admin" | "edit" | "comment" | "view" | "guest";

export type SyncStatus = "synced" | "pending" | "local" | "conflict";

export interface TaskItem {
  id: string;
  workspaceId: string;
  title: string;
  notes?: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate?: string;
  tags: string[];
  position: number;
  createdAt: string;
  updatedAt: string;
  syncState?: "synced" | "pending" | "local";
  syncStatus?: SyncStatus;
  isArchived?: boolean;
  isSomeday?: boolean;
  parentTaskId?: string;
  /** Nesting level computed by the workspace view; used for indentation. */
  depth?: number;

  /** Local-first fields — set by the user, synced when backend is reachable. */
  /** When the user plans to work on this task (may differ from dueDate). */
  scheduledFor?: string;
  /** Estimated minutes of effort, used by Plan My Day AI and workload warnings. */
  estMinutes?: number;
  /** Preferred energy level for scheduling: low / medium / high. */
  energyLevel?: "low" | "medium" | "high";
  /** ID of the focus session this task belongs to, if any. */
  focusSessionId?: string;
}

export interface WorkspacePage {
  id: string;
  name: string;
  icon: string;
  description: string;
  accessRole: AccessRole;
  sharedCount?: number;
  slug?: string;
}

export interface SessionState {
  mode: "guest" | "authenticated";
  id: string;
  displayName: string;
  email?: string;
  token?: string;
  expiresAt?: string;
}

export interface BackendHealth {
  reachable: boolean;
  statusText: string;
  checkedAt: string;
}
