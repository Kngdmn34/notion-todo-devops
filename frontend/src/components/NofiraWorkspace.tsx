"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { X } from "lucide-react";
import { AuthGuestModal } from "@/components/AuthGuestModal";
import { CreateWorkspaceModal } from "@/components/CreateWorkspaceModal";
import { PeopleDialog } from "@/components/PeopleDialog";
import { CapacityView } from "@/components/CapacityView";
import { NotesPanel } from "@/components/NotesPanel";
import { Sidebar } from "@/components/Sidebar";
import { TaskBoardView } from "@/components/TaskBoardView";
import { TaskDetailPanel } from "@/components/TaskDetailPanel";
import { TaskListView } from "@/components/TaskListView";
import { TaskTableView } from "@/components/TaskTableView";
import { TopBar } from "@/components/TopBar";
import { FocusView } from "@/components/FocusView";
import { CommandPalette } from "@/components/CommandPalette";
import { KeyboardShortcuts } from "@/components/KeyboardShortcuts";
import { ToastViewport, useToasts } from "@/components/Toast";
import {
  checkBackendHealth,
  createRemoteGuestSession,
  createWorkspace,
  fetchTasks,
  fetchWorkspaces,
  restoreTask,
  syncTaskCreate,
  syncTaskDelete,
  syncTaskUpdate,
} from "@/lib/api";
import { syncEngine } from "@/lib/sync";
import { addDaysKey, parseQuickAdd, todayKey } from "@/lib/quickAdd";
import { SMART_LISTS } from "@/lib/smartLists";
import type {
  AccessRole,
  BackendHealth,
  SessionState,
  SmartFilter,
  TaskItem,
  TaskPriority,
  ViewMode,
  WorkspacePage,
} from "@/types/todo";

const STORAGE_KEY = "nofira_workspace_v1";

const DEFAULT_WORKSPACES: WorkspacePage[] = [
  {
    id: "ws-roadmap",
    name: "Work",
    icon: "💼",
    description: "Meetings, deadlines, and follow-ups.",
    accessRole: "owner",
  },
  {
    id: "ws-inbox",
    name: "Home",
    icon: "🏠",
    description: "Bills, errands, and everyday things.",
    accessRole: "owner",
  },
  {
    id: "ws-guest",
    name: "Side Projects",
    icon: "🧩",
    description: "Ideas and side projects for later.",
    accessRole: "owner",
  },
];

const DEFAULT_TASKS: TaskItem[] = [
  {
    id: "task-1",
    workspaceId: "ws-roadmap",
    title: "Send the Q3 summary to Maya",
    notes: "Pull the final numbers and add a short note on what changed.",
    status: "in_progress",
    priority: "high",
    dueDate: addDaysKey(-1),
    tags: ["work"],
    position: 0,
    createdAt: "2026-12-04T10:00:00.000Z",
    updatedAt: "2026-12-04T10:00:00.000Z",
    syncState: "local",
  },
  {
    id: "task-2",
    workspaceId: "ws-inbox",
    title: "Renew the car insurance",
    status: "todo",
    priority: "medium",
    dueDate: todayKey(),
    tags: ["home"],
    position: 0,
    createdAt: "2026-12-04T10:05:00.000Z",
    updatedAt: "2026-12-04T10:05:00.000Z",
    syncState: "local",
  },
  {
    id: "task-3",
    workspaceId: "ws-inbox",
    title: "Book a dentist appointment",
    status: "todo",
    priority: "low",
    dueDate: addDaysKey(3),
    tags: ["health"],
    position: 1,
    createdAt: "2026-12-04T10:10:00.000Z",
    updatedAt: "2026-12-04T10:10:00.000Z",
    syncState: "local",
  },
  {
    id: "task-4",
    workspaceId: "ws-guest",
    title: "Plan a weekend trip to the coast",
    notes: "Find a quiet town, check the train times, book somewhere small.",
    status: "todo",
    priority: "medium",
    tags: ["travel"],
    position: 0,
    createdAt: "2026-12-04T10:15:00.000Z",
    updatedAt: "2026-12-04T10:15:00.000Z",
    syncState: "local",
  },
  {
    id: "task-5",
    workspaceId: "ws-guest",
    title: "Start learning film photography",
    status: "todo",
    priority: "low",
    isSomeday: true,
    tags: ["hobby"],
    position: 1,
    createdAt: "2026-12-04T10:20:00.000Z",
    updatedAt: "2026-12-04T10:20:00.000Z",
    syncState: "local",
  },
  {
    id: "task-6",
    workspaceId: "ws-inbox",
    title: "Pick up the dry cleaning",
    status: "done",
    priority: "low",
    tags: ["home"],
    position: 2,
    createdAt: "2026-12-05T09:00:00.000Z",
    updatedAt: "2026-12-05T18:30:00.000Z",
    syncState: "local",
  },
];

const DEFAULT_SESSION: SessionState = {
  mode: "guest",
  id: "guest_local_preview",
  displayName: "Guest Explorer",
};

const pageVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: "easeOut" } },
} as const;

const itemVariants = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 300, damping: 22 },
  },
};

const listItemVariants = {
  hidden: { opacity: 0, x: -8 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { type: "spring", stiffness: 400, damping: 24 },
  },
};

export function NofiraWorkspace() {
  const [workspaces, setWorkspaces] =
    useState<WorkspacePage[]>(DEFAULT_WORKSPACES);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>(
    DEFAULT_WORKSPACES[0].id
  );
  const [tasks, setTasks] = useState<TaskItem[]>(DEFAULT_TASKS);
  const { toasts, push: pushToast, dismiss: dismissToast } = useToasts();
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [scope, setScope] = useState<"smart" | "workspace">("smart");
  const [smartFilter, setSmartFilter] = useState<SmartFilter>("today");
  const [captureSignal, setCaptureSignal] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  // Theme is applied after mount so server and first client render agree.
  const [themeMode, setThemeMode] = useState<"system" | "light" | "dark">(
    "system"
  );

  const [systemPrefersDark, setSystemPrefersDark] =
    useState<boolean>(false);

  const isDarkMode = useMemo(() => {
    if (themeMode === "light") return false;
    if (themeMode === "dark") return true;
    return systemPrefersDark;
  }, [themeMode, systemPrefersDark]);

  const cycleThemeMode = useCallback(() => {
    setThemeMode((prev) =>
      prev === "system" ? "light" : prev === "light" ? "dark" : "system"
    );
  }, []);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [capacityOpen, setCapacityOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [createWsOpen, setCreateWsOpen] = useState(false);
  const [session, setSession] = useState<SessionState>(DEFAULT_SESSION);
  const [health, setHealth] = useState<BackendHealth>({
    reachable: false,
    statusText: "Checking API...",
    checkedAt: "",
  });
  const [hydrated, setHydrated] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [focusMode, setFocusMode] = useState<boolean>(false);
  const [focusTaskId, setFocusTaskId] = useState<string | null>(null);
  const [helpModalOpen, setHelpModalOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState<boolean>(false);
  const [renameWsId, setRenameWsId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState<string>("");

  const [syncStatus, setSyncStatus] = useState({
    pending: syncEngine.getPendingCount(),
    synced: syncEngine.getPendingCount() === 0,
    online: typeof navigator === "undefined" || navigator.onLine,
    syncing: false,
  });

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 640) {
      setSidebarCollapsed(true);
    }
  }, []);

  useEffect(() => {
    if (!helpModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setHelpModalOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [helpModalOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;
      if (isInput) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as {
          tasks?: TaskItem[];
          workspaces?: WorkspacePage[];
          session?: SessionState;
        };
        if (parsed.tasks?.length) setTasks(parsed.tasks);
        if (parsed.workspaces?.length) setWorkspaces(parsed.workspaces);
        if (parsed.session) setSession(parsed.session);
      }
    } catch {
    }
    try {
      const savedMode = localStorage.getItem("nofira_theme_mode");
      if (
        savedMode === "light" ||
        savedMode === "dark" ||
        savedMode === "system"
      ) {
        setThemeMode(savedMode);
      }
    } catch {}
    setHydrated(true);
  }, []);

  useEffect(() => {
    const actualDark =
      themeMode === "dark" || (themeMode === "system" && systemPrefersDark);
    try {
      localStorage.setItem("nofira_theme_mode", themeMode);
      localStorage.setItem("nofira_theme", actualDark ? "dark" : "light");
      document.documentElement.dataset.theme = actualDark ? "dark" : "light";
    } catch {}

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemPrefersDark(media.matches);
    const onChange = () => {
      setSystemPrefersDark(media.matches);
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [themeMode, systemPrefersDark, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ tasks, workspaces, session })
      );
    } catch {
    }
  }, [tasks, workspaces, session, hydrated]);

  const refreshHealth = useCallback(async () => {
    const status = await checkBackendHealth();
    setHealth(status);
  }, []);

  useEffect(() => {
    refreshHealth();
  }, [refreshHealth]);

  useEffect(() => {
    if (!health.reachable) return;
    if (session.token) return;
    let cancelled = false;
    void createRemoteGuestSession().then((remote) => {
      if (cancelled || !remote) return;
      setSession((prev) => (prev.token ? prev : remote));
    });
    return () => {
      cancelled = true;
    };
  }, [health.reachable, session.token]);

  useEffect(() => {
    if (!health.reachable) return;
    if (!session.token) return;
    let cancelled = false;
    void fetchWorkspaces(session).then((remoteWorkspaces) => {
      if (cancelled || remoteWorkspaces === null) return;
      if (remoteWorkspaces.length === 0) return;
      setWorkspaces(
        remoteWorkspaces.map((w) => ({
          id: w.id,
          name: w.name,
          icon: w.icon ?? "📝",
          description: "Synced workspace.",
          accessRole:
            session.mode === "authenticated"
              ? (w.role ?? "owner")
              : ("guest" as AccessRole),
          slug: w.slug,
        }))
      );
      setActiveWorkspaceId((current) =>
        remoteWorkspaces.some((w) => w.id === current)
          ? current
          : remoteWorkspaces[0].id
      );
    });
    return () => {
      cancelled = true;
    };
  }, [health.reachable, session]);

  useEffect(() => {
    const unsubscribe = syncEngine.onStatusChange((status) => {
      setSyncStatus((prev) => ({ ...prev, pending: status.pending, synced: status.synced }));
    });

    const flushPending = async () => {
      // Guest/local mode has no API; queued ops would only produce 404s.
      if (!health.reachable || !syncStatus.online || syncStatus.syncing) return;
      setSyncStatus((prev) => ({ ...prev, syncing: true }));
      try {
        const result = await syncEngine.flush({
          createTask: async (task) => {
            const created = await syncTaskCreate(task, session);
            return created !== null;
          },
          updateTask: async (id, patch) => syncTaskUpdate(id, patch, session),
          deleteTask: async (id) => syncTaskDelete(id, session),
        });
        if (result.ok > 0) {
          // Re-fetch tasks after successful sync to get authoritative state
          void fetchTasks(activeWorkspaceId, session).then((remoteTasks) => {
            if (remoteTasks) {
              setTasks((prev) => [
                ...prev.filter((item) => item.workspaceId !== activeWorkspaceId),
                ...remoteTasks,
              ]);
            }
          });
        }
      } finally {
        setSyncStatus((prev) => ({ ...prev, syncing: false }));
      }
    };

    flushPending();

    return unsubscribe;
  }, [health.reachable, session, activeWorkspaceId, syncStatus.online]);

  useEffect(() => {
    const handleOnline = () => {
      syncEngine.reconnect();
      setSyncStatus((prev) => ({ ...prev, online: true }));
    };
    const handleOffline = () => setSyncStatus((prev) => ({ ...prev, online: false }));
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    if (health.reachable && syncStatus.online) {
      void syncEngine.flush({
        createTask: async (task) => {
          const created = await syncTaskCreate(task, session);
          return created !== null;
        },
        updateTask: async (id, patch) => syncTaskUpdate(id, patch, session),
        deleteTask: async (id) => syncTaskDelete(id, session),
      });
    }
  }, [syncStatus.online]);

  useEffect(() => {
    if (!health.reachable) return;
    if (!session.token) return;
    let cancelled = false;
    void fetchTasks(activeWorkspaceId, session).then((remoteTasks) => {
      if (cancelled || remoteTasks === null) return;
      setTasks((prev) => [
        ...prev.filter((item) => item.workspaceId !== activeWorkspaceId),
        ...remoteTasks,
      ]);
    });
    return () => {
      cancelled = true;
    };
  }, [health.reachable, activeWorkspaceId, session]);

  const activeWorkspace = useMemo(
    () =>
      workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0],
    [workspaces, activeWorkspaceId]
  );

  const workspaceTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.workspaceId === activeWorkspace.id)
        .sort((a, b) => a.position - b.position),
    [tasks, activeWorkspace.id]
  );

  const counts = useMemo(() => {
    const today = todayKey();
    const dueKey = (t: TaskItem) => t.dueDate?.slice(0, 10) ?? "";
    const live = tasks.filter((t) => !t.isArchived);
    const open = live.filter((t) => t.status !== "done");

    return {
      today: open.filter(
        (t) => !t.isSomeday && dueKey(t) !== "" && dueKey(t) <= today
      ).length,
      inbox: open.filter((t) => !t.isSomeday && dueKey(t) === "").length,
      upcoming: open.filter(
        (t) => !t.isSomeday && dueKey(t) !== "" && dueKey(t) > today
      ).length,
      someday: open.filter((t) => t.isSomeday).length,
      all: open.length,
      urgent: open.filter(
        (t) => t.priority === "urgent" || t.priority === "high"
      ).length,
      completed: live.filter((t) => t.status === "done").length,
      archived: tasks.filter((t) => t.isArchived).length,
    } as Record<SmartFilter, number>;
  }, [tasks]);

  const selectedTask = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) ?? null,
    [tasks, selectedTaskId]
  );
  const focusedTask = useMemo(
    () => tasks.find((t) => t.id === focusTaskId) ?? null,
    [tasks, focusTaskId]
  );

  const handleStartFocus = (taskId: string) => {
    setFocusTaskId(taskId);
    setFocusMode(true);
  };

  const handleFocusDone = () => {
    setFocusMode(false);
    setFocusTaskId(null);
    setSelectedTaskId(null);
  };


  const visibleTasks = useMemo(() => {
    const isSmart = scope === "smart";
    const filter: SmartFilter = isSmart ? smartFilter : "all";
    const today = todayKey();

    const source = isSmart ? [...tasks] : [...workspaceTasks];
    if (filter === "today") {
      const overdue = (t: TaskItem) => {
        const due = t.dueDate?.slice(0, 10) ?? "";
        return due !== "" && due < today ? 0 : 1;
      };
      source.sort(
        (a, b) => overdue(a) - overdue(b) || a.position - b.position
      );
    } else if (filter === "upcoming") {
      source.sort(
        (a, b) =>
          (a.dueDate ?? "").localeCompare(b.dueDate ?? "") ||
          a.position - b.position
      );
    } else if (filter === "completed") {
      source.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    } else {
      source.sort((a, b) => a.position - b.position);
    }

    const filtered = source.filter((t) => {
      if (filter === "archived") {
        if (t.isArchived !== true) return false;
      } else if (t.isArchived) {
        return false;
      }

      if (filter !== "archived" && filter !== "completed") {
        if (t.status === "done") return false;
      }

      const due = t.dueDate?.slice(0, 10) ?? "";
      switch (filter) {
        case "today":
          if (t.isSomeday || due === "" || due > today) return false;
          break;
        case "inbox":
          if (t.isSomeday || due !== "") return false;
          break;
        case "upcoming":
          if (t.isSomeday || due === "" || due <= today) return false;
          break;
        case "someday":
          if (!t.isSomeday) return false;
          break;
        case "urgent":
          if (t.priority !== "urgent" && t.priority !== "high") return false;
          break;
        case "completed":
          if (t.status !== "done") return false;
          break;
        default:
          break;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${t.title} ${t.notes ?? ""} ${t.tags.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // Nest children under their parent. Parents are only settable at creation
    // time, so the tree is acyclic and this walk always terminates.
    const byId = new Map(filtered.map((t) => [t.id, t]));
    const children = new Map<string, TaskItem[]>();
    const roots: TaskItem[] = [];
    for (const task of filtered) {
      if (task.parentTaskId && byId.has(task.parentTaskId)) {
        const list = children.get(task.parentTaskId) ?? [];
        list.push(task);
        children.set(task.parentTaskId, list);
      } else {
        roots.push(task);
      }
    }

    const ordered: TaskItem[] = [];
    const push = (task: TaskItem, depth: number) => {
      ordered.push({ ...task, depth });
      for (const child of children.get(task.id) ?? []) push(child, depth + 1);
    };
    for (const root of roots) push(root, 0);
    return ordered;
  }, [tasks, workspaceTasks, scope, smartFilter, searchQuery]);

  const handleAddTask = useCallback(
    (
      rawTitle: string,
      priority: TaskPriority = "medium",
      parentTaskId?: string,
      extras?: { dueDate?: string; tags?: string[] }
    ) => {
      const parsed = parseQuickAdd(rawTitle);
      const title = parsed.title || rawTitle.trim();
      if (!title) return;

      const inSomeday = scope === "smart" && smartFilter === "someday";
      const defaultsToToday = scope === "smart" && smartFilter === "today";
      const defaultsToTomorrow =
        scope === "smart" && smartFilter === "upcoming";
      const dueDate = inSomeday
        ? undefined
        : parsed.dueDate ??
          extras?.dueDate ??
          (defaultsToToday
            ? todayKey()
            : defaultsToTomorrow
            ? addDaysKey(1)
            : undefined);
      const tags = Array.from(
        new Set([...parsed.tags, ...(extras?.tags ?? [])])
      );

      const now = new Date().toISOString();
      const newTask: TaskItem = {
        id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        workspaceId: activeWorkspace.id,
        title,
        status: "todo",
        priority: parsed.priority ?? priority,
        tags,
        dueDate,
        isSomeday: inSomeday || undefined,
        position: workspaceTasks.length,
        createdAt: now,
        updatedAt: now,
        syncState: health.reachable ? "pending" : "local",
        parentTaskId,
      };

      setTasks((prev) => [...prev, newTask]);

      if (health.reachable) syncEngine.record("create", newTask);
      if (health.reachable) {
        void syncTaskCreate(newTask, session).then((createdTask) => {
          setTasks((prev) =>
            prev.map((item) =>
              item.id === newTask.id
                ? createdTask ?? { ...item, syncState: "local" }
                : item
            )
          );
          syncEngine.confirm(`create_${newTask.id}`);
        });
      }
    },
    [
      activeWorkspace.id,
      workspaceTasks.length,
      health.reachable,
      session,
      scope,
      smartFilter,
    ]
  );

  const handleUpdateTask = useCallback(
    (id: string, patch: Partial<TaskItem>) => {
      const now = new Date().toISOString();
      const currentTask = tasks.find((t) => t.id === id);

      setTasks((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                ...patch,
                updatedAt: now,
                syncState: health.reachable ? "pending" : "local",
              }
            : item
        )
      );

      if (health.reachable) syncEngine.record("update", { id, ...patch });
      if (health.reachable) {
        void syncTaskUpdate(id, patch, session).then((ok) => {
          setTasks((prev) =>
            prev.map((item) =>
              item.id === id
                ? { ...item, syncState: ok ? "synced" : "local" }
                : item
            )
          );
          syncEngine.confirm(`update_${id}`);
        });
      }
    },
    [health.reachable, session, tasks]
  );

  const handleDeleteTask = useCallback(
    (id: string) => {
      // Capture before removing so the toast can name what was trashed.
      const removed = tasks.filter((item) => item.id === id);
      const childCount = tasks.filter((item) => item.parentTaskId === id).length;
      const title = removed[0]?.title ?? "Task";

      setTasks((prev) =>
        prev.filter(
          (item) => item.id !== id && item.parentTaskId !== id
        )
      );
      if (health.reachable) syncEngine.record("delete", { id });

      const undoTarget = removed[0];
      if (undoTarget) {
        pushToast({
          message:
            childCount > 0
              ? `Deleted "${title}" and ${childCount} sub-task${childCount === 1 ? "" : "s"}`
              : `Deleted "${title}"`,
          tone: "danger",
          durationMs: 8000,
          action: {
            label: "Undo",
            onClick: () => {
              // Optimistic restore: put the task back immediately, then let the
              // backend un-trash the row (which covers the subtree too).
              setTasks((prev) =>
                prev.some((item) => item.id === undoTarget.id)
                  ? prev
                  : [...prev, undoTarget]
              );
              if (health.reachable) {
                void restoreTask(id, session).then((ok) => {
                  syncEngine.confirm(`delete_${id}`);
                  if (!ok) {
                    pushToast({
                      message: "Could not restore from the server",
                      tone: "danger",
                    });
                  }
                });
              }
            },
          },
        });
      }

      if (health.reachable) {
        void syncTaskDelete(id, session).then(() => {
          syncEngine.confirm(`delete_${id}`);
        });
      }
    },
    [health.reachable, session, tasks, pushToast]
  );

  const handleReorderTask = useCallback(
    (draggedId: string, targetId: string) => {
      setTasks((prev) => {
        const current = prev
          .filter((t) => t.workspaceId === activeWorkspace.id)
          .sort((a, b) => a.position - b.position);
        const others = prev.filter((t) => t.workspaceId !== activeWorkspace.id);

        const fromIdx = current.findIndex((t) => t.id === draggedId);
        const toIdx = current.findIndex((t) => t.id === targetId);
        if (fromIdx === -1 || toIdx === -1) return prev;

        const next = [...current];
        const [moved] = next.splice(fromIdx, 1);
        next.splice(toIdx, 0, moved);

        const reindexed = next.map((item, idx) => ({
          ...item,
          position: idx,
        }));

        for (const item of reindexed) {
          if (health.reachable) {
            syncEngine.record("update", { id: item.id, position: item.position });
          }
        }

        return [...others, ...reindexed];
      });
    },
    [activeWorkspace.id, health.reachable]
  );

  const handleCreateWorkspace = () => {
    setCreateWsOpen(true);
  };

  // On phones the sidebar is a drawer, so a selection should dismiss it.
  const closeSidebarOnMobile = useCallback(() => {
    if (typeof window !== "undefined" && window.innerWidth < 640) {
      setSidebarCollapsed(true);
    }
  }, []);

  const handleConfirmCreateWorkspace = async (
    name: string,
    icon: string
  ): Promise<void> => {
    const now = new Date().toISOString();
    const created: WorkspacePage = {
      id: `ws_${Date.now()}`,
      name,
      icon,
      description: "New personal project.",
      accessRole: "owner",
    };

    if (health.reachable) {
      const remote = await createWorkspace(name, icon, session);
      if (remote) {
        created.id = remote.id;
        created.slug = remote.slug;
      }
    }

    setWorkspaces((prev) => [...prev, created]);
    setActiveWorkspaceId(created.id);
    setScope("workspace");
    closeSidebarOnMobile();
  };

  const handleSelectSmartFilter = useCallback((filter: SmartFilter) => {
    setSmartFilter(filter);
    setScope("smart");
    closeSidebarOnMobile();
  }, [closeSidebarOnMobile]);

  const handleSelectWorkspace = useCallback((id: string) => {
    setActiveWorkspaceId(id);
    setScope("workspace");
    closeSidebarOnMobile();
  }, [closeSidebarOnMobile]);

  const handleStartCapture = useCallback(() => {
    setViewMode("list");
    setCaptureSignal((value) => value + 1);
  }, []);

  const handleStartRename = (ws: WorkspacePage) => {
    setRenameWsId(ws.id);
    setRenameDraft(ws.name);
  };

  const handleCancelRename = () => {
    setRenameWsId(null);
    setRenameDraft("");
  };

  const handleSaveRename = useCallback(
    async (id: string) => {
      const trimmed = renameDraft.trim();
      if (!trimmed || trimmed === workspaces.find((w) => w.id === id)?.name) {
        setRenameWsId(null);
        setRenameDraft("");
        return;
      }

      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === id ? { ...w, name: trimmed } : w
        )
      );
      setRenameWsId(null);
      setRenameDraft("");
    },
    [renameDraft, workspaces]
  );

  const smartMeta = SMART_LISTS[smartFilter];
  const headerView: WorkspacePage =
    scope === "smart"
      ? {
          id: `smart_${smartFilter}`,
          name: smartMeta.label,
          icon: smartMeta.emoji,
          description: smartMeta.description,
          accessRole: "owner",
        }
      : activeWorkspace;

  const todayLabel = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
  const workspaceOpen = workspaceTasks.filter(
    (t) => !t.isArchived && t.status !== "done"
  ).length;
  const workspaceCompleted = workspaceTasks.filter(
    (t) => !t.isArchived && t.status === "done"
  ).length;

  return (
    <div className="app-canvas flex h-dvh w-full overflow-hidden">
      <motion.div
        initial="hidden"
        animate="visible"
        variants={pageVariants}
        className="window"
      >
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
          workspaces={workspaces}
          activeWorkspaceId={activeWorkspace.id}
          onSelectWorkspace={handleSelectWorkspace}
          onCreateWorkspace={handleCreateWorkspace}
          scope={scope}
          smartFilter={smartFilter}
          onSelectSmartFilter={handleSelectSmartFilter}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          session={session}
          onOpenAuthModal={() => setAuthModalOpen(true)}
          counts={counts}
          viewMode={viewMode}
          onChangeViewMode={(mode) => {
            setViewMode(mode);
            closeSidebarOnMobile();
          }}
          onStartRename={handleStartRename}
          onCancelRename={handleCancelRename}
          onSaveRename={handleSaveRename}
          renameWsId={renameWsId}
          renameDraft={renameDraft}
          onRenameChange={setRenameDraft}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar
            sidebarCollapsed={sidebarCollapsed}
            onExpandSidebar={() => setSidebarCollapsed(false)}
            workspace={headerView}
            viewMode={viewMode}
            onChangeViewMode={setViewMode}
            health={health}
            onRefreshHealth={refreshHealth}
            session={session}
            onOpenAuthModal={() => setAuthModalOpen(true)}
            onOpenPeople={() => setPeopleOpen(true)}
            onOpenCapacity={() => setCapacityOpen(true)}
            onOpenNotes={() => setNotesOpen(true)}
            isDarkMode={isDarkMode}
            toggleTheme={cycleThemeMode}
            syncStatus={
              hydrated
                ? { pending: syncStatus.pending, synced: syncStatus.synced }
                : { pending: 0, synced: true }
            }
          />

          <div className="flex min-h-0 flex-1">
            <main className="min-w-0 flex-1 overflow-y-auto">
              <motion.div
                initial="hidden"
                animate="visible"
                variants={pageVariants}
                className="mx-auto w-full max-w-[880px] px-5 pb-24 pt-7 sm:px-8 sm:pt-9 lg:px-12"
              >
                <div className="mb-7 flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] border border-[var(--hairline)] bg-[var(--card)] text-2xl shadow-[var(--card-shadow)]">
                    <span className="leading-none">{headerView.icon}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <h1 className="truncate text-[26px] font-semibold leading-tight tracking-[-0.03em] text-[var(--ink)]">
                      {headerView.name}
                    </h1>
                    <p className="mt-1 max-w-xl text-[12.5px] leading-relaxed text-[var(--ink-2)]">
                      {headerView.description}
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[var(--ink-3)]">
                      {scope === "smart" ? (
                        <>
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="status-dot"
                              data-status="in_progress"
                            />
                            {counts[smartFilter]}{" "}
                            {counts[smartFilter] === 1 ? "task" : "tasks"}
                          </span>
                          <span className="h-1 w-1 rounded-full bg-[var(--ink-3)] opacity-40" />
                          <span>
                            {smartFilter === "today"
                              ? hydrated
                                ? todayLabel
                                : "Today"
                              : "Across your projects"}
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="status-dot"
                              data-status="in_progress"
                            />
                            {workspaceOpen} open
                          </span>
                          <span className="h-1 w-1 rounded-full bg-[var(--ink-3)] opacity-40" />
                          <span>{workspaceCompleted} completed</span>
                          <span className="h-1 w-1 rounded-full bg-[var(--ink-3)] opacity-40" />
                          <span>Personal project</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                {viewMode === "list" ? (
                  <motion.div
                    initial="hidden"
                    animate="visible"
                    variants={pageVariants}
                    className="mt-5"
                  >
                    <TaskListView
                      tasks={visibleTasks}
                      onAddTask={handleAddTask}
                      onUpdateTask={handleUpdateTask}
                      onDeleteTask={handleDeleteTask}
                      onReorderTask={handleReorderTask}
                      onOpenTask={setSelectedTaskId}
                      onFocusTask={handleStartFocus}
                      selectedTaskId={selectedTaskId}
                      addTargetName={activeWorkspace.name}
                      focusSignal={captureSignal}
                      hideComposer={
                        scope === "smart" &&
                        (smartFilter === "completed" ||
                          smartFilter === "archived")
                      }
                      canReorder={
                        !(
                          scope === "smart" &&
                          (smartFilter === "upcoming" ||
                            smartFilter === "completed")
                        )
                      }
                    />
                  </motion.div>
                ) : null}

                {viewMode === "board" ? (
                  <motion.div
                    initial="hidden"
                    animate="visible"
                    variants={pageVariants}
                    className="mt-5"
                  >
                    <TaskBoardView
                      tasks={visibleTasks}
                      onAddTask={(title) => handleAddTask(title)}
                      onUpdateTask={handleUpdateTask}
                    />
                  </motion.div>
                ) : null}

                {viewMode === "table" ? (
                  <motion.div
                    initial="hidden"
                    animate="visible"
                    variants={pageVariants}
                    className="mt-5"
                  >
                    <TaskTableView
                      tasks={visibleTasks}
                      onUpdateTask={handleUpdateTask}
                      onDeleteTask={handleDeleteTask}
                    />
                  </motion.div>
                ) : null}
              </motion.div>
            </main>

            {selectedTask && (
              <TaskDetailPanel
                task={selectedTask}
                onClose={() => setSelectedTaskId(null)}
                onUpdateTask={handleUpdateTask}
              />
            )}
          </div>
        </div>

        {focusMode && focusedTask && (
          <FocusView
            task={focusedTask}
            onClose={() => setFocusMode(false)}
            onDone={() => {
              handleFocusDone();
              // mark task done
              handleUpdateTask(focusedTask.id, { status: "done" });
            }}
          />
        )}

        {commandPaletteOpen && (
          <CommandPalette
            tasks={visibleTasks}
            workspaces={workspaces}
            onOpenTask={setSelectedTaskId}
            onOpenWorkspace={handleSelectWorkspace}
            onChangeViewMode={setViewMode}
            onClose={() => setCommandPaletteOpen(false)}
          />
        )}

        <AuthGuestModal
          open={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          session={session}
          onSessionChange={setSession}
        />

        <CreateWorkspaceModal
          open={createWsOpen}
          onClose={() => setCreateWsOpen(false)}
          onCreate={handleConfirmCreateWorkspace}
        />

        {peopleOpen && session.token ? (
          <PeopleDialog session={session} onClose={() => setPeopleOpen(false)} />
        ) : null}

        {notesOpen ? (
          <NotesPanel
            workspaceId={activeWorkspaceId}
            session={session}
            onClose={() => setNotesOpen(false)}
            available={health.reachable}
          />
        ) : null}

        {capacityOpen ? (
          <CapacityView
            tasks={tasks}
            onClose={() => setCapacityOpen(false)}
            onOpenTask={(id) => {
              setCapacityOpen(false);
              setSelectedTaskId(id);
            }}
          />
        ) : null}

        <ToastViewport toasts={toasts} onDismiss={dismissToast} />

        <KeyboardShortcuts
          session={session}
          onAddTask={handleStartCapture}
          onToggleSidebar={() => setSidebarCollapsed((prev) => !prev)}
          onToggleHelp={() => setHelpModalOpen((prev) => !prev)}
          onChangeViewMode={setViewMode}
          onOpenTask={setSelectedTaskId}
          onCloseTask={() => setSelectedTaskId(null)}
          selectedTaskId={selectedTaskId}
          tasks={visibleTasks}
          onUpdateTask={handleUpdateTask}
          onDeleteTask={handleDeleteTask}
        />

        {helpModalOpen && (
          <div
            className="modal-backdrop"
            onClick={() => setHelpModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label="Keyboard shortcuts"
              className="sheet !max-w-lg"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="sheet-title">Keyboard shortcuts</h2>
                  <p className="sheet-subtitle">
                    Move around Nofira without reaching for the mouse.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setHelpModalOpen(false)}
                  className="icon-btn"
                  title="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-5 grid gap-6 sm:grid-cols-2">
                <section>
                  <h3 className="sidebar-label !px-0 pb-2">Global</h3>
                  <div className="space-y-1.5">
                    <ShortcutRow keys={["?"]} label="Open help" />
                    <ShortcutRow keys={["⌘", "K"]} label="Command palette" />
                    <ShortcutRow keys={["⌘", "N"]} label="New task" />
                    <ShortcutRow keys={["⌘", "\\"]} label="Toggle sidebar" />
                    <ShortcutRow keys={["1"]} label="List view" />
                    <ShortcutRow keys={["2"]} label="Board view" />
                    <ShortcutRow keys={["3"]} label="Table view" />
                  </div>
                </section>

                <section>
                  <h3 className="sidebar-label !px-0 pb-2">
                    When a task is open
                  </h3>
                  <div className="space-y-1.5">
                    <ShortcutRow keys={["↑", "↓"]} label="Previous / next" />
                    <ShortcutRow keys={["Enter"]} label="Toggle done" />
                    <ShortcutRow keys={["Del"]} label="Delete task" />
                    <ShortcutRow keys={["Esc"]} label="Close panel" />
                  </div>
                </section>
              </div>

              <p className="mt-5 rounded-[10px] border border-[var(--hairline)] bg-[var(--field)] px-3 py-2 text-[11px] text-[var(--ink-2)]">
                Use ⌘ on macOS, Ctrl on Windows and Linux.
              </p>
            </motion.div>
          </div>
        )}
      </motion.div>
    </div>
  );
}

function ShortcutRow({ keys, label }: { keys: string[]; label: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[12px] text-[var(--ink-2)]">{label}</span>
      <span className="flex shrink-0 gap-1">
        {keys.map((k) => (
          <kbd key={k} className="kbd">
            {k}
          </kbd>
        ))}
      </span>
    </div>
  );
}
