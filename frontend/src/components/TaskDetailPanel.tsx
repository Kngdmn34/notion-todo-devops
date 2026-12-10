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

const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "To Do",
  in_progress: "In Progress",
  done: "Done",
};

const SYNC_BADGE: Record<string, string> = {
  synced: "sync-badge--synced",
  pending: "sync-badge--pending",
  local: "sync-badge--local",
};

function formatDate(iso: string | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function TaskDetailPanel({
  task,
  onClose,
  onUpdateTask,
}: TaskDetailPanelProps) {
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
      initial={{ x: 24, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 24, opacity: 0 }}
      transition={{ type: "spring", stiffness: 420, damping: 36 }}
      className="detail-panel fixed inset-x-0 bottom-0 z-40 max-h-[82dvh] rounded-t-[18px] md:static md:inset-auto md:z-auto md:max-h-none md:rounded-none"
      aria-label="Task details"
    >
      <div className="flex items-center justify-between px-4 pb-1 pt-4">
        <span className="flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-3)]">
          <span className="status-dot" data-status={task.status} />
          Task details
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close task details"
          className="icon-btn"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-4 px-4 pb-5 pt-2">
        <input
          type="text"
          value={task.title}
          onChange={(e) => onUpdateTask(task.id, { title: e.target.value })}
          className="w-full rounded-[8px] bg-transparent px-1 py-1 text-[17px] font-semibold leading-snug tracking-[-0.02em] text-[var(--ink)] outline-none transition-colors hover:bg-[var(--field)] focus:bg-[var(--field-strong)] focus:ring-1 focus:ring-[var(--accent)]"
        />

        <div className="space-y-2.5 rounded-[12px] border border-[var(--hairline)] bg-[var(--field)] p-3">
          <label className="flex items-center justify-between gap-3">
            <span className="text-[11.5px] text-[var(--ink-2)]">Status</span>
            <select
              value={task.status}
              onChange={(e) =>
                onUpdateTask(task.id, {
                  status: e.target.value as TaskStatus,
                })
              }
              className="select !w-[142px] !py-1 !text-[11.5px]"
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center justify-between gap-3">
            <span className="text-[11.5px] text-[var(--ink-2)]">Priority</span>
            <select
              value={task.priority}
              onChange={(e) =>
                onUpdateTask(task.id, {
                  priority: e.target.value as TaskPriority,
                })
              }
              className="select !w-[142px] !py-1 !text-[11.5px] capitalize"
            >
              {PRIORITY_OPTIONS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center justify-between gap-3">
            <span className="text-[11.5px] text-[var(--ink-2)]">Someday</span>
            <input
              type="checkbox"
              checked={Boolean(task.isSomeday)}
              onChange={(e) =>
                onUpdateTask(task.id, {
                  isSomeday: e.target.checked || undefined,
                  dueDate: e.target.checked ? undefined : task.dueDate,
                })
              }
              className="h-4 w-4 accent-[var(--accent)]"
            />
          </label>
        </div>

        <div>
          <h3 className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-3)]">
            Notes
          </h3>
          <textarea
            value={notesDraft}
            onChange={(e) => setNotesDraft(e.target.value)}
            onBlur={() => {
              if ((task.notes ?? "") !== notesDraft) {
                onUpdateTask(task.id, { notes: notesDraft });
              }
            }}
            placeholder="Add notes…"
            rows={6}
            className="textarea !text-[12.5px]"
          />
        </div>

        <div>
          <h3 className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-3)]">
            Due date
          </h3>
          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={task.dueDate ? task.dueDate.slice(0, 10) : ""}
              onChange={(e) =>
                onUpdateTask(task.id, {
                  dueDate: e.target.value || undefined,
                })
              }
              className="input !text-[12.5px]"
            />
            {task.dueDate ? (
              <button
                type="button"
                onClick={() => onUpdateTask(task.id, { dueDate: undefined })}
                className="icon-btn"
                aria-label="Clear due date"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        </div>

        <div>
          <h3 className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-3)]">
            Estimate
          </h3>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={0}
              max={1440}
              step={15}
              inputMode="numeric"
              placeholder="45"
              aria-label="Estimated minutes"
              value={task.estMinutes ?? ""}
              onChange={(e) => {
                const raw = e.target.value;
                onUpdateTask(task.id, {
                  estMinutes: raw === "" ? undefined : Math.max(0, Number(raw)),
                });
              }}
              className="input w-20 !text-[12.5px] tabular-nums"
            />
            <span className="text-[11px] text-[var(--ink-3)]">
              min {task.estMinutes ? "" : "· defaults to 45"}
            </span>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-[var(--hairline)] pt-3 text-[10.5px] text-[var(--ink-3)]">
          <span>Updated {formatDate(task.updatedAt)}</span>
          {task.syncState ? (
            <span
              className={`sync-badge ${
                SYNC_BADGE[task.syncState] ?? "sync-badge--local"
              }`}
            >
              {task.syncState}
            </span>
          ) : null}
        </div>
      </div>
    </motion.aside>
  );
}
