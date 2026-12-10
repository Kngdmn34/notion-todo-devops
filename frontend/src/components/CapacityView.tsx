"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, CalendarRange, X } from "lucide-react";
import type { TaskItem } from "@/types/todo";
import {
  buildCapacity,
  formatMinutes,
  type CapacityDay,
} from "@/lib/capacity";

interface CapacityViewProps {
  tasks: TaskItem[];
  onClose: () => void;
  onOpenTask: (id: string) => void;
}

const LEVEL_TINT: Record<CapacityDay["level"], string> = {
  light: "var(--ink-3)",
  balanced: "var(--accent)",
  heavy: "#b54708",
  over: "#b42318",
};

/**
 * What the week actually holds: effort per day against capacity.
 *
 * Deliberately read-only. It answers "am I overcommitted" - the fix (scheduling,
 * re-estimating) belongs in the task itself, not in a chart.
 */
export function CapacityView({ tasks, onClose, onOpenTask }: CapacityViewProps) {
  const [days, setDays] = useState(7);
  const report = useMemo(() => buildCapacity(tasks, { days }), [tasks, days]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const active =
    report.days.find((d) => d.key === selectedKey) ??
    report.days.find((d) => d.isToday) ??
    report.days[0];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 400, damping: 32 }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Capacity"
        data-testid="capacity-view"
        className="sheet max-h-[calc(100vh-48px)] w-[620px] max-w-[calc(100vw-32px)] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="sheet-title">Capacity</h2>
            <p className="sheet-subtitle">
              Estimated effort per day against {formatMinutes(report.capacityPerDay)} of focused work.
            </p>
          </div>
          <button type="button" onClick={onClose} className="icon-btn" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="segmented" role="group" aria-label="Range">
            {[7, 14].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setDays(value)}
                aria-pressed={days === value}
                className="segmented-item"
                data-active={days === value}
              >
                {value} days
              </button>
            ))}
          </div>
          <p className="text-[11px] text-[var(--ink-3)]" data-testid="capacity-summary">
            {report.totalTasks === 0
              ? "Nothing scheduled in this window."
              : `${report.totalTasks} open task${report.totalTasks === 1 ? "" : "s"} · ${formatMinutes(report.totalMinutes)}`}
          </p>
        </div>

        {report.overDays > 0 ? (
          <p className="mt-3 flex items-center gap-1.5 rounded-[8px] border border-[#b42318]/30 bg-[#b42318]/5 px-3 py-2 text-[11.5px] text-[#b42318]">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            {report.overDays} day{report.overDays === 1 ? "" : "s"} over capacity
            {report.busiest ? ` - heaviest is ${report.busiest.label} at ${formatMinutes(report.busiest.minutes)}` : ""}.
          </p>
        ) : null}

        <div className="mt-4 flex items-end gap-1.5" role="tablist" aria-label="Days">
          {report.days.map((day) => {
            const isActive = active?.key === day.key;
            // Floor the bar so a light day is still visible.
            const height = day.minutes === 0 ? 3 : Math.max(8, day.load * 84);
            return (
              <button
                key={day.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`${day.label}: ${formatMinutes(day.minutes)}`}
                onClick={() => setSelectedKey(day.key)}
                data-day={day.key}
                data-over={day.overMinutes > 0}
                className="group flex min-w-0 flex-1 flex-col items-center gap-1"
              >
                <span className="text-[10px] tabular-nums text-[var(--ink-3)]">
                  {day.minutes > 0 ? formatMinutes(day.minutes) : ""}
                </span>
                <span className="relative flex h-[88px] w-full items-end justify-center rounded-[6px] bg-[var(--field)]">
                  <span className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-[var(--hairline)]" />
                  {day.minutes > 0 ? (
                    <span
                      className="w-full rounded-[6px] transition-all"
                      style={{
                        height: `${height}px`,
                        background: LEVEL_TINT[day.level],
                        opacity: isActive ? 1 : 0.55,
                      }}
                    />
                  ) : null}
                </span>
                <span
                  className={`text-[10px] ${isActive ? "font-semibold text-[var(--ink)]" : "text-[var(--ink-3)]"}`}
                >
                  {day.weekday}
                </span>
              </button>
            );
          })}
        </div>

        {active ? (
          <div className="mt-4 rounded-[10px] border border-[var(--hairline)]">
            <div className="flex items-center justify-between border-b border-[var(--hairline)] px-3 py-2">
              <span className="text-[11.5px] font-medium text-[var(--ink)]">{active.label}</span>
              <span className="text-[10.5px] text-[var(--ink-3)]">
                {formatMinutes(active.minutes)} / {formatMinutes(report.capacityPerDay)}
              </span>
            </div>
            {active.tasks.length === 0 ? (
              <p className="flex items-center gap-1.5 px-3 py-4 text-[11.5px] text-[var(--ink-3)]">
                <CalendarRange className="h-3.5 w-3.5" />
                Nothing planned.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--hairline)]">
                {active.tasks.map((task) => (
                  <li key={task.id}>
                    <button
                      type="button"
                      onClick={() => onOpenTask(task.id)}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-[var(--hover)]"
                    >
                      <span className="min-w-0 flex-1 truncate text-[12px] text-[var(--ink)]">
                        {task.title}
                      </span>
                      <span className="shrink-0 text-[10.5px] tabular-nums text-[var(--ink-3)]">
                        {task.estMinutes ? task.estMinutes + "m" : "~45m"}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {active.estimatedMinutes > 0 ? (
              <p className="border-t border-[var(--hairline)] px-3 py-1.5 text-[10px] text-[var(--ink-3)]">
                {formatMinutes(active.estimatedMinutes)} is guessed at 45m - add estimates for a truer picture.
              </p>
            ) : null}
          </div>
        ) : null}

        {report.unscheduled.length > 0 ? (
          <p className="mt-3 text-[10.5px] text-[var(--ink-3)]" data-testid="capacity-unscheduled">
            {report.unscheduled.length} open task{report.unscheduled.length === 1 ? "" : "s"} with no date
            ({formatMinutes(report.unscheduledMinutes)}) are not counted here.
          </p>
        ) : null}
      </motion.div>
    </div>
  );
}