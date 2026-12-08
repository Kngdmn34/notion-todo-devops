"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Keyboard, ArrowLeft, ArrowRight } from "lucide-react";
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

const KEY_LABELS: Record<string, React.ReactNode> = {
  ArrowLeft: <ArrowLeft className="h-3 w-3" />,
  ArrowRight: <ArrowRight className="h-3 w-3" />,
  "/": <span>/</span>,
  k: <span className="capitalize">k</span>,
};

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
  const [helpOpen, setHelpOpen] = useState(false);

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

      if (ctrlOrCmd && key === "k") {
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

  const toggleHelp = () => {
    setHelpOpen((prev) => !prev);
  };

  return (
    <>
      <motion.button
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.9 }}
        type="button"
        onClick={toggleHelp}
        title="Keyboard shortcuts (?)"
        className="fixed bottom-4 right-4 z-40 rounded-md border border-[#e9e9e7] bg-white px-3 py-2 text-xs text-[#787774] shadow-sm hover:bg-[#efefed] hover:text-[#37352f] transition-colors flex items-center gap-2"
        aria-label="Keyboard shortcuts"
      >
        <Keyboard className="h-3.5 w-3.5" />
        <span>Shortcuts</span>
      </motion.button>

      {helpOpen && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          onClick={(e) => e.stopPropagation()}
          className="fixed inset-0 z-50 flex items-center justify-center"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={toggleHelp}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="relative w-full max-w-2xl rounded-lg border border-[#e9e9e7] bg-white shadow-xl p-6"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-[#37352f]">
                Keyboard shortcuts
              </h2>
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={toggleHelp}
                className="rounded p-1 text-[#787774] hover:bg-[#efefed] transition-colors"
                title="Close"
              >
                <span className="text-[11px] font-medium">✕</span>
              </motion.button>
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
          </motion.div>
        </motion.div>
      )}
    </>
  );
}

interface ShortcutRowProps {
  keys: string[];
  label: string;
}

function ShortcutRow({ keys, label }: ShortcutRowProps) {
  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <div className="flex gap-1">
        {keys.map((k) => (
          <span
            key={k}
            className="inline-flex items-center justify-center min-w-5 h-5 rounded border border-[#e9e9e7] bg-[#fbfbfa] px-1 text-[11px] text-[#5f5e5b] font-mono shadow-xs"
          >
            {KEY_LABELS[k] ?? k}
          </span>
        ))}
      </div>
      <span className="text-[#5f5e5b]">{label}</span>
    </div>
  );
}