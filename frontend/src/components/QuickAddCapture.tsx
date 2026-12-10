"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { X } from "lucide-react";
import type { TaskPriority } from "@/types/todo";
import { parseQuickAdd } from "@/lib/quickAdd";

interface QuickAddCaptureProps {
  onAddTask: (title: string, priority?: TaskPriority, parentTaskId?: string) => void;
  onClose: () => void;
}

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

const PRIORITY_COLORS: Record<TaskPriority, string> = {
  low: "text-[#7a746e]",
  medium: "text-[#9a6700]",
  high: "text-[#b54708]",
  urgent: "text-[#b42318]",
};

export function QuickAddCapture({
  onAddTask,
  onClose,
}: QuickAddCaptureProps) {
  const [rawTitle, setRawTitle] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [isParsing, setIsParsing] = useState(false);
  const [preview, setPreview] = useState<{
    title: string;
    priority?: TaskPriority;
    tags: string[];
    dueDate?: string;
  } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setRawTitle(e.target.value);
    },
    []
  );

  useEffect(() => {
    if (!rawTitle) {
      setPreview(null);
      return;
    }
    setIsParsing(true);
    const parsed = parseQuickAdd(rawTitle);
    setPreview(parsed);
    setIsParsing(false);
  }, [rawTitle]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        const parsed = preview ?? parseQuickAdd(rawTitle);
        if (!parsed.title.trim()) return;
        onAddTask(parsed.title, parsed.priority);
        setRawTitle("");
        setPreview(null);
        onClose();
      }
    },
    [rawTitle, preview, onAddTask, onClose]
  );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 20 }}
        className="relative w-full max-w-md rounded-2xl border border-[#2a2926] bg-[#0f0f0e] shadow-2xl m-4 flex flex-col"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#2a2926]">
          <h2 className="text-sm font-semibold text-[#fafaf9] tracking-tight uppercase">
            Quick add
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1.5 text-[#7a746e] hover:text-[#fafaf9] transition-colors"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 py-4">
          <label className="block text-[10px] text-[#7a746e] uppercase tracking-wider mb-2">
            Capture a task
          </label>
          <input
            ref={inputRef}
            autoFocus
            value={rawTitle}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            placeholder="Call the dentist tomorrow at 9 !high #health"
            className="w-full rounded-lg border border-[#2a2926] bg-[#141312] px-4 py-3 text-sm text-[#fafaf9] focus:border-[#0f766e] focus:outline-none"
          />

          {isParsing && (
            <p className="mt-2 text-[10px] text-[#7a746e] italic">
              Parsing…
            </p>
          )}

          {preview && preview.title && (
            <div className="mt-3 rounded-lg border border-[#2a2926]/50 bg-[#141312]/50 px-3 py-2 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-sm text-[#fafaf9] truncate">
                  {preview.title}
                </span>
                <span
                  className={`text-[10px] uppercase tracking-wider font-bold rounded px-1.5 py-0.5 ${
                    PRIORITY_COLORS[preview.priority ?? "medium"]
                  }`}
                >
                  {PRIORITY_LABELS[preview.priority ?? "medium"]}
                </span>
              </div>
              {preview.tags.length > 0 && (
                <span className="text-[10px] text-[#0f766e] flex items-center gap-1">
                  <span className="h-3 w-3 rounded-full bg-[#0f766e]/20" />
                  {preview.tags.map((t) => `#${t}`).join("  ")
                  }
                </span>
              )}
              {preview.dueDate && (
                <span className="text-[10px] text-[#7a746e] flex items-center gap-1">
                  <span className="h-3 w-3 rounded-full bg-[#7a746e]/20" />
                  Due {preview.dueDate}
                </span>
              )}
            </div>
          )}

          {!preview || !preview.title ? (
            <div className="mt-2 rounded-lg border border-[#2a2926]/50 bg-[#141312]/50 px-3 py-2">
              <p className="text-[10px] text-[#7a746e] mb-1">
                Try natural language:
              </p>
              <ul className="text-[11px] text-[#a9a9a2] space-y-0.5 list-disc pl-4">
                <li>"Buy groceries !high #errands"</li>
                <li>"Call the dentist tomorrow at 9 #health"</li>
                <li>"Finish the report next Friday !urgent #work"</li>
              </ul>
            </div>
          ) : null}

          <div className="mt-4 flex items-center gap-3">
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="rounded border border-[#2a2926] bg-[#141312] px-3 py-2 text-sm text-[#fafaf9] focus:border-[#0f766e] focus:outline-none"
            >
              {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                if (!rawTitle.trim()) return;
                const parsed = preview ?? parseQuickAdd(rawTitle);
                onAddTask(parsed.title, priority);
                setRawTitle("");
                setPreview(null);
                onClose();
              }}
              disabled={!rawTitle.trim()}
              className={`rounded-lg px-5 py-2.5 text-sm font-semibold text-white transition-colors ${
                rawTitle.trim()
                  ? "bg-[#0f766e] hover:bg-[#0e6e66]"
                  : "bg-[#2a2926] text-[#7a746e] cursor-not-allowed"
              }`}
            >
              Add
            </button>
          </div>

          <p className="mt-3 text-[10px] text-[#7a746e] text-center">
            ⌘N to capture · Enter to add · Esc to close
          </p>
        </div>
      </motion.div>
    </motion.div>
  );
}