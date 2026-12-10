"use client";

import { useCallback, useEffect } from "react";
import { motion } from "framer-motion";
import { Keyboard } from "lucide-react";
import type { SessionState, TaskItem, ViewMode } from "@/types/todo";

interface KeyboardShortcutsProps {
  session: SessionState;
  onAddTask: () => void;
  onToggleSidebar: () => void;
  onToggleHelp: () => void;
  onChangeViewMode: (mode: ViewMode) => void;
  onOpenTask: (id: string) => void;
  onCloseTask: () => void;
  selectedTaskId: string | null;
  tasks: TaskItem[];
  onUpdateTask: (id: string, patch: Partial<TaskItem>) => void;
  onDeleteTask: (id: string) => void;
}

export function KeyboardShortcuts({
  session,
  onAddTask,
  onToggleSidebar,
  onToggleHelp,
  onChangeViewMode,
  onOpenTask,
  onCloseTask,
  selectedTaskId,
  tasks,
  onUpdateTask,
  onDeleteTask,
}: KeyboardShortcutsProps) {
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable;
      if (isInput) return;

      const key = e.key;
      const ctrlOrCmd = e.ctrlKey || e.metaKey;

      if (key === "?" && !ctrlOrCmd && !e.altKey && !e.shiftKey) {
        e.preventDefault();
        onToggleHelp();
        return;
      }

      if (ctrlOrCmd && key === "\\") {
        e.preventDefault();
        onToggleSidebar();
        return;
      }

      if (ctrlOrCmd && key === "n") {
        e.preventDefault();
        onAddTask();
        return;
      }

      if (selectedTaskId) {
        const currentIdx = tasks.findIndex((t) => t.id === selectedTaskId);
        if (key === "ArrowDown" && currentIdx !== -1) {
          e.preventDefault();
          const next = tasks[currentIdx + 1];
          if (next) onOpenTask(next.id);
          return;
        }
        if (key === "ArrowUp" && currentIdx !== -1) {
          e.preventDefault();
          const prev = tasks[currentIdx - 1];
          if (prev) onOpenTask(prev.id);
          return;
        }
        if (key === "Escape") {
          e.preventDefault();
          onCloseTask();
          return;
        }
        if (key === "Enter") {
          e.preventDefault();
          const task = tasks.find((t) => t.id === selectedTaskId);
          if (task) {
            onUpdateTask(selectedTaskId, {
              status: task.status === "done" ? "todo" : "done",
            });
          }
          return;
        }
        if (key === "Delete" || key === "Backspace") {
          e.preventDefault();
          onDeleteTask(selectedTaskId);
          onCloseTask();
          return;
        }
      }

      if (key === "1") {
        e.preventDefault();
        onChangeViewMode("list");
        return;
      }
      if (key === "2") {
        e.preventDefault();
        onChangeViewMode("board");
        return;
      }
      if (key === "3") {
        e.preventDefault();
        onChangeViewMode("table");
        return;
      }
    },
    [
      selectedTaskId,
      tasks,
      onAddTask,
      onToggleSidebar,
      onToggleHelp,
      onChangeViewMode,
      onOpenTask,
      onCloseTask,
      onUpdateTask,
      onDeleteTask,
    ]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  // The help sheet itself lives in NofiraWorkspace so both the "?" shortcut
  // and this button open the same UI.
  void session;

  return (
    <motion.button
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.97 }}
      type="button"
      onClick={onToggleHelp}
      title="Keyboard shortcuts (?)"
      aria-label="Keyboard shortcuts"
      className={`fixed bottom-5 right-5 z-40 items-center gap-2 rounded-full border border-[var(--hairline)] bg-[var(--card)] px-3 py-2 text-[11px] font-medium text-[var(--ink-2)] shadow-[var(--card-shadow)] backdrop-blur-xl transition-colors hover:bg-[var(--card-hover)] hover:text-[var(--ink)] ${
        selectedTaskId ? "hidden md:flex" : "hidden md:flex"
      }`}
    >
      <Keyboard className="h-3.5 w-3.5" />
      <span className="hidden sm:inline">Shortcuts</span>
      <kbd className="kbd hidden !h-[18px] !min-w-[18px] !text-[10px] sm:inline-flex">
        ?
      </kbd>
    </motion.button>
  );
}
