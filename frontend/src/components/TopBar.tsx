"use client";

import { motion } from "framer-motion";
import {
  BookOpen,
  Kanban,
  ListTodo,
  Menu,
  Moon,
  RefreshCw,
  Sun,
  Table2,
  UserPlus,
  Users,
  Gauge,
} from "lucide-react";
import type {
  AccessRole,
  BackendHealth,
  SessionState,
  ViewMode,
  WorkspacePage,
} from "@/types/todo";

interface TopBarProps {
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  workspace: WorkspacePage;
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  health: BackendHealth;
  onRefreshHealth: () => void;
  session: SessionState;
  onOpenAuthModal: () => void;
  onOpenPeople: () => void;
  onOpenCapacity: () => void;
  onOpenNotes: () => void;
  isDarkMode: boolean;
  toggleTheme: () => void;
  syncStatus: { pending: number; synced: boolean };
}

/** Only non-owner roles are labelled; "owner" is the unremarkable default. */
const ACCESS_LABEL: Partial<Record<AccessRole, string>> = {
  admin: "Admin",
  edit: "Can edit",
  comment: "Read + comment",
  view: "Read only",
};

const views: { id: ViewMode; label: string; icon: React.ReactNode }[] = [
  { id: "list", label: "List", icon: <ListTodo className="h-3.5 w-3.5" /> },
  { id: "board", label: "Board", icon: <Kanban className="h-3.5 w-3.5" /> },
  { id: "table", label: "Table", icon: <Table2 className="h-3.5 w-3.5" /> },
];

export function TopBar({
  sidebarCollapsed,
  onExpandSidebar,
  workspace,
  viewMode,
  onChangeViewMode,
  health,
  onRefreshHealth,
  session,
  onOpenAuthModal,
  onOpenPeople,
  onOpenCapacity,
  onOpenNotes,
  isDarkMode,
  toggleTheme,
  syncStatus,
}: TopBarProps) {
  const syncState =
    syncStatus.pending > 0
      ? "pending"
      : health.reachable
      ? "on"
      : "off";

  return (
    <header className="toolbar" data-access-role={workspace.accessRole}>
      <div className="flex min-w-0 items-center gap-2">
        {sidebarCollapsed ? (
          <button
            type="button"
            onClick={onExpandSidebar}
            title="Show sidebar"
            className="icon-btn sm:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>
        ) : null}

        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--field)] text-sm shadow-[inset_0_0_0_1px_var(--hairline)]">
          <span className="leading-none">{workspace.icon}</span>
        </div>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold leading-tight tracking-[-0.01em] text-[var(--ink)]">
            {workspace.name}
          </p>
          <p className="truncate text-[10.5px] leading-tight text-[var(--ink-3)]">
            Nofira
            {workspace.accessRole === "guest"
              ? " · Guest access"
              : ACCESS_LABEL[workspace.accessRole]
                ? ` · ${ACCESS_LABEL[workspace.accessRole]}`
                : ""}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <div
          className="segmented hidden sm:inline-flex"
          role="tablist"
          aria-label="View mode"
        >
          {views.map((v) => {
            const active = viewMode === v.id;
            return (
              <button
                key={v.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeViewMode(v.id)}
                data-active={active}
                className="segmented-item"
                title={v.label}
              >
                {active ? (
                  <motion.span
                    layoutId="view-mode-pill"
                    className="segmented-pill"
                    transition={{
                      type: "spring",
                      stiffness: 520,
                      damping: 38,
                    }}
                  />
                ) : null}
                <span className="relative z-10 flex items-center gap-1.5">
                  {v.icon}
                  <span className="hidden lg:inline">{v.label}</span>
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          title={
            syncStatus.pending > 0
              ? `${syncStatus.pending} change${
                  syncStatus.pending === 1 ? "" : "s"
                } pending sync`
              : "All changes synced"
          }
          className="tool-btn !px-2.5"
        >
          <span className="live-dot" data-state={syncState} />
          <span className="hidden text-[11px] text-[var(--ink-2)] lg:inline">
            {syncStatus.pending > 0 ? "Syncing" : "Synced"}
          </span>
        </button>

        <button
          type="button"
          onClick={onRefreshHealth}
          title="Re-check backend API health"
          className="tool-btn hidden !px-2.5 sm:inline-flex"
        >
          <span
            className="h-[7px] w-[7px] shrink-0 rounded-full"
            style={{
              background: health.reachable
                ? "var(--accent)"
                : "var(--warning)",
              boxShadow: health.reachable
                ? "0 0 0 2px var(--accent-glow)"
                : "0 0 0 2px rgba(255, 159, 10, 0.16)",
            }}
          />
          <span className="hidden text-[11px] text-[var(--ink-2)] md:inline">
            {health.statusText}
          </span>
          <motion.span
            animate={{ rotate: health.reachable ? 0 : 360 }}
            transition={{
              duration: 0.6,
              repeat: health.reachable ? 0 : Infinity,
              ease: "linear",
            }}
            className="flex text-[var(--ink-3)]"
          >
            <RefreshCw className="h-3 w-3" />
          </motion.span>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          title={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
          className="icon-btn"
        >
          {isDarkMode ? (
            <Sun className="h-4 w-4 text-[#f5b73c]" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenNotes}
          title="Notes"
          className="icon-btn ml-0.5"
          aria-label="Notes"
        >
          <BookOpen className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onOpenCapacity}
          title="Weekly capacity"
          className="icon-btn ml-0.5"
          aria-label="Capacity"
        >
          <Gauge className="h-4 w-4" />
        </button>
        {/* Team surface only exists for signed-in users. */}
        {session.mode === "authenticated" ? (
          <button
            type="button"
            onClick={onOpenPeople}
            title="Manage teams and access"
            className="icon-btn ml-0.5"
            aria-label="People"
          >
            <Users className="h-4 w-4" />
          </button>
        ) : null}
        <button
          type="button"
          onClick={onOpenAuthModal}
          className="btn btn-dark !h-[30px] !px-2.5 ml-0.5"
        >
          <UserPlus className="h-3.5 w-3.5" />
          <span className="hidden md:inline">
            {session.mode === "guest" ? "Sign in" : "Account"}
          </span>
        </button>
      </div>
    </header>
  );
}
