"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  BookOpen,
  Gauge,
  Kanban,
  ListTodo,
  Menu,
  Monitor,
  Moon,
  RefreshCw,
  Settings,
  Sun,
  Table2,
  UserPlus,
  Users,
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
  themeMode: "system" | "light" | "dark";
  onSetTheme: (mode: "system" | "light" | "dark") => void;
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
  themeMode,
  onSetTheme,
  syncStatus,
}: TopBarProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const syncState =
    syncStatus.pending > 0
      ? "pending"
      : health.reachable
      ? "on"
      : "off";

  
  const isDarkMode = useMemo(() => {
    if (themeMode === "light") return false;
    if (themeMode === "dark") return true;
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  }, [themeMode]);


  useEffect(() => {
    if (!settingsOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        setSettingsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSettingsOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [settingsOpen]);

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

      <div className="relative flex items-center gap-1.5" ref={menuRef}>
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

       

       

       

        <div>
          <button
            type="button"
            onClick={() => setSettingsOpen((open) => !open)}
            title="Settings"
            aria-label="Settings"
            aria-haspopup="dialog"
            aria-expanded={settingsOpen}
            className={`icon-btn ${
              settingsOpen ? "bg-[var(--hover)] text-[var(--ink)]" : ""
            }`}
          >
            <Settings className="h-4 w-4" />
          </button>

          {settingsOpen ? (
            <div
              role="dialog"
              aria-label="Settings"
              className="absolute right-0 top-[38px] z-40 w-[248px] max-w-[calc(100vw-16px)] rounded-xl border border-[var(--hairline-strong)] bg-[var(--panel-solid)] p-3 shadow-[0_18px_38px_-16px_rgba(0,0,0,0.45)]"
            >
              <div className="space-y-3">
                {/* Appearance */}
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-[var(--ink-3)]">
                    Appearance
                  </p>
                  <div className="segmented mt-1.5 w-full">
                    <button
                      type="button"
                      onClick={() => {
                        onSetTheme("light");
                      }}
                      aria-pressed={!isDarkMode && themeMode !== "system"}
                      aria-label="Switch to light mode"
                      data-active={!isDarkMode && themeMode !== "system"}
                      className="segmented-item relative flex-1 justify-center"
                    >
                      {!isDarkMode && themeMode !== "system" ? (
                        <span className="segmented-pill" aria-hidden="true" />
                      ) : null}
                      <span className="relative z-10 flex items-center gap-1.5">
                        <Sun className="h-3.5 w-3.5" />
                        Light
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSetTheme("dark");
                      }}
                      aria-pressed={isDarkMode && themeMode !== "system"}
                      aria-label="Switch to dark mode"
                      data-active={isDarkMode && themeMode !== "system"}
                      className="segmented-item relative flex-1 justify-center"
                    >
                      {isDarkMode && themeMode !== "system" ? (
                        <span className="segmented-pill" aria-hidden="true" />
                      ) : null}
                      <span className="relative z-10 flex items-center gap-1.5">
                        <Moon className="h-3.5 w-3.5" />
                        Dark
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSetTheme("system");
                      }}
                      aria-pressed={themeMode === "system"}
                      aria-label="Follow system theme"
                      data-active={themeMode === "system"}
                      className="segmented-item relative flex-1 justify-center"
                    >
                      {themeMode === "system" ? (
                        <span className="segmented-pill" aria-hidden="true" />
                      ) : null}
                      <span className="relative z-10 flex items-center gap-1.5">
                        <Monitor className="h-3.5 w-3.5" />
                        System
                      </span>
                    </button>
                  </div>
                </div>

                {/* Sync & API status */}
                <div className="overflow-hidden rounded-lg border border-[var(--hairline)]">
                  <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                    <span className="flex items-center gap-2 text-[11.5px] text-[var(--ink-2)]">
                      <span className="live-dot" data-state={syncState} />
                      Sync
                    </span>
                    <span className="text-[11px] font-medium text-[var(--ink)]">
                      {syncStatus.pending > 0
                        ? `${syncStatus.pending} pending`
                        : "Synced"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-[var(--hairline)] px-2.5 py-1.5">
                    <span className="flex min-w-0 items-center gap-2 text-[11.5px] text-[var(--ink-2)]">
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
                      API
                    </span>
                    <span className="flex min-w-0 items-center gap-1">
                      <span className="truncate text-[11px] font-medium text-[var(--ink)]">
                        {health.statusText}
                      </span>
                      <button
                        type="button"
                        onClick={onRefreshHealth}
                        title="Re-check backend API health"
                        aria-label="Re-check backend API health"
                        className="icon-btn !h-6 !w-6"
                      >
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
                    </span>
                  </div>
                </div>

                {/* Account / Sign in */}
                <button
                  type="button"
                  onClick={onOpenAuthModal}
                  className="flex w-full items-center gap-2 rounded-lg border border-[var(--hairline)] bg-[var(--field)] px-2.5 py-2 text-[11.5px] font-medium text-[var(--ink)] hover:bg-[var(--hover)] transition-colors"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  {session.mode === "guest" ? "Sign in" : "Account"}
                </button>
              </div>
            </div>
          ) : null}
        </div>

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
        
      </div>
    </header>
  );
}
