"use client";

import { motion } from "framer-motion";
import { Check, CheckCircle2, Plus, X } from "lucide-react";
import type { TaskItem } from "@/types/todo";
import {
  loadRitual,
  pickTask,
  unpickTask,
  completePick,
} from "@/lib/ritual";

interface RitualPickerProps {
  todayTasks: TaskItem[];
  onUpdateTask: (id: string, patch: Partial<TaskItem>) => void;
}

export function RitualPicker({ todayTasks, onUpdateTask }: RitualPickerProps) {
  const ritual = loadRitual();
  const pickSet = new Set(ritual.picks);
  const pickedTasks = todayTasks.filter((t) => pickSet.has(t.id));
  const unpickedTasks = todayTasks.filter((t) => !pickSet.has(t.id));

  const isFull = ritual.picks.length >= 3;
  const remaining = 3 - ritual.picks.length;

  return (
    <div className="mb-6 rounded-xl border border-[#2a2926] bg-[#0a0a09] p-5">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold text-[#fafaf9] tracking-tight uppercase">
          Today’s plan ({ritual.picks.length}/3)
        </h2>
        {remaining > 0 ? (
          <span className="text-[10px] text-[#7a746e]">
            {remaining} slot{remaining !== 1 ? "s" : "left"}
          </span>
        ) : null}
      </div>

      {/* Picked tasks */}
      <div className="space-y-1.5">
        {pickedTasks.map((task) => (
          <motion.div
            key={task.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            className="flex items-center gap-2.5 rounded-lg border border-[#2a2926]/50 bg-[#141312]/50 px-3 py-2.5 transition-colors"
          >
            <button
              type="button"
              onClick={() => {
                unpickTask(task.id);
                onUpdateTask(task.id, { status: "todo" });
              }}
              title="Remove from today"
              className="rounded p-1 text-[#7a746e] hover:text-[#fafaf9] transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-sm text-[#fafaf9]">
                  {task.title}
                </span>
                {task.priority !== "low" && (
                  <span
                    className={`inline-flex items-center justify-center min-w-5 h-5 rounded-full text-[10px] font-bold ${
                      task.priority === "urgent"
                        ? "bg-[#fce7e3] text-[#b42318]"
                        : task.priority === "high"
                        ? "bg-[#fdecc8] text-[#b54708]"
                        : "bg-[#fdf4e3] text-[#9a6700]"
                    }`}
                  >
                    {task.priority[0].toUpperCase()}
                  </span>
                )}
              </div>
              {task.dueDate && (
                <p className="text-[11px] text-[#7a746e] truncate">
                  Due {task.dueDate}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                completePick(task.id);
                onUpdateTask(task.id, { status: "done" });
              }}
              title="Mark complete"
              className="rounded p-1 text-[#0f766e] hover:bg-[#0f766e]/20 hover:text-[#5fd6c8] transition-colors"
            >
              <Check className="h-4 w-4" />
            </button>
          </motion.div>
        ))}
        {pickedTasks.length === 0 && (
          <p className="text-[12px] text-[#7a746e] italic">
            No picks yet. Choose up to 3 tasks to focus on today.
          </p>
        )}
      </div>

      {/* Add more picks */}
      {remaining > 0 && unpickedTasks.length > 0 && (
        <div className="mt-4 border-t border-[#2a2926]/50 pt-3 space-y-1.5">
          <p className="text-[10px] text-[#7a746e] uppercase tracking-wider mb-2">
            Add more
          </p>
          {unpickedTasks.map((task) => (
            <motion.button
              key={task.id}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="button"
              onClick={() => {
                pickTask(task.id);
              }}
              className="flex items-center gap-2.5 rounded-lg border border-[#2a2926]/50 bg-[#141312]/50 px-3 py-2.5 text-left hover:bg-[#1a1917] transition-colors"
            >
              <Plus className="h-4 w-4 shrink-0 text-[#0f766e]" />
              <div className="min-w-0 flex-1">
                <span className="truncate text-sm text-[#fafaf9]">
                  {task.title}
                </span>
                {task.dueDate && (
                  <p className="text-[11px] text-[#7a746e] truncate">
                    Due {task.dueDate}
                  </p>
                )}
              </div>
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#a9a9a2]" />
            </motion.button>
          ))}
        </div>
      )}
    </div>
  );
}