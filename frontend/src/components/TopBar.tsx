"use client";

import { motion } from "framer-motion";
import {
  Kanban,
  ListTodo,
  Menu,
  RefreshCw,
  Table2,
  UserPlus,
} from "lucide-react";
import type {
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
}

const buttonVariants = {
  hover: { scale: 1.05 },
  tap: { scale: 0.95 },
};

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
}: TopBarProps) {
  const views: { id: ViewMode; label: string; icon: React.ReactNode }[] = [
    { id: "list", label: "List", icon: <ListTodo className="h-3.5 w-3.5" /> },
    { id: "board", label: "Board", icon: <Kanban className="h-3.5 w-3.5" /> },
    { id: "table", label: "Table", icon: <Table2 className="h-3.5 w-3.5" /> },
  ];

  return (
    <header className="glass-bar glass-edge flex h-12 shrink-0 items-center justify-between border-b border-[#e9e9e7] px-3 sm:px-4">
      <div className="flex min-w-0 items-center gap-2">
        <motion.button
          type="button"
          whileHover={buttonVariants.hover}
          whileTap={buttonVariants.tap}
          onClick={onExpandSidebar}
          title="Toggle sidebar"
          className={`rounded p-1 text-[#787774] hover:bg-[#efefed] hover:text-[#37352f] transition-colors ${
            sidebarCollapsed ? "inline-flex" : "hidden sm:inline-flex"
          }`}
        >
          <Menu className="h-4 w-4" />
        </motion.button>

        <div className="flex min-w-0 items-center gap-1.5 text-sm">
          <span className="text-base leading-none">{workspace.icon}</span>
          <span className="truncate font-semibold text-[#37352f]">
            {workspace.name}
          </span>
          <span className="rounded bg-[#efefed] px-1.5 py-0.5 text-[11px] text-[#787774]">
            {workspace.accessRole}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="hidden sm:flex items-center rounded-md border border-[#e9e9e7] bg-[#fbfbfa] p-0.5">
          {views.map((v) => {
            const active = viewMode === v.id;
            return (
              <motion.button
                key={v.id}
                whileHover={buttonVariants.hover}
                whileTap={buttonVariants.tap}
                type="button"
                onClick={() => onChangeViewMode(v.id)}
                className={`flex items-center gap-1.5 rounded px-2 py-1 text-xs transition-colors ${
                  active
                    ? "bg-white font-medium text-[#37352f] shadow-xs"
                    : "text-[#787774] hover:text-[#37352f]"
                }`}
              >
                {v.icon}
                <span>{v.label}</span>
              </motion.button>
            );
          })}
        </div>

        <motion.button
          type="button"
          whileHover={buttonVariants.hover}
          whileTap={buttonVariants.tap}
          onClick={onRefreshHealth}
          title="Re-check backend API health at 127.0.0.1:4000/health"
          className="flex items-center gap-1.5 rounded-md border border-[#e9e9e7] px-2 py-1 text-xs text-[#5f5e5b] hover:bg-[#fbfbfa] transition-colors"
        >
          <span
            className={`h-2 w-2 rounded-full ${
              health.reachable ? "bg-[#0f7b6c]" : "bg-[#d9730d]"
            }`}
          />
          <span className="hidden md:inline">{health.statusText}</span>
          <motion.div
            animate={{ rotate: health.reachable ? 0 : 360 }}
            transition={{ duration: 0.5, repeat: health.reachable ? 0 : Infinity, ease: "linear" }}
            className="h-3 w-3 text-[#9b9a97]"
          >
            <RefreshCw />
          </motion.div>
        </motion.button>

        <motion.button
          type="button"
          whileHover={buttonVariants.hover}
          whileTap={buttonVariants.tap}
          onClick={onOpenAuthModal}
          className="flex items-center gap-1.5 rounded-md bg-[#37352f] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#2f2d28] transition-colors"
        >
          <UserPlus className="h-3.5 w-3.5" />
          <span>{session.mode === "guest" ? "Sign in" : "Account"}</span>
        </motion.button>
      </div>
    </header>
  );
}