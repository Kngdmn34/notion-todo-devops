"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Folder, Search, X } from "lucide-react";
import type { TaskItem, ViewMode, WorkspacePage } from "@/types/todo";

interface CommandPaletteProps {
  tasks: TaskItem[];
  workspaces: WorkspacePage[];
  onOpenTask: (id: string) => void;
  onOpenWorkspace: (id: string) => void;
  onChangeViewMode: (mode: ViewMode) => void;
  onClose: () => void;
}

const COMMANDS: { id: string; label: string; hint: string; mode: ViewMode }[] = [
  {
    id: "view-list",
    label: "List view",
    hint: "Show all tasks as a list",
    mode: "list",
  },
  {
    id: "view-board",
    label: "Board view",
    hint: "Kanban board by status",
    mode: "board",
  },
  {
    id: "view-table",
    label: "Table view",
    hint: "Spreadsheet-style table",
    mode: "table",
  },
];

const paletteVariants = {
  hidden: { opacity: 0, scale: 0.97, y: 12 },
  visible: { opacity: 1, scale: 1, y: 0 },
  exit: { opacity: 0, scale: 0.97, y: 12 },
};

export function CommandPalette({
  tasks,
  workspaces,
  onOpenTask,
  onOpenWorkspace,
  onChangeViewMode,
  onClose,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const items = useMemo(() => {
    const taskItems = tasks.map((t) => ({
      id: `task_${t.id}`,
      type: "task" as const,
      title: t.title,
      subtitle: t.notes ? t.notes.slice(0, 60) : "",
      data: t,
    }));
    const workspaceItems = workspaces.map((w) => ({
      id: `ws_${w.id}`,
      type: "workspace" as const,
      title: w.name,
      subtitle: "Project",
      data: w,
    }));
    const commandItems = COMMANDS.map((c) => ({
      id: c.id,
      type: "command" as const,
      title: c.label,
      subtitle: c.hint,
      data: c,
    }));
    return [...taskItems, ...workspaceItems, ...commandItems];
  }, [tasks, workspaces]);

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return items.slice(0, 12);
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q)
    );
  }, [query, items]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    setSelectedIndex((i) => Math.min(i, Math.max(0, filtered.length - 1)));
  }, [filtered.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((i) =>
          Math.min(i + 1, Math.max(0, filtered.length - 1))
        );
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((i) => Math.max(0, i - 1));
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        const item = filtered[selectedIndex];
        if (!item) return;
        if (item.type === "task") {
          onClose();
          onOpenTask(item.data.id);
        } else if (item.type === "workspace") {
          onClose();
          onOpenWorkspace(item.data.id);
        } else if (item.type === "command") {
          onClose();
          onChangeViewMode(item.data.mode);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    filtered,
    selectedIndex,
    onClose,
    onOpenTask,
    onOpenWorkspace,
    onChangeViewMode,
  ]);

  const choose = (item: (typeof filtered)[number]) => {
    if (item.type === "task") {
      onClose();
      onOpenTask(item.data.id);
    } else if (item.type === "workspace") {
      onClose();
      onOpenWorkspace(item.data.id);
    } else {
      onClose();
      onChangeViewMode(item.data.mode);
    }
  };

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial="hidden"
        animate="visible"
        exit="exit"
        variants={paletteVariants}
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="sheet !p-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-[var(--hairline)] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[var(--ink-3)]" />
          <input
            ref={inputRef}
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a task or project…"
            className="min-w-0 flex-1 bg-transparent text-[13.5px] text-[var(--ink)] outline-none placeholder:text-[var(--ink-3)]"
          />
          <button
            type="button"
            onClick={onClose}
            className="icon-btn !h-7 !w-7"
            aria-label="Close"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="max-h-[320px] overflow-y-auto p-1.5">
          {filtered.length === 0 ? (
            <p className="px-3 py-6 text-center text-[12px] text-[var(--ink-3)]">
              No matches
            </p>
          ) : (
            filtered.map((item, i) => {
              const active = i === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(i)}
                  onClick={() => choose(item)}
                  data-active={active}
                  className="flex w-full items-center gap-2.5 rounded-[9px] px-2.5 py-2 text-left text-[12.5px] transition-colors data-[active=true]:bg-[var(--field-strong)] hover:bg-[var(--hover)]"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[7px] bg-[var(--field)] text-[var(--ink-3)]">
                    {item.type === "task" ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : item.type === "workspace" ? (
                      <Folder className="h-3.5 w-3.5" />
                    ) : (
                      <span className="text-[10px] font-semibold">⌘</span>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[var(--ink)]">
                      {item.title}
                    </span>
                    {item.subtitle ? (
                      <span className="block truncate text-[10.5px] text-[var(--ink-3)]">
                        {item.subtitle}
                      </span>
                    ) : null}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="border-t border-[var(--hairline)] px-4 py-2.5 text-[10px] text-[var(--ink-3)]">
          ↑ ↓ navigate · Enter open · Esc close
        </div>
      </motion.div>
    </div>
  );
}
