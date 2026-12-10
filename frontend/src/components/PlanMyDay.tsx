"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import type { TaskItem, TaskPriority } from "@/types/todo";

const PRIORITY_ORDER: Record<TaskPriority, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

// Default daily capacity in minutes (6 hours of focused work)
const DAILY_CAPACITY_MINUTES = 360;

const PRIORITY_COLORS: Record<TaskPriority, string> = {
  low: "text-[#7a746e]",
  medium: "text-[#9a6700]",
  high: "text-[#b54708]",
  urgent: "text-[#b42318]",
};

interface PlanStep {
  title: string;
  rationale: string;
}

interface PlanMyDayProps {
  tasks: TaskItem[];
  onUpdateTask: (id: string, patch: Partial<TaskItem>) => void;
  onPlanGenerated: (plan: { ordered: TaskItem[]; deferred: TaskItem[]; steps: PlanStep[] }) => void;
}

function estimateMinutes(task: TaskItem): number {
  return task.estMinutes ?? 45; // default 45 min per task
}

function breakIntoSteps(title: string): PlanStep[] {
  const t = title.toLowerCase();
  const steps: PlanStep[] = [];

  if (t.includes("launch") || t.includes("ship") || t.includes("release")) {
    steps.push(
      { title: "Define scope & success criteria", rationale: "Clarify what 'done' looks like" },
      { title: "List deliverables & owners", rationale: "Break the launch into owned chunks" },
      { title: "Set a date & work backwards", rationale: "Anchor to a target date" },
      { title: "Review & go/no-go", rationale: "Final checkpoint before shipping" }
    );
  } else if (t.includes("write") || t.includes("draft") || t.includes("create")) {
    steps.push(
      { title: "Outline the structure", rationale: "Map the main sections first" },
      { title: "Draft a rough version", rationale: "Get ideas down without editing" },
      { title: "Review & polish", rationale: "Tighten language and fix gaps" }
    );
  } else if (t.includes("call") || t.includes("meet") || t.includes("email")) {
    steps.push(
      { title: "Confirm contact & channel", rationale: "Know who and how you're reaching them" },
      { title: "Prepare key points", rationale: "Jot down what you need to cover" },
      { title: "Send / make contact", rationale: "Execute the outreach" },
      { title: "Log outcome & next step", rationale: "Capture decisions and follow-ups" }
    );
  } else if (t.includes("research") || t.includes("investigate") || t.includes("review")) {
    steps.push(
      { title: "Gather sources", rationale: "Collect relevant links and docs" },
      { title: "Synthesize findings", rationale: "Distill into key takeaways" },
      { title: "Share summary", rationale: "Pass insights to whoever needs them" }
    );
  }

  return steps.length > 0 ? steps : [{ title: "Define the first action", rationale: "Break it into one concrete next step" }];
}

export function PlanMyDay({ tasks, onUpdateTask, onPlanGenerated }: PlanMyDayProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [plan, setPlan] = useState<{ ordered: TaskItem[]; deferred: TaskItem[]; steps: PlanStep[] } | null>(null);
  const [applied, setApplied] = useState(false);

  const handleGenerate = () => {
    setIsGenerating(true);
    // Small artificial delay to feel like "thinking"
    setTimeout(() => {
      const today = new Date().toISOString().slice(0, 10);
      const openTasks = tasks.filter((t) => t.status !== "done" && !t.isArchived);

      // Sort: priority first, then due date, then estimated effort ascending
      const sorted = [...openTasks].sort((a, b) => {
        const pa = PRIORITY_ORDER[a.priority ?? "medium"];
        const pb = PRIORITY_ORDER[b.priority ?? "medium"];
        if (pa !== pb) return pa - pb;
        if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
        if (a.dueDate) return -1;
        if (b.dueDate) return 1;
        return estimateMinutes(a) - estimateMinutes(b);
      });

      // Greedily fill capacity; defer the rest
      let used = 0;
      const ordered: TaskItem[] = [];
      const deferred: TaskItem[] = [];
      for (const task of sorted) {
        const est = estimateMinutes(task);
        if (used + est <= DAILY_CAPACITY_MINUTES || ordered.length === 0) {
          ordered.push(task);
          used += est;
        } else {
          deferred.push(task);
        }
      }

      // Build steps for the top task (if any) to make vague tasks concrete
      const steps = ordered.length > 0 ? breakIntoSteps(ordered[0].title) : [];

      const result = { ordered, deferred, steps };
      setPlan(result);
      onPlanGenerated(result);
      setIsGenerating(false);
    }, 700);
  };

  const handleApply = () => {
    if (!plan) return;
    // Assign scheduledFor slots to the ordered tasks
    let minuteCursor = 480; // start at 8:00 AM
    for (const task of plan.ordered) {
      const est = estimateMinutes(task);
      const hh = String(Math.floor(minuteCursor / 60)).padStart(2, "0");
      const mm = String(minuteCursor % 60).padStart(2, "0");
      onUpdateTask(task.id, { scheduledFor: `${hh}:${mm}` });
      minuteCursor += est + 10; // +10 min buffer
    }
    setApplied(true);
  };

  const handleDefer = (taskId: string) => {
    setPlan((prev) => {
      if (!prev) return prev;
      const deferred = prev.deferred.find((t) => t.id === taskId);
      if (deferred) {
        onUpdateTask(deferred.id, { status: "todo" }); // keep it open, just not today
      }
      return prev;
    });
  };

  if (!plan) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6 rounded-xl border border-[#2a2926] bg-[#0f0f0e] p-5"
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-[#fafaf9] tracking-tight uppercase">
            Plan my day
          </h2>
          <button
            type="button"
            onClick={handleGenerate}
            disabled={isGenerating}
            className="flex items-center gap-2 rounded-lg border border-transparent bg-[#0f766e] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0e6e66] disabled:opacity-50 transition-colors"
          >
            <Sparkles className="h-4 w-4" /> Plan today
          </button>
        </div>
        <p className="text-[11px] text-[#7a746e]">
          Orders today’s tasks by priority, due date, and effort — then suggests
          what to defer so you stay under a realistic daily limit.
        </p>
      </motion.div>
    );
  }

  const { ordered, deferred, steps } = plan;
  const totalMinutes = ordered.reduce((sum, t) => sum + estimateMinutes(t), 0);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-6 rounded-xl border border-[#2a2926] bg-[#0f0f0e] p-5"
    >
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold text-[#fafaf9] tracking-tight uppercase">
          Today’s plan
        </h2>
        <div className="flex items-center gap-2">
          {!applied && (
            <button
              type="button"
              onClick={handleApply}
              className="rounded-lg border border-[#0f766e] bg-[#0f766e]/10 px-3 py-1.5 text-[11px] font-medium text-[#0f766e] hover:bg-[#0f766e]/20 transition-colors"
            >
              Apply schedule
            </button>
          )}
          {applied && (
            <span className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-medium text-[#0f766e] bg-[#0f766e]/10">
              <Check className="h-3 w-3" /> Scheduled
            </span>
          )}
        </div>
      </div>

      <div className="mb-4">
        <div className="flex items-center justify-between text-xs text-[#7a746e] mb-2">
          <span>Estimated time today</span>
          <span className="font-mono">{hours}h {mins}m</span>
        </div>
        <div className="w-full bg-[#1a1917] rounded-full h-2">
          <div
            className="bg-[#0f766e] h-2 rounded-full transition-all duration-700"
            style={{ width: `${Math.min(100, (totalMinutes / DAILY_CAPACITY_MINUTES) * 100)}%` }}
          />
        </div>
        {totalMinutes > DAILY_CAPACITY_MINUTES && (
          <p className="mt-1 text-[11px] text-[#b54708]">
            Over daily capacity — consider deferring some tasks
          </p>
        )}
      </div>

      <div className="space-y-3">
        <h3 className="text-[11px] font-medium text-[#a9a9a2] uppercase tracking-wider mb-2">
          Focus first ({ordered.length})
        </h3>
        <div className="space-y-1.5">
          {ordered.map((task) => (
            <motion.div
              key={task.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className="flex items-center justify-between gap-2.5 rounded-lg border border-[#2a2926]/50 bg-[#141312]/50 px-3 py-2.5"
            >
              <div className="min-w-0 flex-1">
                <span className="truncate text-sm text-[#fafaf9]">{task.title}</span>
                <p className="text-[11px] text-[#7a746e] truncate">
                  {task.dueDate ? `Due ${task.dueDate}` : "No due date"} ·
                  {estimateMinutes(task)} min
                </p>
              </div>
              <span
                className={`text-[10px] uppercase tracking-wider font-bold rounded px-1.5 py-0.5 ${
                  PRIORITY_COLORS[task.priority ?? "medium"]
                }`}
              >
                {task.priority[0].toUpperCase()}
              </span>
            </motion.div>
          ))}
        </div>
      </div>

      {deferred.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-[11px] font-medium text-[#a9a9a2] uppercase tracking-wider mb-2">
            Suggest to defer ({deferred.length})
          </h3>
          <div className="space-y-1.5">
            {deferred.map((task) => (
              <motion.div
                key={task.id}
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex items-center justify-between gap-2.5 rounded-lg border border-[#2a2926]/50 bg-[#141312]/50 px-3 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <span className="truncate text-sm text-[#fafaf9]">{task.title}</span>
                  <p className="text-[11px] text-[#7a746e] truncate">
                    Would exceed today’s capacity
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDefer(task.id)}
                  className="rounded p-1.5 text-[#7a746e] hover:text-[#0f766e] hover:bg-[#1a1917] transition-colors"
                  title="Defer"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {steps.length > 0 && (
        <div className="mt-4 border-t border-[#2a2926]/50 pt-3">
          <h3 className="text-[11px] font-medium text-[#a9a9a2] uppercase tracking-wider mb-2">
            Break down: {ordered[0]?.title}
          </h3>
          <div className="space-y-1.5">
            {steps.map((step, i) => (
              <div key={i} className="flex items-start gap-2">
                <div className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0f766e]/10 text-[10px] font-bold text-[#0f766e] shrink-0">
                  {i + 1}
                </div>
                <div>
                  <div className="text-sm text-[#fafaf9]">{step.title}</div>
                  <div className="text-[11px] text-[#7a746e]">{step.rationale}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {applied && (
        <div className="mt-4 rounded-lg border border-[#0f766e]/20 bg-[#0f766e]/10 px-3 py-2">
          <div className="flex items-start gap-2">
            <Check className="h-4 w-4 shrink-0 text-[#0f766e]" />
            <p className="text-sm text-[#fafaf9]">
              Tasks scheduled across the day with {Math.ceil(totalMinutes / 60)}h
              of focused work. Start with the first one in Focus mode.
            </p>
          </div>
        </div>
      )}
    </motion.div>
  );
}