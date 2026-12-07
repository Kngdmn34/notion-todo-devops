"use client";

import { motion } from "framer-motion";
import {
  Archive,
  CheckCircle2,
  ChevronLeft,
  ExternalLink,
  Flame,
  Inbox,
  Layers,
  Plus,
  Search,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { ENV } from "@/lib/env";
import type { SessionState, SmartFilter, WorkspacePage } from "@/types/todo";

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  workspaces: WorkspacePage[];
  activeWorkspaceId: string;
  onSelectWorkspace: (id: string) => void;
  onCreateWorkspace: () => void;
  smartFilter: SmartFilter;
  onSelectSmartFilter: (filter: SmartFilter) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  session: SessionState;
  onOpenAuthModal: () => void;
  counts: {
    all: number;
    active: number;
    urgent: number;
    completed: number;
    archived: number;
  };
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  workspaces,
  activeWorkspaceId,
  onSelectWorkspace,
  onCreateWorkspace,
  smartFilter,
  onSelectSmartFilter,
  searchQuery,
  onSearchChange,
  session,
  onOpenAuthModal,
  counts,
}: SidebarProps) {
  const drawerVariants = {
    hidden: { x: "-100%", transition: { duration: 0.25, ease: "easeOut" } },
    visible: { x: 0, transition: { type: "spring", stiffness: 400, damping: 26 } },
  } as const;

  const listItemVariants = {
    hidden: { opacity: 0, y: 8 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { type: "spring", stiffness: 400, damping: 24 },
    },
  } as const;

  if (collapsed) return null;

  const filterItems: {
    id: SmartFilter;
    label: string;
    count: number;
    icon: React.ReactNode;
  }[] = [
    {
      id: "all",
      label: "All Tasks",
      count: counts.all,
      icon: <Layers className="h-3.5 w-3.5 text-[#787774]" />,
    },
    {
      id: "active",
      label: "Active",
      count: counts.active,
      icon: <Inbox className="h-3.5 w-3.5 text-[#2383e2]" />,
    },
    {
      id: "urgent",
      label: "High & Urgent",
      count: counts.urgent,
      icon: <Flame className="h-3.5 w-3.5 text-[#d9730d]" />,
    },
    {
      id: "completed",
      label: "Completed",
      count: counts.completed,
      icon: <CheckCircle2 className="h-3.5 w-3.5 text-[#0f7b6c]" />,
    },
    {
      id: "archived",
      label: "Archived",
      count: counts.archived,
      icon: <Archive className="h-3.5 w-3.5 text-[#9b9a97]" />,
    },
  ];

  return (
    <motion.aside
      initial="hidden"
      animate="visible"
      variants={drawerVariants}
      className="glass glass-edge fixed inset-y-0 left-0 z-30 flex h-full w-64 shrink-0 flex-col border-r border-[#e9e9e7] select-none sm:static sm:z-auto"
    >
      <div className="flex items-center justify-between px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-[#37352f] text-xs font-semibold text-white">
            N
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-[#37352f]">
              {ENV.appName}
            </p>
            <p className="truncate text-[11px] text-[#9b9a97]">
              {session.mode === "guest" ? "Guest Workspace" : session.email}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleCollapse}
          title="Collapse sidebar"
          className="rounded p-1 text-[#787774] hover:bg-[#efefed] hover:text-[#37352f] transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      </div>

      <div className="px-2.5 pb-2">
        <label className="flex items-center gap-2 rounded-md border border-[#e9e9e7] bg-white px-2.5 py-1.5 text-xs text-[#787774] focus-within:border-[#2383e2]">
          <Search className="h-3.5 w-3.5 shrink-0 text-[#9b9a97]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Quick find tasks..."
            className="w-full bg-transparent text-xs text-[#37352f] placeholder:text-[#9b9a97] focus:outline-none"
          />
        </label>
      </div>

      <div className="px-2 py-1">
        <p className="px-2 pb-1 text-[11px] font-medium text-[#9b9a97]">
          Views
        </p>
        <div className="space-y-0.5">
          {filterItems.map((item) => {
            const active = smartFilter === item.id;
            return (
              <motion.button
                key={item.id}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                initial="hidden"
                animate="visible"
                variants={listItemVariants}
                type="button"
                onClick={() => onSelectSmartFilter(item.id)}
                className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-[13px] transition-colors ${
                  active
                    ? "bg-[#efefed] font-medium text-[#37352f]"
                    : "text-[#5f5e5b] hover:bg-[#efefed]/70"
                }`}
              >
                <span className="flex items-center gap-2">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                <span className="text-[11px] text-[#9b9a97]">{item.count}</span>
              </motion.button>
            );
          })}
        </div>
      </div>

      <div className="mt-2 flex-1 overflow-y-auto px-2 py-1">
        <div className="flex items-center justify-between px-2 pb-1">
          <p className="text-[11px] font-medium text-[#9b9a97]">
            Pages
          </p>
          <button
            type="button"
            onClick={onCreateWorkspace}
            title="New page"
            className="rounded p-0.5 text-[#9b9a97] hover:bg-[#efefed] hover:text-[#37352f] transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="space-y-0.5">
          {workspaces.map((ws) => {
            const active = ws.id === activeWorkspaceId;
            return (
              <motion.button
                key={ws.id}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                initial="hidden"
                animate="visible"
                variants={listItemVariants}
                type="button"
                onClick={() => onSelectWorkspace(ws.id)}
                className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-[13px] transition-colors ${
                  active
                    ? "bg-[#efefed] font-medium text-[#37352f]"
                    : "text-[#5f5e5b] hover:bg-[#efefed]/70"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="text-sm leading-none">{ws.icon}</span>
                  <span className="truncate">{ws.name}</span>
                </span>
                {ws.sharedCount ? (
                  <span className="rounded bg-[#e9e9e7]/80 px-1.5 py-0.5 text-[10px] text-[#787774]">
                    {ws.sharedCount}
                  </span>
                ) : null}
              </motion.button>
            );
          })}
        </div>
      </div>

      <div className="border-t border-[#e9e9e7] p-2.5 space-y-1.5">
        <button
          type="button"
          onClick={onOpenAuthModal}
          className="flex w-full items-center justify-between rounded-md border border-[#e9e9e7] bg-white px-2.5 py-1.5 text-left text-xs hover:bg-[#efefed]/60 transition-colors"
        >
          <span className="flex min-w-0 items-center gap-2">
            {session.mode === "authenticated" ? (
              <UserCheck className="h-3.5 w-3.5 shrink-0 text-[#0f7b6c]" />
            ) : (
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#2383e2]" />
            )}
            <span className="truncate font-medium text-[#37352f]">
              {session.displayName}
            </span>
          </span>
          <span className="shrink-0 rounded bg-[#efefed] px-1.5 py-0.5 text-[10px] font-medium text-[#787774]">
            {session.mode === "guest" ? "Guest" : "Member"}
          </span>
        </button>

        <a
          href={ENV.flociUiUrl}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-between rounded px-2 py-1 text-[11px] text-[#787774] hover:bg-[#efefed] hover:text-[#37352f] transition-colors"
        >
          <span>Floci AWS UI (127.0.0.1:4500)</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </motion.aside>
  );
}