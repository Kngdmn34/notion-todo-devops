"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Calendar, Plus } from "lucide-react";
import type { TaskItem, TaskPriority, TaskStatus } from "@/types/todo";

interface TaskBoardViewProps {
  tasks: TaskItem[];
  onAddTask: (title: string) => void;
  onUpdateTask: (id: string, patch: Partial<TaskItem>) => void;
}

const COLUMNS: { status: TaskStatus; title: string }[] = [
  { status: "todo", title: "To Do" },
  { status: "in_progress", title: "In Progress" },
  { status: "done", title: "Done" },
];

const PRIORITY_CLASS: Record<TaskPriority, string> = {
  urgent: "chip--urgent",
  high: "chip--high",
  medium: "chip--medium",
  low: "chip--low",
};

const itemVariants = {
  hidden: { opacity: 0, y: 6 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 400, damping: 28 },
  },
  exit: { opacity: 0, y: -6, transition: { duration: 0.18 } },
} as const;

export function TaskBoardView({
  tasks,
  onAddTask,
  onUpdateTask,
}: TaskBoardViewProps) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [quickTitle, setQuickTitle] = useState("");
  const [addingInBoard, setAddingInBoard] = useState(false);

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed) return;
    onAddTask(trimmed);
    setQuickTitle("");
    setAddingInBoard(false);
  };

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
      {COLUMNS.map((col) => {
        const columnTasks = tasks.filter((t) => t.status === col.status);
        return (
          <motion.div
            key={col.status}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (draggedId) {
                onUpdateTask(draggedId, { status: col.status });
                setDraggedId(null);
              }
            }}
            className="board-col"
          >
            <div className="mb-2.5 flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <span className="status-dot" data-status={col.status} />
                <h3 className="text-[12px] font-semibold text-[var(--ink)]">
                  {col.title}
                </h3>
                <span className="rounded-full bg-[var(--field)] px-1.5 text-[10px] font-medium tabular-nums text-[var(--ink-3)]">
                  {columnTasks.length}
                </span>
              </div>
              {col.status === "todo" ? (
                <button
                  type="button"
                  onClick={() => setAddingInBoard((v) => !v)}
                  className="icon-btn !h-7 !w-7"
                  title="New card"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>

            {col.status === "todo" && addingInBoard ? (
              <motion.form
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                onSubmit={handleQuickAdd}
                className="mb-2 space-y-2 rounded-[11px] border border-[var(--hairline)] bg-[var(--card)] p-2 shadow-[var(--card-shadow)]"
              >
                <input
                  autoFocus
                  type="text"
                  value={quickTitle}
                  onChange={(e) => setQuickTitle(e.target.value)}
                  placeholder="Card title…"
                  className="w-full bg-transparent px-1 py-0.5 text-[12.5px] text-[var(--ink)] outline-none placeholder:text-[var(--ink-3)]"
                />
                <div className="flex justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => setAddingInBoard(false)}
                    className="btn btn-ghost !h-7 !px-2 !text-[11px]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary !h-7 !px-2.5 !text-[11px]"
                  >
                    Add
                  </button>
                </div>
              </motion.form>
            ) : null}

            <div className="flex-1 space-y-2">
              {columnTasks.length === 0 ? (
                <p className="px-1 py-6 text-center text-[11.5px] text-[var(--ink-3)]">
                  No tasks
                </p>
              ) : null}

              {columnTasks.map((task) => (
                <motion.div
                  key={task.id}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  variants={itemVariants}
                  draggable
                  onDragStart={() => setDraggedId(task.id)}
                  className="board-card cursor-grab p-2.5 active:cursor-grabbing"
                >
                  <p
                    className={`text-[12.5px] font-medium leading-snug ${
                      task.status === "done"
                        ? "text-[var(--ink-3)] line-through"
                        : "text-[var(--ink)]"
                    }`}
                  >
                    {task.title}
                  </p>
                  {task.notes ? (
                    <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[var(--ink-3)]">
                      {task.notes}
                    </p>
                  ) : null}
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span
                      className={`chip ${PRIORITY_CLASS[task.priority]}`}
                    >
                      {task.priority}
                    </span>
                    {task.dueDate ? (
                      <span className="inline-flex items-center gap-1 text-[10.5px] text-[var(--ink-3)]">
                        <Calendar className="h-3 w-3" />
                        {new Date(task.dueDate).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    ) : null}
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
