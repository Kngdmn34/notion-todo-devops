"use client";

import { motion } from "framer-motion";
import {
  Archive,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit,
  Flame,
  Inbox,
  Kanban,
  Layers,
  ListTodo,
  Moon,
  Plus,
  Save,
  Search,
  ShieldCheck,
  Table2,
  UserCheck,
  X,
} from "lucide-react";
import { ENV } from "@/lib/env";
import NofiraMark from "@/components/NofiraMark";
import type { SessionState, SmartFilter, ViewMode, WorkspacePage } from "@/types/todo";

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  workspaces: WorkspacePage[];
  activeWorkspaceId: string;
  onSelectWorkspace: (id: string) => void;
  onCreateWorkspace: () => void;
  onStartRename: (ws: WorkspacePage) => void;
  onCancelRename: () => void;
  onSaveRename: (id: string) => void;
  renameWsId: string | null;
  renameDraft: string;
  onRenameChange: (v: string) => void;
  scope: "smart" | "workspace";
  smartFilter: SmartFilter;
  onSelectSmartFilter: (filter: SmartFilter) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  session: SessionState;
  onOpenAuthModal: () => void;
  counts: Record<SmartFilter, number>;
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
}

const FILTERS: {
  id: SmartFilter;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "today", label: "Today", icon: CalendarCheck },
  { id: "inbox", label: "Inbox", icon: Inbox },
  { id: "upcoming", label: "Upcoming", icon: CalendarDays },
  { id: "someday", label: "Someday", icon: Moon },
  { id: "all", label: "All Tasks", icon: Layers },
  { id: "urgent", label: "High & Urgent", icon: Flame },
  { id: "completed", label: "Completed", icon: CheckCircle2 },
  { id: "archived", label: "Archived", icon: Archive },
];

const VIEW_MODES: {
  id: ViewMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "list", label: "List", icon: ListTodo },
  { id: "board", label: "Board", icon: Kanban },
  { id: "table", label: "Table", icon: Table2 },
];

const drawerVariants = {
  hidden: { x: "-100%", transition: { duration: 0.22, ease: "easeOut" } },
  visible: {
    x: 0,
    transition: { type: "spring", stiffness: 420, damping: 34 },
  },
} as const;

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  workspaces,
  activeWorkspaceId,
  onSelectWorkspace,
  onCreateWorkspace,
  onStartRename,
  onCancelRename,
  onSaveRename,
  renameWsId,
  renameDraft,
  onRenameChange,
  scope,
  smartFilter,
  onSelectSmartFilter,
  searchQuery,
  onSearchChange,
  session,
  onOpenAuthModal,
  counts,
  viewMode,
  onChangeViewMode,
}: SidebarProps) {
  const countFor = (id: SmartFilter) => counts[id];
  if (collapsed) {
    return (
      <motion.aside
        initial="hidden"
        animate="visible"
        variants={drawerVariants}
        className="sidebar hidden w-[56px] items-center sm:static sm:flex"
      >
        <div className="flex w-full flex-col items-center gap-1 py-3">
          <NofiraMark size={28} label={ENV.appName} title={ENV.appName} />
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Expand sidebar"
            className="icon-btn mt-1"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex w-full flex-col items-center gap-1 px-2">
          {FILTERS.map((filter) => {
            const Icon = filter.icon;
            const active = scope === "smart" && smartFilter === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                onClick={() => onSelectSmartFilter(filter.id)}
                title={filter.label}
                data-active={active}
                className="nav-item !w-9 !justify-center !px-0"
              >
                <Icon
                  className={`h-4 w-4 ${
                    active ? "text-[var(--accent)]" : "text-[var(--ink-3)]"
                  }`}
                />
              </button>
            );
          })}
        </div>

        <div className="my-3 h-px w-6 bg-[var(--hairline)]" />

        <div className="flex w-full flex-1 flex-col items-center gap-1.5 overflow-y-auto px-2">
          {workspaces.map((ws) => {
            const active = scope === "workspace" && ws.id === activeWorkspaceId;
            return (
              <motion.button
                key={ws.id}
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.94 }}
                type="button"
                onClick={() => onSelectWorkspace(ws.id)}
                title={ws.name}
                className={`flex h-8 w-8 items-center justify-center rounded-[9px] text-sm transition-colors ${
                  active
                    ? "bg-[var(--raised)] shadow-[var(--raised-shadow)]"
                    : "bg-[var(--field)] hover:bg-[var(--hover)]"
                }`}
              >
                <span className="leading-none">{ws.icon}</span>
              </motion.button>
            );
          })}
        </div>

        <div className="w-full px-2 pb-3">
          <button
            type="button"
            onClick={onOpenAuthModal}
            title={session.displayName}
            className="mx-auto flex h-8 w-8 items-center justify-center rounded-full bg-[var(--field)] text-[10px] font-semibold text-[var(--ink-2)] transition-colors hover:bg-[var(--hover)]"
          >
            {initials(session.displayName) || "N"}
          </button>
        </div>
      </motion.aside>
    );
  }

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onToggleCollapse}
        className="fixed inset-0 z-20 bg-black/25 backdrop-blur-[2px] sm:hidden"
      />
      <motion.aside
        initial="hidden"
        animate="visible"
        variants={drawerVariants}
        className="sidebar fixed inset-y-0 left-0 z-30 w-[268px] select-none sm:static"
      >
        {/* Brand */}
        <div className="flex items-center gap-2.5 px-3 pb-3 pt-4">
          <NofiraMark size={34} animated />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold tracking-[-0.01em] text-[var(--ink)]">
              {ENV.appName}
            </p>
            <p className="truncate text-[11px] text-[var(--ink-2)]">
              {session.mode === "guest" ? "Personal workspace" : session.email}
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Collapse sidebar"
            className="icon-btn"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>

        {/* Search */}
        <div className="px-3 pb-3">
          <label className="field">
            <Search className="h-3.5 w-3.5 shrink-0 text-[var(--ink-3)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search tasks…"
            />
          </label>
        </div>

        {/* Layout switcher — the toolbar one is hidden on small screens */}
        <div className="px-2 pb-3 sm:hidden">
          <p className="sidebar-label pb-1">Layout</p>
          <div className="segmented flex w-full">
            {VIEW_MODES.map((mode) => {
              const Icon = mode.icon;
              const active = viewMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => onChangeViewMode(mode.id)}
                  data-active={active}
                  className="segmented-item flex-1 justify-center"
                >
                  {active ? (
                    <motion.span
                      layoutId="view-mode-pill-drawer"
                      className="segmented-pill"
                      transition={{ type: "spring", stiffness: 520, damping: 38 }}
                    />
                  ) : null}
                  <span className="relative z-10 flex items-center gap-1.5">
                    <Icon className="h-3.5 w-3.5" />
                    {mode.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable navigation: Views + Projects */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">

        {/* Views */}
        <div className="px-2 pb-1">
          <p className="sidebar-label pb-1">Views</p>
          <div className="space-y-0.5">
            {FILTERS.map((filter) => {
              const Icon = filter.icon;
              const active = scope === "smart" && smartFilter === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => onSelectSmartFilter(filter.id)}
                  title={filter.label}
                  data-active={active}
                  className="nav-item"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        active
                          ? "text-[var(--accent)]"
                          : "text-[var(--ink-3)]"
                      }`}
                    />
                    <span className="truncate">{filter.label}</span>
                  </span>
                  <span className="text-[11px] tabular-nums text-[var(--ink-3)]">
                    {countFor(filter.id)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Pages */}
        <div className="mt-3 flex flex-col px-2">
          <div className="flex items-center justify-between pb-1 pl-2 pr-1">
            <p className="sidebar-label !p-0">Projects</p>
            <button
              type="button"
              onClick={onCreateWorkspace}
              title="New project"
              className="icon-btn !h-6 !w-6"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="space-y-0.5 pb-2">
            {workspaces.map((ws) => {
              const active = scope === "workspace" && ws.id === activeWorkspaceId;
              const renaming = renameWsId === ws.id;
              return (
                <div
                  key={ws.id}
                  className="group flex min-w-0 items-center gap-2.5"
                >
                  {renaming ? (
                    <>
                      <input
                        autoFocus
                        value={renameDraft}
                        onChange={(e) => onRenameChange(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            onSaveRename(ws.id);
                          } else if (e.key === "Escape") {
                            onCancelRename();
                          }
                        }}
                        className="flex-1 min-w-0 bg-transparent border-0 outline-none text-sm text-[var(--ink)] placeholder-[var(--ink-3)] px-2 py-1.5 rounded-sm"
                        placeholder={ws.name}
                      />
                      <button
                        type="button"
                        onClick={() => onSaveRename(ws.id)}
                        className="rounded p-1 text-[var(--accent)] transition-colors hover:bg-[var(--hover)]"
                        title="Save"
                      >
                        <Save className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={onCancelRename}
                        className="rounded p-1 text-[var(--ink-3)] transition-colors hover:bg-[var(--hover)] hover:text-[var(--ink)]"
                        title="Cancel"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onSelectWorkspace(ws.id)}
                        data-active={active}
                        className="nav-item"
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] text-[12px] ${
                              active
                                ? "bg-[var(--field)]"
                                : "bg-[var(--field)] opacity-80"
                            }`}
                          >
                            {ws.icon}
                          </span>
                          <span className="truncate">{ws.name}</span>
                        </span>
                        {ws.sharedCount ? (
                          <span className="rounded-full bg-[var(--field)] px-1.5 text-[10px] font-medium tabular-nums text-[var(--ink-2)]">
                            {ws.sharedCount}
                          </span>
                        ) : null}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onStartRename(ws);
                        }}
                        title="Rename project"
                        className="rounded p-1 text-[var(--ink-3)] transition-colors hover:bg-[var(--hover)] hover:text-[var(--ink)] sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
                      >
                        <Edit className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        </div>

        {/* Footer */}
        <div className="border-t border-[var(--hairline)] p-2.5">
          <button
            type="button"
            onClick={onOpenAuthModal}
            className="nav-item"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--field)] text-[10px] font-semibold text-[var(--ink-2)]">
                {initials(session.displayName) || "N"}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[12px] font-medium text-[var(--ink)]">
                  {session.displayName}
                </span>
                <span className="block truncate text-[10.5px] text-[var(--ink-3)]">
                  {session.mode === "guest" ? "Local profile" : "Signed in"}
                </span>
              </span>
            </span>
            {session.mode === "authenticated" ? (
              <UserCheck className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
            ) : (
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
            )}
          </button>
        </div>
      </motion.aside>
    </>
  );
}
