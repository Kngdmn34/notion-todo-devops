"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Check, Moon, X } from "lucide-react";
import type { TaskItem } from "@/types/todo";
import { loadRitual, completePick, rolloverPick, saveReflection } from "@/lib/ritual";

interface EveningShutdownProps {
  todayTasks: TaskItem[];
  onUpdateTask: (id: string, patch: Partial<TaskItem>) => void;
}

export function EveningShutdown({ todayTasks, onUpdateTask }: EveningShutdownProps) {
  const ritual = loadRitual();
  const [stage, setStage] = useState<"review" | "reflection" | "done">("review");
  const [reflection, setReflection] = useState(ritual.reflection ?? "");
  const pendingPicks = todayTasks.filter((t) => ritual.picks.includes(t.id));

  const handleComplete = (taskId: string) => {
    completePick(taskId);
    onUpdateTask(taskId, { status: "done" });
  };

  const handleRollover = (taskId: string) => {
    rolloverPick(taskId);
    onUpdateTask(taskId, { status: "todo" });
  };

  const handleFinish = () => {
    saveReflection(reflection.trim());
    setStage("done");
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      className="mb-6 rounded-xl border border-[#2a2926] bg-[#0a0a09] p-5"
    >
      {/* Stage 1: Review pending picks */}
      {stage === "review" && (
        <>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-[#fafaf9] tracking-tight uppercase">
              Evening shutdown
            </h2>
            <span className="text-[10px] text-[#7a746e]">
              {pendingPicks.length} left to close out
            </span>
          </div>

          {pendingPicks.length === 0 && (
            <p className="text-[#7a746e] italic mb-4">
              All picks closed out. Ready for reflection.
            </p>
          )}

          <div className="space-y-1.5 mb-5">
            {pendingPicks.map((task) => (
              <motion.div
                key={task.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                className="flex items-center justify-between gap-2.5 rounded-lg border border-[#2a2926]/50 bg-[#141312]/50 px-3 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <span className="truncate text-sm text-[#fafaf9]">
                    {task.title}
                  </span>
                  <p className="text-[11px] text-[#7a746e] truncate">
                    {task.dueDate ? `Due ${task.dueDate}` : "No due date"}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleComplete(task.id)}
                    title="Mark done"
                    className="rounded p-1.5 text-[#0f766e] hover:bg-[#0f766e]/20 transition-colors"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRollover(task.id)}
                    title="Roll over to tomorrow"
                    className="rounded p-1.5 text-[#7a746e] hover:text-[#0f766e] hover:bg-[#1a1917] transition-colors"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            disabled={pendingPicks.length > 0}
            onClick={() => setStage("reflection")}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-transparent bg-[#0f766e] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0e6e66] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {pendingPicks.length > 0
              ? "Finish remaining picks first"
              : "Continue to reflection →"}
          </motion.button>
        </>
      )}

      {/* Stage 2: Reflection */}
      {stage === "reflection" && (
        <>
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={() => setStage("review")}
              className="rounded p-1.5 text-[#7a746e] hover:text-[#fafaf9] transition-colors"
              title="Back"
            >
              <X className="h-4 w-4" />
            </button>
            <h2 className="text-sm font-semibold text-[#fafaf9] tracking-tight uppercase">
              One-line reflection
            </h2>
          </div>

          <p className="text-sm text-[#a9a9a2] mb-3">
            How did today go? One sentence is enough.
          </p>

          <textarea
            value={reflection}
            onChange={(e) => setReflection(e.target.value)}
            placeholder="e.g. Finished the launch plan; pushed the admin task to tomorrow."
            rows={3}
            className="w-full rounded border border-[#2a2926] bg-[#141312] px-3 py-2 text-sm text-[#fafaf9] focus:border-[#0f766e] focus:outline-none resize-none"
          />

          <div className="mt-4 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setStage("review")}
              className="rounded-lg px-4 py-2 text-sm text-[#a9a9a2] hover:text-[#fafaf9] hover:bg-[#1a1917] transition-colors"
            >
              Skip
            </button>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleFinish}
              className="rounded-lg px-4 py-2 text-sm font-semibold text-white bg-[#0f766e] hover:bg-[#0e6e66] transition-colors"
            >
              Save reflection →
            </motion.button>
          </div>
        </>
      )}

      {/* Stage 3: Done */}
      {stage === "done" && (
        <div className="text-center py-4">
          <div className="flex items-center justify-center gap-2 mb-3">
            <Moon className="h-5 w-5 text-[#a9a9a2]" />
            <span className="text-xs font-medium text-[#7a746e] uppercase tracking-wider">
              Shutdown complete
            </span>
          </div>
          <p className="text-sm text-[#fafaf9]">
            You closed out {ritual.completedCount} task and rolled over{" "}
            {ritual.rolloverCount}. Rest well.
          </p>
          {reflection.trim() && (
            <p className="mt-2 text-sm text-[#a9a9a2] italic">
              “{reflection}”
            </p>
          )}
        </div>
      )}
    </motion.div>
  );
}