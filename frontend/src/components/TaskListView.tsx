"use client";

import { Fragment, useState } from "react";
import { motion } from "framer-motion";
import {
  Archive,
  ArchiveRestore,
  Calendar,
  Check,
  CornerDownRight,
  GripVertical,
  Plus,
  Trash2,
} from "lucide-react";
import type { TaskItem, TaskPriority, TaskStatus } from "@/types/todo";

interface TaskListViewProps {
  tasks: TaskItem[];
  onAddTask: (
    title: string,
    priority?: TaskPriority,
    parentTaskId?: string
  ) => void;
  onUpdateTask: (id: string, patch: Partial<TaskItem>) => void;
  onDeleteTask: (id: string) => void;
  onReorderTask: (draggedId: string, targetId: string) => void;
  onOpenTask?: (id: string) => void;
  selectedTaskId?: string | null;
}

const PRIORITY_STYLES: Record<TaskPriority, string> = {
  urgent: "bg-[#ffe2dd] text-[#b42318]",
  high: "bg-[#fadec9] text-[#b54708]",
  medium: "bg-[#fdecc8] text-[#9a6700]",
  low: "bg-[#efefed] text-[#5f5e5b]",
};

const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "To Do",
  in_progress: "In Progress",
  done: "Done",
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
};

export function TaskListView({
  tasks,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  onReorderTask,
  onOpenTask,
}: TaskListViewProps) {
  const [newTitle, setNewTitle] = useState("");
  const [newPriority, setNewPriority] = useState<TaskPriority>("medium");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [childForId, setChildForId] = useState<string | null>(null);
  const [childTitle, setChildTitle] = useState("");

  const handleQuickCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    onAddTask(trimmed, newPriority);
    setNewTitle("");
  };

  const startEditing = (task: TaskItem) => {
    setEditingId(task.id);
    setDraftTitle(task.title);
  };

  const commitEdit = (task: TaskItem) => {
    const trimmed = draftTitle.trim();
    if (trimmed && trimmed !== task.title) {
      onUpdateTask(task.id, { title: trimmed });
    }
    setEditingId(null);
  };

  return (
    <div className="space-y-1">
      {tasks.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.9 }}
          className="rounded-lg border border-dashed border-[#e9e9e7] bg-[#fbfbfa] px-4 py-8 text-center text-sm text-[#787774]"
        >
          No tasks yet
        </motion.div>
      ) : null}

      <motion.div
        layout
        className="space-y-1"
      >
        {tasks.map((task) => {
          const isDone = task.status === "done";
          const isEditing = editingId === task.id;
          const isChild = Boolean(task.parentTaskId);
          // One level deep, and only synced tasks: a locally created parent
          // gets a new id when it syncs, which would orphan the child.
          const canNest = !isChild && task.syncState === "synced";

          return (
            <Fragment key={task.id}>
            <motion.div
              initial="hidden"
              animate="visible"
              exit="exit"
              variants={itemVariants}
              draggable={!isChild}
              dragConstraints={{ left: 0, right: 0 }}
              onDragStart={() => setDraggedId(task.id)}
              onDragEnd={(event, info) => {
                if (
                  info?.point &&
                  draggedId &&
                  draggedId !== task.id &&
                  !isChild
                ) {
                  onReorderTask(draggedId, task.id);
                }
                setDraggedId(null);
              }}
              style={{ marginLeft: `${(task.depth ?? 0) * 24}px` }}
              className="group flex items-start gap-2 rounded-md border border-transparent px-2 py-2 hover:border-[#e9e9e7] hover:bg-[#fbfbfa] transition-colors"
            >
              {/* Drag Handle */}
              <span
                title="Drag to reorder"
                className="mt-1 cursor-grab text-[#c7c6c2] opacity-0 group-hover:opacity-100 active:cursor-grabbing transition-opacity"
              >
                <GripVertical className="h-4 w-4" />
              </span>

              {/* Notion Checkbox */}
              <motion.button
                whileHover={buttonVariants.hover}
                whileTap={buttonVariants.tap}
                type="button"
                onClick={() =>
                  onUpdateTask(task.id, {
                    status: isDone ? "todo" : "done",
                  })
                }
                aria-label={isDone ? "Mark task incomplete" : "Mark task complete"}
                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                  isDone
                    ? "border-[#2383e2] bg-[#2383e2] text-white"
                    : "border-[#c7c6c2] bg-white hover:border-[#37352f]"
                }`}
              >
                {isDone ? <Check className="h-3 w-3 stroke-[2.5]" /> : null}
              </motion.button>

              {/* Inline Editable Content */}
              <div className="min-w-0 flex-1">
                {isEditing ? (
                  <input
                    autoFocus
                    type="text"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    onBlur={() => commitEdit(task)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") commitEdit(task);
                      if (e.key === "Escape") setEditingId(null);
                    }}
                    className="w-full rounded bg-white px-1.5 py-0.5 text-[15px] text-[#37352f] ring-1 ring-[#2383e2] focus:outline-none"
                  />
                ) : (
                  <motion.button
                    whileHover={buttonVariants.hover}
                    whileTap={buttonVariants.tap}
                    type="button"
                    onClick={() => onOpenTask?.(task.id)}
                    className={`block w-full text-left text-[15px] leading-snug ${
                      isDone
                        ? "text-[#9b9a97] line-through"
                        : "text-[#37352f]"
                    }`}
                  >
                    {task.title}
                  </motion.button>
                )}

                {task.notes ? (
                  <p className="mt-0.5 text-xs text-[#787774]">{task.notes}</p>
                ) : null}

                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {task.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded bg-[#efefed] px-1.5 py-0.5 text-[11px] text-[#5f5e5b]"
                    >
                      #{tag}
                    </span>
                  ))}
                  {task.dueDate ? (() => {
                    const due = new Date(task.dueDate);
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    const isOverdue = due < today && task.status !== "done";
                    return (
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] ${
                          isOverdue ? "text-[#b42318] font-medium" : "text-[#787774]"
                        }`}
                      >
                        <Calendar className="h-3 w-3" />
                        {due.toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                        {isOverdue ? " · overdue" : ""}
                      </span>
                    );
                  })() : null}
                </div>
              </div>

              {/* Metadata Controls */}
              <div className="flex shrink-0 items-center gap-1.5">
                <select
                  aria-label="Task status"
                  value={task.status}
                  onChange={(e) =>
                    onUpdateTask(task.id, {
                      status: e.target.value as TaskStatus,
                    })
                  }
                  className="rounded border border-[#e9e9e7] bg-white px-1.5 py-0.5 text-[11px] text-[#5f5e5b] focus:border-[#2383e2] focus:outline-none"
                >
                  {Object.entries(STATUS_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Task priority"
                  value={task.priority}
                  onChange={(e) =>
                    onUpdateTask(task.id, {
                      priority: e.target.value as TaskPriority,
                    })
                  }
                  className={`rounded px-1.5 py-0.5 text-[11px] font-medium capitalize focus:outline-none ${
                    PRIORITY_STYLES[task.priority]
                  }`}
                >
                  <option value="low">low</option>
                  <option value="medium">medium</option>
                  <option value="high">high</option>
                  <option value="urgent">urgent</option>
                </select>

                <motion.button
                  whileHover={buttonVariants.hover}
                  whileTap={buttonVariants.tap}
                  type="button"
                  onClick={() => {
                    setChildForId(task.id);
                    setChildTitle("");
                  }}
                  title="Add sub-task"
                  // shortcut: a sub-task needs a server-side parent id. A
                  // locally created task gets a new id when it syncs, which
                  // would orphan the child. Upgrade by allowing re-parenting
                  // via PATCH once the API accepts parentTaskId.
                  className={`rounded p-1 transition-colors ${
                    canNest
                      ? "text-[#9b9a97] hover:bg-[#efefed] hover:text-[#37352f]"
                      : "cursor-not-allowed text-[#e9e9e7]"
                  }`}
                  disabled={!canNest}
                >
                  <CornerDownRight className="h-3.5 w-3.5" />
                </motion.button>

                <motion.button
                  whileHover={buttonVariants.hover}
                  whileTap={buttonVariants.tap}
                  type="button"
                  onClick={() =>
                    onUpdateTask(task.id, { isArchived: !task.isArchived })
                  }
                  title={task.isArchived ? "Restore task" : "Archive task"}
                  className="rounded p-1 text-[#9b9a97] hover:bg-[#efefed] hover:text-[#37352f] transition-colors"
                >
                  {task.isArchived ? (
                    <ArchiveRestore className="h-3.5 w-3.5" />
                  ) : (
                    <Archive className="h-3.5 w-3.5" />
                  )}
                </motion.button>

                <motion.button
                  whileHover={buttonVariants.hover}
                  whileTap={buttonVariants.tap}
                  type="button"
                  onClick={() => onDeleteTask(task.id)}
                  title="Delete task"
                  className="rounded p-1 text-[#9b9a97] hover:bg-[#ffe2dd] hover:text-[#b42318] transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </motion.button>
              </div>
            </motion.div>

            {childForId === task.id ? (
              <motion.form
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                onSubmit={(e) => {
                  e.preventDefault();
                  const trimmed = childTitle.trim();
                  if (!trimmed) return;
                  onAddTask(trimmed, "medium", task.id);
                  setChildTitle("");
                }}
                style={{ marginLeft: `${((task.depth ?? 0) + 1) * 24}px` }}
                className="flex items-center gap-2 rounded-md border border-[#e9e9e7] bg-[#fbfbfa] px-2.5 py-1.5 focus-within:border-[#2383e2] focus-within:bg-white"
              >
                <CornerDownRight className="h-3.5 w-3.5 shrink-0 text-[#9b9a97]" />
                <input
                  autoFocus
                  type="text"
                  value={childTitle}
                  onChange={(e) => setChildTitle(e.target.value)}
                  onBlur={() => setChildForId(null)}
                  placeholder="New sub-task"
                  className="flex-1 bg-transparent text-sm text-[#37352f] placeholder:text-[#9b9a97] focus:outline-none"
                />
              </motion.form>
            ) : null}
            </Fragment>
          );
        })}
      </motion.div>

      {/* Quick Add Block */}
      <motion.form
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 10 }}
        onSubmit={handleQuickCreate}
        className="mt-3 flex items-center gap-2 rounded-md border border-[#e9e9e7] bg-[#fbfbfa] px-3 py-2 focus-within:border-[#2383e2] focus-within:bg-white"
      >
        <Plus className="h-4 w-4 shrink-0 text-[#9b9a97]" />
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Add a task"
          className="flex-1 bg-transparent text-sm text-[#37352f] placeholder:text-[#9b9a97] focus:outline-none"
        />
        <select
          aria-label="New task priority"
          value={newPriority}
          onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
          className="rounded border border-[#e9e9e7] bg-white px-2 py-1 text-xs text-[#5f5e5b] focus:outline-none"
        >
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select>
        <motion.button
          type="submit"
          whileHover={buttonVariants.hover}
          whileTap={buttonVariants.tap}
          className="rounded bg-[#37352f] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#2f2d28] transition-colors"
        >
          Add
        </motion.button>
      </motion.form>
    </div>
  );
}