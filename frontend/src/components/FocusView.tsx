"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Check, Timer, X } from "lucide-react";
import { formatDueKey } from "@/lib/quickAdd";
import type { TaskItem } from "@/types/todo";

interface FocusViewProps {
  task: TaskItem;
  onClose: () => void;
  onDone: () => void;
}

const focusVariants = {
  hidden: { opacity: 0, scale: 0.98 },
  visible: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.98 },
};

const PRIORITY_CHIP: Record<TaskItem["priority"], string> = {
  urgent: "chip--urgent",
  high: "chip--high",
  medium: "chip--medium",
  low: "chip--low",
};

export function FocusView({ task, onClose, onDone }: FocusViewProps) {
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [showDoneConfirm, setShowDoneConfirm] = useState(false);

  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      setTimerSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRunning]);

  const resetTimer = () => {
    setIsRunning(false);
    setTimerSeconds(0);
  };

  const minutes = Math.floor(timerSeconds / 60);
  const seconds = timerSeconds % 60;
  const timerLabel = `${minutes.toString().padStart(2, "0")}:${seconds
    .toString()
    .padStart(2, "0")}`;

  const handleDone = useCallback(() => {
    resetTimer();
    setShowDoneConfirm(false);
    onDone();
  }, [onDone]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (showDoneConfirm) setShowDoneConfirm(false);
        else onClose();
      }
      if (e.key === "Enter" && !showDoneConfirm) {
        e.preventDefault();
        setShowDoneConfirm(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, showDoneConfirm]);

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      exit="exit"
      variants={focusVariants}
      className="fixed inset-0 z-50 flex select-none flex-col bg-[var(--window-bg)] text-[var(--ink)] backdrop-blur-3xl"
      role="dialog"
      aria-modal="true"
      aria-label="Focus mode"
    >
      <div className="flex shrink-0 items-center justify-between border-b border-[var(--hairline)] px-5 py-3.5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Exit focus mode"
          className="icon-btn"
        >
          <X className="h-4 w-4" />
        </button>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsRunning((r) => !r)}
            aria-label={isRunning ? "Pause timer" : "Start timer"}
            className="tool-btn !px-2.5"
            title="Focus timer"
          >
            <Timer className="h-3.5 w-3.5" />
            <span className="tabular-nums">{timerLabel}</span>
          </button>
          <button
            type="button"
            onClick={resetTimer}
            aria-label="Reset timer"
            className="icon-btn"
            title="Reset timer"
          >
            <span className="text-xs">↺</span>
          </button>
        </div>
      </div>

      <main className="flex flex-1 flex-col items-center justify-center px-6 py-10">
        <span className={`chip ${PRIORITY_CHIP[task.priority]} capitalize`}>
          {task.priority}
        </span>

        <h1 className="mt-6 max-w-3xl break-words text-center text-4xl font-semibold leading-tight tracking-[-0.03em] sm:text-5xl">
          {task.title}
        </h1>

        {task.notes ? (
          <p className="mt-5 max-w-2xl text-center text-[15px] leading-relaxed text-[var(--ink-2)]">
            {task.notes}
          </p>
        ) : null}

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-[11.5px] text-[var(--ink-3)]">
          {task.dueDate ? <span>Due {formatDueKey(task.dueDate)}</span> : null}
          {task.scheduledFor ? <span>Planned {task.scheduledFor}</span> : null}
          {task.estMinutes ? <span>{task.estMinutes} min</span> : null}
        </div>

        <motion.button
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.98 }}
          type="button"
          onClick={() => setShowDoneConfirm(true)}
          className="btn btn-primary mt-12 !h-12 !rounded-full !px-8 !text-[15px]"
          aria-label="Mark task complete"
        >
          <Check className="h-4 w-4 stroke-[2.75]" />
          Mark complete
        </motion.button>
      </main>

      {showDoneConfirm ? (
        <div
          className="modal-backdrop"
          onClick={() => setShowDoneConfirm(false)}
        >
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Confirm complete"
            className="sheet"
          >
            <h2 className="sheet-title">Finish this task?</h2>
            <p className="sheet-subtitle mt-1.5">
              Mark “{task.title}” complete? You can restore it from Completed
              later.
            </p>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setShowDoneConfirm(false)}
                className="btn btn-ghost flex-1"
              >
                Keep working
              </button>
              <button
                type="button"
                onClick={handleDone}
                className="btn btn-primary flex-1"
              >
                Mark complete
              </button>
            </div>
          </motion.div>
        </div>
      ) : null}
    </motion.div>
  );
}
