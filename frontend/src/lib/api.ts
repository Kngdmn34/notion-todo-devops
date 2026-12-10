import { ENV } from "@/lib/env";
import type { BackendHealth, SessionState, TaskItem } from "@/types/todo";
import type { Note, NoteBlock } from "@/lib/notes";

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
    const res = await fetchWithTimeout(ENV.apiStatusUrl, { method: "GET" });
    if (!res.ok) {
      return {
        reachable: false,
        statusText: `API HTTP ${res.status}`,
        checkedAt,
      };
    }
    const data = (await res.json()) as {
      reachable?: boolean;
      statusText?: string;
    };
    const reachable = data.reachable === true;
    return {
      reachable,
      statusText:
        data.statusText || (reachable ? "API Connected" : "Local Preview"),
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
  estMinutes?: number | null;
  scheduledFor?: string | null;
  energyLevel?: string | null;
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
    // Without these the Capacity view would guess every task at 45m even
    // though the backend stores real estimates.
    estMinutes:
      typeof raw.estMinutes === "number" && raw.estMinutes > 0
        ? raw.estMinutes
        : undefined,
    scheduledFor:
      typeof raw.scheduledFor === "string" ? raw.scheduledFor : undefined,
    energyLevel:
      raw.energyLevel === "low" ||
      raw.energyLevel === "medium" ||
      raw.energyLevel === "high"
        ? raw.energyLevel
        : undefined,
  };
}

export interface SessionAuth {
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

/** Mirrors the backend Role ladder (workspaceAccess.ts). */
export type WorkspaceRole = "owner" | "admin" | "edit" | "comment" | "view";

export const ROLE_RANK: Record<WorkspaceRole, number> = {
  view: 1,
  comment: 2,
  edit: 3,
  admin: 4,
  owner: 5,
};

/** True when this role may perform `needed` on the workspace. */
export function can(
  role: WorkspaceRole | null | undefined,
  needed: WorkspaceRole
): boolean {
  if (!role) return false;
  return (ROLE_RANK[role] ?? 0) >= (ROLE_RANK[needed] ?? 99);
}

export interface RemoteWorkspace {
  id: string;
  name: string;
  slug: string;
  icon?: string;
  /** Omitted by older backends; treat undefined as full access for owners. */
  role?: WorkspaceRole;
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

export interface RemoteTeam {
  id: string;
  name: string;
  slug: string;
  role: "owner" | "member";
}

export interface RemoteOrganization {
  id: string;
  name: string;
  slug: string;
  icon?: string | null;
  teams: RemoteTeam[];
}

export interface RemoteTeamMember {
  id: string;
  user_id: string;
  email: string;
  display_name: string;
  avatar_url?: string | null;
  role: "owner" | "member";
  joined_at: string;
}

/** Organizations and teams the signed-in user belongs to. Guests get []. */
export async function fetchOrganizations(
  auth?: SessionAuth
): Promise<RemoteOrganization[] | null> {
  try {
    const res = await fetchWithTimeout(`${ENV.apiUrl}/organizations`, {
      method: "GET",
      headers: authHeaders(auth),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { organizations?: RemoteOrganization[] };
    return Array.isArray(data.organizations) ? data.organizations : [];
  } catch {
    return null;
  }
}

export async function createOrganization(
  name: string,
  auth?: SessionAuth
): Promise<RemoteOrganization | null> {
  try {
    const res = await fetchWithTimeout(`${ENV.apiUrl}/organizations`, {
      method: "POST",
      headers: { ...authHeaders(auth), "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { organization?: RemoteOrganization };
    return data.organization ? { ...data.organization, teams: [] } : null;
  } catch {
    return null;
  }
}

export async function createTeam(
  orgId: string,
  name: string,
  auth?: SessionAuth
): Promise<RemoteTeam | null> {
  try {
    const res = await fetchWithTimeout(
      `${ENV.apiUrl}/organizations/${orgId}/teams`,
      {
        method: "POST",
        headers: { ...authHeaders(auth), "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { team?: RemoteTeam };
    return data.team ? { ...data.team, role: "owner" } : null;
  } catch {
    return null;
  }
}

export async function fetchTeamMembers(
  orgId: string,
  teamId: string,
  auth?: SessionAuth
): Promise<RemoteTeamMember[] | null> {
  try {
    const res = await fetchWithTimeout(
      `${ENV.apiUrl}/organizations/${orgId}/teams/${teamId}/members`,
      { method: "GET", headers: authHeaders(auth) }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { members?: RemoteTeamMember[] };
    return Array.isArray(data.members) ? data.members : [];
  } catch {
    return null;
  }
}

export async function inviteTeamMember(
  orgId: string,
  teamId: string,
  email: string,
  auth?: SessionAuth
): Promise<{ ok: boolean; status: number }> {
  try {
    const res = await fetchWithTimeout(
      `${ENV.apiUrl}/organizations/${orgId}/teams/${teamId}/members`,
      {
        method: "POST",
        headers: { ...authHeaders(auth), "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      }
    );
    return { ok: res.ok, status: res.status };
  } catch {
    return { ok: false, status: 0 };
  }
}

export interface OffboardSummary {
  teams: number;
  shares: number;
  workspaces: number;
}

export interface OffboardResult {
  summary: OffboardSummary;
}

/**
 * Remove a person from every team in an organization, revoke their shares there,
 * and hand back any team workspace they owned. Returns null when not permitted.
 */
export async function offboardOrganizationMember(
  orgId: string,
  userId: string,
  auth?: SessionAuth
): Promise<OffboardResult | null> {
  try {
    const res = await fetchWithTimeout(
      `${ENV.apiUrl}/organizations/${orgId}/offboard/${userId}`,
      { method: "POST", headers: authHeaders(auth) }
    );
    if (!res.ok) return null;
    return (await res.json()) as OffboardResult;
  } catch {
    return null;
  }
}

export async function removeTeamMember(
  orgId: string,
  teamId: string,
  userId: string,
  auth?: SessionAuth
): Promise<boolean> {
  try {
    const res = await fetchWithTimeout(
      `${ENV.apiUrl}/organizations/${orgId}/teams/${teamId}/members/${userId}`,
      { method: "DELETE", headers: authHeaders(auth) }
    );
    return res.ok;
  } catch {
    return false;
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

/** Restore a soft-deleted task (and its sub-task subtree). */
export async function restoreTask(
  taskId: string,
  auth?: SessionAuth
): Promise<boolean> {
  try {
    const res = await fetchWithTimeout(
      `${ENV.apiUrl}/tasks/${taskId}/restore`,
      { method: "POST", headers: authHeaders(auth) }
    );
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

export async function fetchNotes(
  workspaceId: string,
  auth?: SessionAuth
): Promise<Note[] | null> {
  try {
    const res = await fetchWithTimeout(
      `${ENV.apiUrl}/notes?workspaceId=${encodeURIComponent(workspaceId)}`,
      { headers: authHeaders(auth) }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { notes?: Note[] };
    return data.notes ?? [];
  } catch {
    return null;
  }
}

export async function createNote(
  input: {
    workspaceId: string;
    title?: string;
    icon?: string;
    blocks?: NoteBlock[];
  },
  auth?: SessionAuth
): Promise<Note | null> {
  try {
    const res = await fetchWithTimeout(`${ENV.apiUrl}/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders(auth) },
      body: JSON.stringify(input),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { note?: Note };
    return data.note ?? null;
  } catch {
    return null;
  }
}

export async function updateNote(
  noteId: string,
  patch: Partial<Pick<Note, "title" | "icon" | "blocks" | "position">>,
  auth?: SessionAuth
): Promise<Note | null> {
  try {
    const res = await fetchWithTimeout(`${ENV.apiUrl}/notes/${noteId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...authHeaders(auth) },
      body: JSON.stringify(patch),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { note?: Note };
    return data.note ?? null;
  } catch {
    return null;
  }
}

export async function deleteNote(
  noteId: string,
  auth?: SessionAuth
): Promise<boolean> {
  try {
    const res = await fetchWithTimeout(`${ENV.apiUrl}/notes/${noteId}`, {
      method: "DELETE",
      headers: authHeaders(auth),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Uploads an image for a note and returns a URL usable as an image block src.
 *
 * The note id is required by the API: it is how the image can be found again
 * and deleted with the note, so an image is never uploaded loose.
 */
export async function uploadNoteImage(
  workspaceId: string,
  noteId: string,
  file: File,
  auth?: SessionAuth
): Promise<string | null> {
  try {
    const data = await fileToBase64(file);
    const res = await fetchWithTimeout(`${ENV.apiUrl}/notes/images`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders(auth) },
      body: JSON.stringify({ workspaceId, noteId, mimeType: file.type, data }),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { image?: { url?: string } };
    const url = body.image?.url;
    return url ?? null;
  } catch {
    return null;
  }
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}