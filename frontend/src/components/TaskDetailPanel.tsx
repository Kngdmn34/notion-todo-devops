"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { X } from "lucide-react";
import type { TaskItem, TaskPriority, TaskStatus } from "@/types/todo";

interface TaskDetailPanelProps {
  task: TaskItem | null;
  onClose: () => void;
  onUpdateTask: (id: string, patch: Partial<TaskItem>) => void;
}

const PRIORITY_OPTIONS: TaskPriority[] = ["low", "medium", "high", "urgent"];
const STATUS_OPTIONS: TaskStatus[] = ["todo", "in_progress", "done"];

function formatDate(iso: string | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function TaskDetailPanel({ task, onClose, onUpdateTask }: TaskDetailPanelProps) {
  const [notesDraft, setNotesDraft] = useState("");

  // Reset the notes editor when a different task is opened.
  useEffect(() => {
    setNotesDraft(task?.notes ?? "");
  }, [task?.id, task?.notes]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!task) return null;

  return (
    <motion.aside
      initial={{ x: 40, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 40, opacity: 0 }}
      transition={{ type: "tween", duration: 0.18 }}
      className="flex h-full w-[320px] shrink-0 flex-col overflow-y-auto border-l border-[#e9e9e7] bg-white"
      aria-label="Task details"
    >
      <div className="flex items-center justify-between px-4 pt-4">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-[#9b9a97]">
          Task details
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close task details"
          className="rounded p-1 text-[#9b9a97] hover:bg-[#efefed] hover:text-[#37352f]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-4 px-4 pb-6 pt-2">
        {/* Title */}
        <input
          type="text"
          value={task.title}
          onChange={(e) => onUpdateTask(task.id, { title: e.target.value })}
          className="w-full rounded bg-transparent px-1 py-0.5 text-[15px] font-semibold text-[#37352f] hover:bg-[#fbfbfa] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2383e2]"
        />

        {/* Status + priority selectors */}
        <div className="space-y-2">
          <label className="flex items-center justify-between text-sm text-[#787774]">
            Status
            <select
              value={task.status}
              onChange={(e) =>
                onUpdateTask(task.id, { status: e.target.value as TaskStatus })
              }
              className="rounded border border-[#e9e9e7] bg-white px-2 py-1 text-sm text-[#37352f] focus:outline-none focus:ring-1 focus:ring-[#2383e2]"
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s === "todo" ? "To Do" : s === "in_progress" ? "In Progress" : "Done"}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center justify-between text-sm text-[#787774]">
            Priority
            <select
              value={task.priority}
              onChange={(e) =>
                onUpdateTask(task.id, { priority: e.target.value as TaskPriority })
              }
              className="rounded border border-[#e9e9e7] bg-white px-2 py-1 text-sm text-[#37352f] focus:outline-none focus:ring-1 focus:ring-[#2383e2]"
            >
              {PRIORITY_OPTIONS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Notes */}
        <div>
          <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-[#9b9a97]">
            Notes
          </h3>
          <textarea
            value={task.notes ?? notesDraft}
            onChange={(e) => setNotesDraft(e.target.value)}
            onBlur={() => {
              if ((task.notes ?? "") !== notesDraft) {
                onUpdateTask(task.id, { notes: notesDraft });
              }
            }}
            placeholder="Add notes…"
            rows={6}
            className="w-full resize-y rounded border border-[#e9e9e7] bg-[#fbfbfa] px-2 py-1.5 text-sm text-[#37352f] placeholder:text-[#9b9a97] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2383e2]"
          />
        </div>

        {/* Due date */}
        <div>
          <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-[#9b9a97]">
            Due date
          </h3>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={task.dueDate ? task.dueDate.slice(0, 10) : ""}
              onChange={(e) =>
                onUpdateTask(task.id, { dueDate: e.target.value || undefined })
              }
              className="flex-1 rounded border border-[#e9e9e7] bg-white px-2 py-1 text-sm text-[#37352f] focus:outline-none focus:ring-1 focus:ring-[#2383e2]"
            />
            {task.dueDate && (
              <button
                type="button"
                onClick={() => onUpdateTask(task.id, { dueDate: undefined })}
                className="rounded p-1 text-[#9b9a97] hover:bg-[#efefed] hover:text-[#37352f]"
                aria-label="Clear due date"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Timestamps */}
        <div className="space-y-1 border-t border-[#e9e9e7] pt-3 text-xs text-[#9b9a97]">
          <p>Created {formatDate(task.createdAt)}</p>
          <p>Updated {formatDate(task.updatedAt)}</p>
        </div>
      </div>
    </motion.aside>
  );
}
