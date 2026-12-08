"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { AuthGuestModal } from "@/components/AuthGuestModal";
import { CreateWorkspaceModal } from "@/components/CreateWorkspaceModal";
import { Sidebar } from "@/components/Sidebar";
import { TaskBoardView } from "@/components/TaskBoardView";
import { TaskDetailPanel } from "@/components/TaskDetailPanel";
import { TaskListView } from "@/components/TaskListView";
import { TaskTableView } from "@/components/TaskTableView";
import { TopBar } from "@/components/TopBar";
import { KeyboardShortcuts } from "@/components/KeyboardShortcuts";
import {
  checkBackendHealth,
  createRemoteGuestSession,
  createWorkspace,
  fetchTasks,
  fetchWorkspaces,
  syncTaskCreate,
  syncTaskDelete,
  syncTaskUpdate,
} from "@/lib/api";
import { syncEngine } from "@/lib/sync";
import type {
  BackendHealth,
  SessionState,
  SmartFilter,
  TaskItem,
  TaskPriority,
  ViewMode,
  WorkspacePage,
} from "@/types/todo";

const STORAGE_KEY = "notion_todo_workspace_v1";

const DEFAULT_WORKSPACES: WorkspacePage[] = [
  {
    id: "ws-roadmap",
    name: "Product Launch",
    icon: "🚀",
    description:
      "Notion-inspired collaborative to-do list with optimistic updates and guest access.",
    accessRole: "owner",
    sharedCount: 3,
  },
  {
    id: "ws-inbox",
    name: "Personal Inbox",
    icon: "📝",
    description: "Quick daily tasks, inline notes, and priority triage.",
    accessRole: "owner",
  },
  {
    id: "ws-guest",
    name: "Shared Guest Board",
    icon: "🔗",
    description: "Publicly shareable workspace scoped by guest session tokens.",
    accessRole: "guest",
    sharedCount: 5,
  },
];

const DEFAULT_TASKS: TaskItem[] = [
  {
    id: "task-1",
    workspaceId: "ws-roadmap",
    title: "Wire local Floci AWS emulation endpoints (127.0.0.1:4566)",
    notes: "Use 127.0.0.1 instead of localhost for RDS, Redis, Secrets Manager.",
    status: "done",
    priority: "high",
    tags: ["infra", "floci"],
    position: 0,
    createdAt: "2026-12-04T10:00:00.000Z",
    updatedAt: "2026-12-04T10:00:00.000Z",
    syncState: "local",
  },
  {
    id: "task-2",
    workspaceId: "ws-roadmap",
    title: "Build Notion-inspired minimal task blocks with inline editing",
    notes: "Click any task title to edit inline, or drag the handle to reorder.",
    status: "in_progress",
    priority: "urgent",
    dueDate: "2026-12-06",
    tags: ["frontend", "ui"],
    position: 1,
    createdAt: "2026-12-04T10:05:00.000Z",
    updatedAt: "2026-12-04T10:05:00.000Z",
    syncState: "local",
  },
  {
    id: "task-3",
    workspaceId: "ws-roadmap",
    title: "Connect PostgreSQL + Redis guest session endpoints",
    notes: "Sync /api/v1/auth, /api/v1/guest/sessions, and /api/v1/tasks.",
    status: "todo",
    priority: "high",
    dueDate: "2026-12-08",
    tags: ["backend", "postgres"],
    position: 2,
    createdAt: "2026-12-04T10:10:00.000Z",
    updatedAt: "2026-12-04T10:10:00.000Z",
    syncState: "local",
  },
  {
    id: "task-4",
    workspaceId: "ws-inbox",
    title: "Review rate-limiting thresholds for 10k concurrent users",
    status: "todo",
    priority: "medium",
    tags: ["redis", "scale"],
    position: 0,
    createdAt: "2026-12-04T10:15:00.000Z",
    updatedAt: "2026-12-04T10:15:00.000Z",
    syncState: "local",
  },
  {
    id: "task-5",
    workspaceId: "ws-guest",
    title: "Test read/write guest link permissions in incognito",
    status: "todo",
    priority: "low",
    tags: ["guest-access"],
    position: 0,
    createdAt: "2026-12-04T10:20:00.000Z",
    updatedAt: "2026-12-04T10:20:00.000Z",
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

export function NotionTodoWorkspace() {
  const [workspaces, setWorkspaces] =
    useState<WorkspacePage[]>(DEFAULT_WORKSPACES);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>(
    DEFAULT_WORKSPACES[0].id
  );
  const [tasks, setTasks] = useState<TaskItem[]>(DEFAULT_TASKS);
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [smartFilter, setSmartFilter] = useState<SmartFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [createWsOpen, setCreateWsOpen] = useState(false);
  const [session, setSession] = useState<SessionState>(DEFAULT_SESSION);
  const [health, setHealth] = useState<BackendHealth>({
    reachable: false,
    statusText: "Checking API...",
    checkedAt: "",
  });
  const [hydrated, setHydrated] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [helpModalOpen, setHelpModalOpen] = useState(false);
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
    setHydrated(true);
  }, []);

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
          accessRole: session.mode === "authenticated" ? "owner" : "guest",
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
      if (!syncStatus.online || syncStatus.syncing) return;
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
    if (syncStatus.online) {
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

  const counts = useMemo(
    () => {
      const live = workspaceTasks.filter((t) => !t.isArchived);
      return {
        all: live.length,
        active: live.filter((t) => t.status !== "done").length,
        urgent: live.filter(
          (t) => t.priority === "urgent" || t.priority === "high"
        ).length,
        completed: live.filter((t) => t.status === "done").length,
        archived: workspaceTasks.filter((t) => t.isArchived).length,
      };
    },
    [workspaceTasks]
  );

  const selectedTask = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) ?? null,
    [tasks, selectedTaskId]
  );

  const visibleTasks = useMemo(() => {
    const filtered = workspaceTasks.filter((t) => {
      if (smartFilter === "archived") return t.isArchived === true;
      if (t.isArchived) return false;
      if (smartFilter === "active" && t.status === "done") return false;
      if (
        smartFilter === "urgent" &&
        t.priority !== "urgent" &&
        t.priority !== "high"
      ) {
        return false;
      }
      if (smartFilter === "completed" && t.status !== "done") return false;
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
  }, [workspaceTasks, smartFilter, searchQuery]);

  const handleAddTask = useCallback(
    (
      title: string,
      priority: TaskPriority = "medium",
      parentTaskId?: string
    ) => {
      const now = new Date().toISOString();
      const newTask: TaskItem = {
        id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        workspaceId: activeWorkspace.id,
        title,
        status: "todo",
        priority,
        tags: [],
        position: workspaceTasks.length,
        createdAt: now,
        updatedAt: now,
        syncState: health.reachable ? "pending" : "local",
        parentTaskId,
      };

      setTasks((prev) => [...prev, newTask]);

      syncEngine.record("create", newTask);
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
    [activeWorkspace.id, workspaceTasks.length, health.reachable, session]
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

      syncEngine.record("update", { id, ...patch });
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
      setTasks((prev) => prev.filter((item) => item.id !== id));
      syncEngine.record("delete", { id });
      if (health.reachable) {
        void syncTaskDelete(id, session).then(() => {
          syncEngine.confirm(`delete_${id}`);
        });
      }
    },
    [health.reachable, session]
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
          syncEngine.record("update", { id: item.id, position: item.position });
        }

        return [...others, ...reindexed];
      });
    },
    [activeWorkspace.id]
  );

  const handleCreateWorkspace = () => {
    setCreateWsOpen(true);
  };

  const handleConfirmCreateWorkspace = async (
    name: string,
    icon: string
  ): Promise<void> => {
    const now = new Date().toISOString();
    const created: WorkspacePage = {
      id: `ws_${Date.now()}`,
      name,
      icon,
      description: "New Notion-style task workspace page.",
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
  };

  return (
    <div className="app-canvas flex h-screen w-full overflow-hidden text-[#37352f]">
      <motion.div
        initial="hidden"
        animate="visible"
        variants={pageVariants}
        className="flex h-screen w-full"
      >
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(true)}
          workspaces={workspaces}
          activeWorkspaceId={activeWorkspace.id}
          onSelectWorkspace={setActiveWorkspaceId}
          onCreateWorkspace={handleCreateWorkspace}
          smartFilter={smartFilter}
          onSelectSmartFilter={setSmartFilter}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          session={session}
          onOpenAuthModal={() => setAuthModalOpen(true)}
          counts={counts}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar
            sidebarCollapsed={sidebarCollapsed}
            onExpandSidebar={() => setSidebarCollapsed(false)}
            workspace={activeWorkspace}
            viewMode={viewMode}
            onChangeViewMode={setViewMode}
            health={health}
            onRefreshHealth={refreshHealth}
            session={session}
            onOpenAuthModal={() => setAuthModalOpen(true)}
          />

          <main className="flex flex-1 overflow-hidden">
            <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 sm:py-8 md:px-14 lg:px-24">
            <motion.div
              initial="hidden"
              animate="visible"
              variants={pageVariants}
              className="mx-auto max-w-4xl"
            >
              <div className="mb-6">
                <div className="mb-2 text-4xl leading-none">
                  {activeWorkspace.icon}
                </div>
                <h1 className="text-3xl font-semibold tracking-tight text-[#37352f]">
                  {activeWorkspace.name}
                </h1>
                <p className="mt-1.5 text-sm text-[#787774]">
                  {activeWorkspace.description}
                </p>
              </div>

              {viewMode === "list" ? (
                <motion.div
                  initial="hidden"
                  animate="visible"
                  variants={pageVariants}
                  className="mt-4"
                >
                  <TaskListView
                    tasks={visibleTasks}
                    onAddTask={handleAddTask}
                    onUpdateTask={handleUpdateTask}
                    onDeleteTask={handleDeleteTask}
                    onReorderTask={handleReorderTask}
                    onOpenTask={setSelectedTaskId}
                    selectedTaskId={selectedTaskId}
                  />
                </motion.div>
              ) : null}

              {viewMode === "board" ? (
                <motion.div
                  initial="hidden"
                  animate="visible"
                  variants={pageVariants}
                  className="mt-4"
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
                  className="mt-4"
                >
                  <TaskTableView
                    tasks={visibleTasks}
                    onUpdateTask={handleUpdateTask}
                    onDeleteTask={handleDeleteTask}
                  />
                </motion.div>
              ) : null}
            </motion.div>
            </div>
          </main>

          {selectedTask && (
            <TaskDetailPanel
              task={selectedTask}
              onClose={() => setSelectedTaskId(null)}
              onUpdateTask={handleUpdateTask}
            />
          )}
        </div>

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

        <KeyboardShortcuts
          session={session}
          onAddTask={() => {
            // no-op: add task requires a title; handled by UI buttons
          }}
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
          <div className="fixed inset-0 z-50 flex items-center justify-center">
            <div
              className="fixed inset-0 bg-black/40 backdrop-blur-sm"
              onClick={() => setHelpModalOpen(false)}
            />
            <div className="relative w-full max-w-2xl rounded-lg border border-[#e9e9e7] bg-white shadow-xl p-6 m-4">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-[#37352f]">
                  Keyboard shortcuts
                </h2>
                <button
                  onClick={() => setHelpModalOpen(false)}
                  className="rounded p-1 text-[#787774] hover:bg-[#efefed] transition-colors"
                  title="Close"
                >
                  <span className="text-[11px] font-medium">✕</span>
                </button>
              </div>
              <div className="space-y-3">
                <div>
                  <h3 className="mb-2 text-xs font-medium text-[#9b9a97] uppercase tracking-wider">
                    Global
                  </h3>
                  <div className="grid gap-1">
                    <ShortcutRow keys={["?"]} label="Open this help menu" />
                    <ShortcutRow keys={["⌘K", "Ctrl+K"]} label="Toggle sidebar" />
                    <ShortcutRow keys={["⌘N", "Ctrl+N"]} label="New task" />
                    <ShortcutRow keys={["1"]} label="List view" />
                    <ShortcutRow keys={["2"]} label="Board view" />
                    <ShortcutRow keys={["3"]} label="Table view" />
                  </div>
                </div>
                <div>
                  <h3 className="mb-2 text-xs font-medium text-[#9b9a97] uppercase tracking-wider">
                    Task (when a task is open)
                  </h3>
                  <div className="grid gap-1">
                    <ShortcutRow keys={["↑", "↓"]} label="Previous / next task" />
                    <ShortcutRow keys={["Enter"]} label="Toggle done status" />
                    <ShortcutRow keys={["Delete", "Backspace"]} label="Delete task" />
                    <ShortcutRow keys={["Esc"]} label="Close task panel" />
                  </div>
                </div>
              </div>
              <p className="mt-4 text-[11px] text-[#9b9a97]">
                ⌘ = Command on Mac, Ctrl on Windows/Linux
              </p>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}

function ShortcutRow({ keys, label }: { keys: string[]; label: string }) {
  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <div className="flex gap-1">
        {keys.map((k) => (
          <span
            key={k}
            className="inline-flex items-center justify-center min-w-5 h-5 rounded border border-[#e9e9e7] bg-[#fbfbfa] px-1 text-[11px] text-[#5f5e5b] font-mono shadow-xs"
          >
            {k}
          </span>
        ))}
      </div>
      <span className="text-[#5f5e5b]">{label}</span>
    </div>
  );
}