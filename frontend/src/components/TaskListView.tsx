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
  Inbox,
  Maximize2,
  Moon,
  Trash2,
} from "lucide-react";
import { TaskComposer } from "@/components/TaskComposer";
import type { ComposerSubmission } from "@/components/TaskComposer";
import { parseDueDate } from "@/lib/quickAdd";
import type { TaskItem, TaskPriority, TaskStatus } from "@/types/todo";

interface TaskListViewProps {
  tasks: TaskItem[];
  onAddTask: (
    title: string,
    priority?: TaskPriority,
    parentTaskId?: string,
    extras?: { dueDate?: string; tags?: string[] }
  ) => void;
  onUpdateTask: (id: string, patch: Partial<TaskItem>) => void;
  onDeleteTask: (id: string) => void;
  onReorderTask: (draggedId: string, targetId: string) => void;
  onOpenTask?: (id: string) => void;
  onFocusTask?: (id: string) => void;
  selectedTaskId?: string | null;
  /** Name of the project new tasks are added to. */
  addTargetName?: string;
  /** Increment to focus the quick-add input (used by ⌘N). */
  focusSignal?: number;
  /** Hide the capture composer in read-only views like Completed or Archived. */
  hideComposer?: boolean;
  /** Drag reordering only makes sense when the list is ordered by position. */
  canReorder?: boolean;
}

const PRIORITY_CLASS: Record<TaskPriority, string> = {
  urgent: "chip--urgent",
  high: "chip--high",
  medium: "chip--medium",
  low: "chip--low",
};

const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "To Do",
  in_progress: "In Progress",
  done: "Done",
};

const itemVariants = {
  hidden: { opacity: 0, y: 6 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 380, damping: 28 },
  },
  exit: { opacity: 0, y: -6, transition: { duration: 0.18 } },
} as const;

export function TaskListView({
  tasks,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  onReorderTask,
  onOpenTask,
  onFocusTask,
  selectedTaskId,
  addTargetName,
  focusSignal,
  hideComposer,
  canReorder = true,
}: TaskListViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [childForId, setChildForId] = useState<string | null>(null);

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
    <div className="space-y-1.5">
      {tasks.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="empty-state"
        >
          <Inbox className="mx-auto mb-2 h-5 w-5 text-[var(--ink-3)]" />
          No tasks here yet
        </motion.div>
      ) : null}

      <motion.div layout className="space-y-1.5">
        {tasks.map((task) => {
          const isDone = task.status === "done";
          const isEditing = editingId === task.id;
          const isChild = Boolean(task.parentTaskId);
          const canNest = !isChild;
          const selected = selectedTaskId === task.id;

          return (
            <Fragment key={task.id}>
              <motion.div
                initial="hidden"
                animate="visible"
                exit="exit"
                variants={itemVariants}
                data-selected={selected}
                draggable={!isChild && canReorder}
                dragConstraints={{ left: 0, right: 0 }}
                onDragStart={() => setDraggedId(task.id)}
                onDragOver={(e) => {
                  if (!draggedId || draggedId === task.id) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  setDragOverId(task.id);
                }}
                onDragLeave={() =>
                  setDragOverId((current) =>
                    current === task.id ? null : current
                  )
                }
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (draggedId && draggedId !== task.id) {
                    onReorderTask(draggedId, task.id);
                  }
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                onDragEnd={() => {
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                data-dragover={dragOverId === task.id}
                style={{ marginLeft: `${(task.depth ?? 0) * 22}px` }}
                className="task-card group flex items-start gap-2.5 px-3 py-2.5"
              >
                {canReorder ? (
                  <span
                    title="Drag to reorder"
                    className="mt-[3px] hidden cursor-grab text-[var(--ink-3)] opacity-0 transition-opacity group-hover:opacity-60 active:cursor-grabbing sm:block"
                  >
                    <GripVertical className="h-4 w-4" />
                  </span>
                ) : null}

                <button
                  type="button"
                  onClick={() =>
                    onUpdateTask(task.id, {
                      status: isDone ? "todo" : "done",
                    })
                  }
                  aria-label={
                    isDone ? "Mark task incomplete" : "Mark task complete"
                  }
                  data-done={isDone}
                  className="task-check mt-[1px]"
                >
                  {isDone ? <Check className="h-3 w-3 stroke-[2.75]" /> : null}
                </button>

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
                      className="w-full rounded-[7px] border border-[var(--hairline)] bg-[var(--field-strong)] px-2 py-1 text-[13.5px] font-medium text-[var(--ink)] outline-none ring-2 ring-[var(--accent-glow)]"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenTask?.(task.id)}
                      onDoubleClick={() => startEditing(task)}
                      className={`block w-full line-clamp-2 text-left text-[13.5px] font-medium leading-snug transition-colors ${
                        isDone
                          ? "text-[var(--ink-3)] line-through decoration-1"
                          : "text-[var(--ink)] hover:text-[var(--accent)]"
                      }`}
                    >
                      {task.title}
                    </button>
                  )}

                  {task.notes ? (
                    <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-[var(--ink-3)]">
                      {task.notes}
                    </p>
                  ) : null}

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
                    {task.tags.map((tag) => (
                      <span key={tag} className="tag">
                        #{tag}
                      </span>
                    ))}
                    {task.isSomeday ? (
                      <span className="inline-flex items-center gap-1 text-[10.5px] text-[var(--ink-3)]">
                        <Moon className="h-3 w-3" />
                        Someday
                      </span>
                    ) : null}
                    {task.dueDate
                      ? (() => {
                          const due = parseDueDate(task.dueDate);
                          if (!due) return null;
                          const today = new Date();
                          today.setHours(0, 0, 0, 0);
                          const isOverdue =
                            due < today && task.status !== "done";
                          return (
                            <span
                              className={`inline-flex items-center gap-1 text-[10.5px] ${
                                isOverdue
                                  ? "font-medium text-[var(--danger)]"
                                  : "text-[var(--ink-3)]"
                              }`}
                            >
                              <Calendar className="h-3 w-3" />
                              {due.toLocaleDateString(undefined, {
                                month: "short",
                                day: "numeric",
                              })}
                              {isOverdue ? (
                                <>
                                  {" · overdue"}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const tomorrow = parseDueDate(
                                        new Date().toISOString()
                                      );
                                      if (!tomorrow) return;
                                      tomorrow.setDate(tomorrow.getDate() + 1);
                                      onUpdateTask(task.id, {
                                        dueDate: tomorrow
                                          .toISOString()
                                          .slice(0, 10),
                                      });
                                    }}
                                    title="Move to tomorrow"
                                    className="ml-1 inline-flex items-center gap-1 rounded-[5px] border border-[var(--hairline)] bg-[var(--field)] px-1.5 py-0.5 text-[10px] text-[var(--accent)] transition-colors hover:bg-[var(--hover)]"
                                  >
                                    Tomorrow
                                  </button>
                                </>
                              ) : (
                                ""
                              )}
                            </span>
                          );
                        })()
                      : null}

                    <span className="ml-auto flex items-center gap-1">
                      <span className="flex items-center opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                        {onFocusTask ? (
                          <button
                            type="button"
                            onClick={() => onFocusTask(task.id)}
                            title="Focus on this task"
                            className="icon-btn !h-7 !w-7"
                          >
                            <Maximize2 className="h-3.5 w-3.5" />
                          </button>
                        ) : null}

                        <button
                          type="button"
                          onClick={() => {
                            setChildForId(task.id);
                          }}
                          title="Add sub-task"
                          className={`icon-btn !h-7 !w-7 ${
                            canNest ? "" : "pointer-events-none opacity-30"
                          }`}
                          disabled={!canNest}
                        >
                          <CornerDownRight className="h-3.5 w-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            onUpdateTask(task.id, {
                              isArchived: !task.isArchived,
                            })
                          }
                          title={
                            task.isArchived ? "Restore task" : "Archive task"
                          }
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
                          title="Delete task"
                          className="icon-btn icon-btn--danger !h-7 !w-7"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </span>

                      <StatusControl task={task} onUpdateTask={onUpdateTask} />

                      <select
                        aria-label="Task priority"
                        value={task.priority}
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
                    </span>
                  </div>
                </div>
              </motion.div>

              {childForId === task.id ? (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  style={{ marginLeft: `${((task.depth ?? 0) + 1) * 22}px` }}
                >
                  <TaskComposer
                    variant="inline"
                    autoFocus
                    parentTitle={task.title}
                    placeholder="New sub-task"
                    onCancel={() => setChildForId(null)}
                    onSubmit={(submission: ComposerSubmission) => {
                      onAddTask(submission.title, submission.priority, task.id, {
                        dueDate: submission.dueDate,
                        tags: submission.tags,
                      });
                      setChildForId(null);
                    }}
                  />
                </motion.div>
              ) : null}
            </Fragment>
          );
        })}
      </motion.div>

      {hideComposer ? null : (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-3"
        >
          <TaskComposer
            addTargetName={addTargetName}
            focusSignal={focusSignal}
            onSubmit={(submission: ComposerSubmission) =>
              onAddTask(submission.title, submission.priority, undefined, {
                dueDate: submission.dueDate,
                tags: submission.tags,
              })
            }
          />
        </motion.div>
      )}
    </div>
  );
}

function StatusControl({
  task,
  onUpdateTask,
  className = "",
}: {
  task: TaskItem;
  onUpdateTask: (id: string, patch: Partial<TaskItem>) => void;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[6px] px-1 hover:bg-[var(--field)] ${className}`}
    >
      <span className="status-dot" data-status={task.status} />
      <select
        aria-label="Task status"
        value={task.status}
        onChange={(e) =>
          onUpdateTask(task.id, { status: e.target.value as TaskStatus })
        }
        className="select-inline"
      >
        {Object.entries(STATUS_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </span>
  );
}
