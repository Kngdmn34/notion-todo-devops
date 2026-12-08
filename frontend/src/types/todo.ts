export type TaskStatus = "todo" | "in_progress" | "done";
export type TaskPriority = "low" | "medium" | "high" | "urgent";
export type ViewMode = "list" | "board" | "table";
export type SmartFilter = "all" | "active" | "urgent" | "completed" | "archived";
export type AccessRole = "owner" | "editor" | "viewer" | "guest";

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
  parentTaskId?: string;
  /** Nesting level computed by the workspace view; used for indentation. */
  depth?: number;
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
