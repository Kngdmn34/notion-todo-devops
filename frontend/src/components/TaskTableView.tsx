"use client";

import { motion } from "framer-motion";
import { Archive, ArchiveRestore, Trash2 } from "lucide-react";
import type { TaskItem, TaskPriority, TaskStatus } from "@/types/todo";

interface TaskTableViewProps {
  tasks: TaskItem[];
  onUpdateTask: (id: string, patch: Partial<TaskItem>) => void;
  onDeleteTask: (id: string) => void;
}

const PRIORITY_CLASS: Record<TaskPriority, string> = {
  urgent: "chip--urgent",
  high: "chip--high",
  medium: "chip--medium",
  low: "chip--low",
};

const itemVariants = {
  hidden: { opacity: 0, y: 4 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 400, damping: 28 },
  },
  exit: { opacity: 0, transition: { duration: 0.15 } },
} as const;

export function TaskTableView({
  tasks,
  onUpdateTask,
  onDeleteTask,
}: TaskTableViewProps) {
  return (
    <div className="panel overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="bg-[var(--field)] text-[11px] font-medium text-[var(--ink-3)]">
              <th className="px-3.5 py-2.5 font-medium">Task</th>
              <th className="px-3.5 py-2.5 font-medium">Status</th>
              <th className="px-3.5 py-2.5 font-medium">Priority</th>
              <th className="px-3.5 py-2.5 font-medium">Tags</th>
              <th className="px-3.5 py-2.5 font-medium">Due</th>
              <th className="w-20 px-3.5 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {tasks.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center text-[12.5px] text-[var(--ink-3)]"
                >
                  No tasks here yet
                </td>
              </tr>
            ) : null}
            {tasks.map((task) => (
              <motion.tr
                key={task.id}
                initial="hidden"
                animate="visible"
                exit="exit"
                variants={itemVariants}
                className="border-t border-[var(--hairline)] transition-colors hover:bg-[var(--field)]"
              >
                <td className="max-w-[280px] px-3.5 py-2">
                  <span
                    className={`block truncate text-[12.5px] font-medium ${
                      task.status === "done"
                        ? "text-[var(--ink-3)] line-through"
                        : "text-[var(--ink)]"
                    }`}
                  >
                    {task.title}
                  </span>
                </td>
                <td className="px-3.5 py-2">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="status-dot" data-status={task.status} />
                    <select
                      value={task.status}
                      aria-label="Task status"
                      onChange={(e) =>
                        onUpdateTask(task.id, {
                          status: e.target.value as TaskStatus,
                        })
                      }
                      className="select-inline"
                    >
                      <option value="todo">To Do</option>
                      <option value="in_progress">In Progress</option>
                      <option value="done">Done</option>
                    </select>
                  </span>
                </td>
                <td className="px-3.5 py-2">
                  <select
                    value={task.priority}
                    aria-label="Task priority"
                    onChange={(e) =>
                      onUpdateTask(task.id, {
                        priority: e.target.value as TaskPriority,
                      })
                    }
                    className={`chip chip-select ${PRIORITY_CLASS[task.priority]}`}
                  >
                    <option value="low">low</option>
                    <option value="medium">medium</option>
                    <option value="high">high</option>
                    <option value="urgent">urgent</option>
                  </select>
                </td>
                <td className="px-3.5 py-2">
                  <span className="flex flex-wrap gap-1">
                    {task.tags.length > 0 ? (
                      task.tags.map((tag) => (
                        <span key={tag} className="tag">
                          #{tag}
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] text-[var(--ink-3)]">—</span>
                    )}
                  </span>
                </td>
                <td className="whitespace-nowrap px-3.5 py-2 text-[11px] text-[var(--ink-3)]">
                  {task.dueDate
                    ? new Date(task.dueDate).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                      })
                    : "—"}
                </td>
                <td className="px-3.5 py-2">
                  <div className="flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateTask(task.id, {
                          isArchived: !task.isArchived,
                        })
                      }
                      title={task.isArchived ? "Restore" : "Archive"}
                      className="icon-btn !h-7 !w-7"
                    >
                      {task.isArchived ? (
                        <ArchiveRestore className="h-3.5 w-3.5" />
                      ) : (
                        <Archive className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTask(task.id)}
                      className="icon-btn icon-btn--danger !h-7 !w-7"
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
