"use client";

import { motion } from "framer-motion";
import { Archive, ArchiveRestore, Trash2 } from "lucide-react";
import type { TaskItem, TaskPriority, TaskStatus } from "@/types/todo";

interface TaskTableViewProps {
  tasks: TaskItem[];
  onUpdateTask: (id: string, patch: Partial<TaskItem>) => void;
  onDeleteTask: (id: string) => void;
}

const itemVariants = {
  hidden: { opacity: 0, x: -8 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { type: "spring", stiffness: 400, damping: 24 },
  },
  exit: { opacity: 0, x: -8, transition: { duration: 0.2 } },
} as const;

const buttonVariants = {
  hover: { scale: 1.05 },
  tap: { scale: 0.95 },
} as const;

export function TaskTableView({
  tasks,
  onUpdateTask,
  onDeleteTask,
}: TaskTableViewProps) {
  return (
    <div className="overflow-x-auto rounded-lg border border-[#e9e9e7]">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-[#e9e9e7] bg-[#fbfbfa] text-xs font-medium text-[#787774]">
            <th className="px-3 py-2">Task</th>
            <th className="px-3 py-2">Status</th>
            <th className="px-3 py-2">Priority</th>
            <th className="px-3 py-2">Tags</th>
            <th className="px-3 py-2">Due</th>
            <th className="w-10 px-3 py-2 text-right"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#e9e9e7] bg-white">
          {tasks.map((task) => (
            <motion.tr
              key={task.id}
              initial="hidden"
              animate="visible"
              exit="exit"
              variants={itemVariants}
              whileHover={{ backgroundColor: "#fbfbfa" }}
              className="transition-colors"
            >
              <td className="px-3 py-2 font-medium text-[#37352f]">
                {task.title}
              </td>
              <td className="px-3 py-2">
                <select
                  value={task.status}
                  onChange={(e) =>
                    onUpdateTask(task.id, {
                      status: e.target.value as TaskStatus,
                    })
                  }
                  className="rounded border border-[#e9e9e7] bg-white px-2 py-1 text-xs text-[#37352f]"
                >
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="done">Done</option>
                </select>
              </td>
              <td className="px-3 py-2">
                <select
                  value={task.priority}
                  onChange={(e) =>
                    onUpdateTask(task.id, {
                      priority: e.target.value as TaskPriority,
                    })
                  }
                  className="rounded border border-[#e9e9e7] bg-white px-2 py-1 text-xs capitalize text-[#37352f]"
                >
                  <option value="low">low</option>
                  <option value="medium">medium</option>
                  <option value="high">high</option>
                  <option value="urgent">urgent</option>
                </select>
              </td>
              <td className="px-3 py-2 text-xs text-[#787774]">
                {task.tags.map((t) => `#${t}`).join(" ") || "—"}
              </td>
              <td className="px-3 py-2 text-xs text-[#787774]">
                {task.dueDate || "—"}
              </td>
              <td className="px-3 py-2 text-right">
                <motion.button
                  whileHover={buttonVariants.hover}
                  whileTap={buttonVariants.tap}
                  type="button"
                  onClick={() =>
                    onUpdateTask(task.id, { isArchived: !task.isArchived })
                  }
                  title={task.isArchived ? "Restore" : "Archive"}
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
                  className="rounded p-1 text-[#9b9a97] hover:bg-[#ffe2dd] hover:text-[#b42318] transition-colors"
                  title="Delete"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </motion.button>
              </td>
            </motion.tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}