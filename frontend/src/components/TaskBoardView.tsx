"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Plus } from "lucide-react";
import type { TaskItem, TaskStatus } from "@/types/todo";

interface TaskBoardViewProps {
  tasks: TaskItem[];
  onAddTask: (title: string) => void;
  onUpdateTask: (id: string, patch: Partial<TaskItem>) => void;
}

const COLUMNS: { status: TaskStatus; title: string; dotColor: string }[] = [
  { status: "todo", title: "To Do", dotColor: "bg-[#9b9a97]" },
  { status: "in_progress", title: "In Progress", dotColor: "bg-[#2383e2]" },
  { status: "done", title: "Done", dotColor: "bg-[#0f7b6c]" },
];

const itemVariants = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 400, damping: 24 },
  },
  exit: { opacity: 0, y: -8, transition: { duration: 0.2 } },
} as const;

const buttonVariants = {
  hover: { scale: 1.05 },
  tap: { scale: 0.95 },
} as const;

const cardVariants = {
  hidden: { opacity: 0, scale: 0.95 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: { type: "spring", stiffness: 500, damping: 26 },
  },
  hover: { scale: 1.02 },
  tap: { scale: 0.98 },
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
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {COLUMNS.map((col) => {
        const columnTasks = tasks.filter((t) => t.status === col.status);
        return (
          <motion.div
            key={col.status}
            whileHover={{ scale: 1.005 }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (draggedId) {
                onUpdateTask(draggedId, { status: col.status });
                setDraggedId(null);
              }
            }}
            className="flex min-h-[280px] flex-col rounded-lg border border-[#e9e9e7] bg-[#fbfbfa] p-3"
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${col.dotColor}`} />
                <h3 className="text-xs font-semibold text-[#37352f]">
                  {col.title}
                </h3>
                <span className="text-xs text-[#9b9a97]">
                  {columnTasks.length}
                </span>
              </div>
              {col.status === "todo" ? (
                <motion.button
                  whileHover={buttonVariants.hover}
                  whileTap={buttonVariants.tap}
                  type="button"
                  onClick={() => setAddingInBoard((v) => !v)}
                  className="rounded p-1 text-[#787774] hover:bg-[#efefed] hover:text-[#37352f] transition-colors"
                  title="New card"
                >
                  <Plus className="h-3.5 w-3.5" />
                </motion.button>
              ) : null}
            </div>

            {col.status === "todo" && addingInBoard ? (
              <motion.form
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                onSubmit={handleQuickAdd}
                className="mb-2.5 space-y-1.5"
              >
                <input
                  autoFocus
                  type="text"
                  value={quickTitle}
                  onChange={(e) => setQuickTitle(e.target.value)}
                  placeholder="Card title..."
                  className="w-full rounded-md border border-[#2383e2] bg-white px-2.5 py-1.5 text-sm text-[#37352f] focus:outline-none"
                />
                <div className="flex justify-end gap-1.5">
                  <motion.button
                    whileHover={buttonVariants.hover}
                    whileTap={buttonVariants.tap}
                    type="button"
                    onClick={() => setAddingInBoard(false)}
                    className="rounded px-2 py-1 text-xs text-[#787774] hover:bg-[#efefed] transition-colors"
                  >
                    Cancel
                  </motion.button>
                  <motion.button
                    whileHover={buttonVariants.hover}
                    whileTap={buttonVariants.tap}
                    type="submit"
                    className="rounded bg-[#37352f] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#2f2d28] transition-colors"
                  >
                    Add
                  </motion.button>
                </div>
              </motion.form>
            ) : null}

            <div className="space-y-2">
              {columnTasks.map((task) => (
                <motion.div
                  key={task.id}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  variants={itemVariants}
                  whileHover={cardVariants.hover}
                  whileTap={cardVariants.tap}
                  draggable
                  onDragStart={() => setDraggedId(task.id)}
                  className="cursor-grab rounded-md border border-[#e9e9e7] bg-white p-3 shadow-2xs active:cursor-grabbing"
                >
                  <p
                    className={`text-sm font-medium ${
                      task.status === "done"
                        ? "text-[#9b9a97] line-through"
                        : "text-[#37352f]"
                    }`}
                  >
                    {task.title}
                  </p>
                  {task.notes ? (
                    <p className="mt-1 line-clamp-2 text-xs text-[#787774]">
                      {task.notes}
                    </p>
                  ) : null}
                  <div className="mt-2.5 flex items-center justify-between">
                    <span className="rounded bg-[#efefed] px-1.5 py-0.5 text-[10px] font-medium capitalize text-[#5f5e5b]">
                      {task.priority}
                    </span>
                    {task.dueDate ? (
                      <span className="text-[11px] text-[#9b9a97]">
                        {task.dueDate}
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