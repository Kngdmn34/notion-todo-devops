import { ENV } from "@/lib/env";
import type { BackendHealth, SessionState, TaskItem } from "@/types/todo";

const REQUEST_TIMEOUT_MS = 2500;

async function fetchWithTimeout(
  url: string,
  init?: RequestInit
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function checkBackendHealth(): Promise<BackendHealth> {
  const checkedAt = new Date().toISOString();
  try {
    const res = await fetchWithTimeout(ENV.apiHealthUrl, { method: "GET" });
    if (!res.ok) {
      return {
        reachable: false,
        statusText: `API HTTP ${res.status}`,
        checkedAt,
      };
    }
    return {
      reachable: true,
      statusText: "API Connected",
      checkedAt,
    };
  } catch {
    return {
      reachable: false,
      statusText: "Local Preview",
      checkedAt,
    };
  }
}

export async function createRemoteGuestSession(): Promise<SessionState | null> {
  try {
    const res = await fetchWithTimeout(`${ENV.apiUrl}/guest/sessions`, {
      method: "POST",
      body: JSON.stringify({}),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      id?: string;
      token?: string;
      expiresAt?: string;
      displayName?: string;
    };
    return {
      mode: "guest",
      id: data.id || `guest_${Date.now()}`,
      displayName: data.displayName || "Guest Explorer",
      token: data.token,
      expiresAt: data.expiresAt,
    };
  } catch {
    return null;
  }
}

export async function loginWithPassword(
  email: string,
  password: string
): Promise<{ session: SessionState | null; error?: string; needsVerification?: boolean }> {
  try {
    const res = await fetchWithTimeout(`${ENV.apiUrl}/auth/login`, {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) {
      if (res.status === 403) {
        return {
          session: null,
          needsVerification: true,
          error: "Email not verified. Check your inbox for the verification link before signing in.",
        };
      }
      return {
        session: null,
        error: `Sign-in failed (HTTP ${res.status}).`,
      };
    }
    const data = (await res.json()) as {
      user?: { id?: string; email?: string; displayName?: string };
      token?: string;
    };
    return {
      session: {
        mode: "authenticated",
        id: data.user?.id || `user_${Date.now()}`,
        email: data.user?.email || email,
        displayName:
          data.user?.displayName || email.split("@")[0] || "Workspace Member",
        token: data.token,
      },
    };
  } catch {
    return {
      session: null,
      error:
        "Backend API is not running yet on 127.0.0.1:4000. Continue in Guest Local Preview mode.",
    };
  }
}

export async function registerAccount(
  displayName: string,
  email: string,
  password: string
): Promise<{ session: SessionState | null; error?: string; needsVerification?: boolean }> {
  try {
    const res = await fetchWithTimeout(`${ENV.apiUrl}/auth/register`, {
      method: "POST",
      body: JSON.stringify({ displayName, email, password }),
    });
    if (!res.ok) {
      return {
        session: null,
        error: `Registration failed (HTTP ${res.status}).`,
      };
    }
    const data = (await res.json()) as {
      user?: { id?: string; email?: string; displayName?: string };
      emailVerified?: boolean;
      message?: string;
    };
    return {
      session: null,
      needsVerification: !data.emailVerified,
      error: data.message || 'Account created. Please verify your email before signing in.',
    };
  } catch {
    return {
      session: null,
      error:
        "Backend API is not running yet on 127.0.0.1:4000. Continue in Guest Local Preview mode.",
    };
  }
}

interface ApiTaskPayload {
  id: string;
  workspaceId?: string;
  title: string;
  notes?: string;
  description?: string;
  status?: string;
  priority?: TaskItem["priority"];
  dueDate?: string;
  tags?: string[];
  position?: number;
  createdAt?: string;
  updatedAt?: string;
  isArchived?: boolean;
  parentTaskId?: string | null;
}

function normalizeRemoteTask(
  raw: ApiTaskPayload,
  workspaceId: string,
  fallbackIndex: number
): TaskItem {
  const status =
    raw.status === "in_progress" || raw.status === "done"
      ? raw.status
      : "todo";
  const priority =
    raw.priority === "low" ||
    raw.priority === "medium" ||
    raw.priority === "high" ||
    raw.priority === "urgent"
      ? raw.priority
      : "medium";
  const now = new Date().toISOString();

  return {
    id: raw.id,
    workspaceId,
    title: raw.title,
    notes: raw.notes || raw.description || undefined,
    status,
    priority,
    dueDate: raw.dueDate ? raw.dueDate.slice(0, 10) : undefined,
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    position: typeof raw.position === "number" ? raw.position : fallbackIndex,
    createdAt: raw.createdAt ?? now,
    updatedAt: raw.updatedAt ?? now,
    syncState: "synced",
    isArchived: raw.isArchived === true || raw.status === "archived",
    parentTaskId: raw.parentTaskId ?? undefined,
  };
}

interface SessionAuth {
  token?: string;
  mode: string;
}

function authHeaders(auth?: SessionAuth): Record<string, string> | undefined {
  if (!auth?.token) return undefined;
  if (auth.mode === "authenticated") {
    return { Authorization: `Bearer ${auth.token}` };
  }
  return { "X-Guest-Token": auth.token };
}

export async function fetchTasks(
  workspaceId: string,
  auth?: SessionAuth
): Promise<TaskItem[] | null> {
  try {
    const res = await fetchWithTimeout(
      `${ENV.apiUrl}/tasks?workspaceId=${encodeURIComponent(
        workspaceId
      )}&includeArchived=true`,
      {
        method: "GET",
        headers: authHeaders(auth),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { tasks?: ApiTaskPayload[] };
    if (!Array.isArray(data.tasks)) return [];
    return data.tasks.map((task, idx) =>
      normalizeRemoteTask(task, workspaceId, idx)
    );
  } catch {
    return null;
  }
}

export interface RemoteWorkspace {
  id: string;
  name: string;
  slug: string;
  icon?: string;
}

/**
 * Load the workspaces owned by the current session (user or guest).
 * Returns null on failure/unauthorized so callers can keep existing state
 * rather than wiping the UI.
 */
export async function fetchWorkspaces(
  auth?: SessionAuth
): Promise<RemoteWorkspace[] | null> {
  try {
    const res = await fetchWithTimeout(`${ENV.apiUrl}/workspaces`, {
      method: "GET",
      headers: authHeaders(auth),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { workspaces?: RemoteWorkspace[] };
    if (!Array.isArray(data.workspaces)) return [];
    return data.workspaces;
  } catch {
    return null;
  }
}

export async function syncTaskCreate(
  task: TaskItem,
  auth?: SessionAuth
): Promise<TaskItem | null> {
  try {
    const res = await fetchWithTimeout(`${ENV.apiUrl}/tasks`, {
      method: "POST",
      headers: authHeaders(auth),
      body: JSON.stringify(task),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { task?: ApiTaskPayload };
    if (data.task?.id) {
      return normalizeRemoteTask(data.task, task.workspaceId, task.position);
    }
    return { ...task, syncState: "synced" };
  } catch {
    return null;
  }
}

export async function syncTaskUpdate(
  taskId: string,
  patch: Partial<TaskItem>,
  auth?: SessionAuth
): Promise<boolean> {
  try {
    const res = await fetchWithTimeout(`${ENV.apiUrl}/tasks/${taskId}`, {
      method: "PATCH",
      headers: authHeaders(auth),
      body: JSON.stringify(patch),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function syncTaskDelete(
  taskId: string,
  auth?: SessionAuth
): Promise<boolean> {
  try {
    const res = await fetchWithTimeout(`${ENV.apiUrl}/tasks/${taskId}`, {
      method: "DELETE",
      headers: authHeaders(auth),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function createWorkspace(
  name: string,
  icon: string,
  auth?: SessionAuth
): Promise<RemoteWorkspace | null> {
  try {
    const res = await fetchWithTimeout(`${ENV.apiUrl}/workspaces`, {
      method: "POST",
      headers: authHeaders(auth),
      body: JSON.stringify({ name, icon, isPersonal: false }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(detail || `Workspace create failed (HTTP ${res.status}).`);
    }
    const data = (await res.json()) as { workspace?: RemoteWorkspace };
    return data.workspace ?? null;
  } catch (err) {
    if (err instanceof Error) throw err;
    throw new Error("Could not reach the backend to create this workspace.");
  }
}
