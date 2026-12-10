"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Calendar,
  Check,
  CornerDownLeft,
  Flag,
  Plus,
  Tag,
  X,
  Zap,
} from "lucide-react";
import {
  addDaysKey,
  formatDueKey,
  parseDueDate,
  parseQuickAdd,
  todayKey,
} from "@/lib/quickAdd";
import type { TaskItem, TaskPriority } from "@/types/todo";
import {
  filterCommands,
  findSlashToken,
  type SlashCommand,
  SlashMenu,
} from "@/components/SlashMenu";

const PRIORITIES: TaskPriority[] = ["low", "medium", "high", "urgent"];

export interface ComposerSubmission {
  title: string;
  priority: TaskPriority;
  dueDate?: string;
  tags: string[];
  /** Next character the caret should land on, relative to the input. */
  caretOffset?: number;
}

interface TaskComposerProps {
  onSubmit: (submission: ComposerSubmission) => void;
  /** Block used at the bottom of the list; block used inline for sub-tasks. */
  variant?: "block" | "inline";
  parentTitle?: string;
  addTargetName?: string;
  focusSignal?: number;
  /** Called when the composer is dismissed, either from the outside or with Escape. */
  onCancel?: () => void;
  autoFocus?: boolean;
  placeholder?: string;
}

function splitExpanded(input: string) {
  const parsed = parseQuickAdd(input);
  return {
    parsed,
    hasTokens: Boolean(parsed.dueDate || parsed.priority || parsed.tags.length),
  };
}

/**
 * Notion-style task input: one line until you focus it, then it expands into a
 * title field plus property row (priority, date, tags) and a `+` affordance that
 * keeps chaining new tasks without leaving the keyboard.
 */
export function TaskComposer({
  onSubmit,
  variant = "block",
  parentTitle,
  addTargetName,
  focusSignal,
  onCancel,
  autoFocus,
  placeholder,
}: TaskComposerProps) {
  const [value, setValue] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [dueDate, setDueDate] = useState<string | undefined>(undefined);
  const [tags, setTags] = useState<string[]>([]);
  const [expanded, setExpanded] = useState(Boolean(autoFocus));
  const [dateOpen, setDateOpen] = useState(false);
  const [tagDraft, setTagDraft] = useState("");
  const [caret, setCaret] = useState(0);
  const [slashIndex, setSlashIndex] = useState(0);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const tagInputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const { parsed, hasTokens } = useMemo(() => splitExpanded(value), [value]);

  const slash = useMemo(() => findSlashToken(value, caret), [value, caret]);

  const commands: SlashCommand[] = useMemo(
    () => [
      {
        id: "due-today",
        label: "Due today",
        hint: "Set the due date to today",
        icon: Calendar,
        keywords: ["date", "today", "due"],
        field: "title",
        shortcut: "T",
        run: () => setDueDate(todayKey()),
      },
      {
        id: "due-tomorrow",
        label: "Due tomorrow",
        hint: "Set the due date to tomorrow",
        icon: Calendar,
        keywords: ["date", "tomorrow", "due"],
        field: "title",
        shortcut: "M",
        run: () => setDueDate(addDaysKey(1)),
      },
      {
        id: "due-next-week",
        label: "Due next week",
        hint: "Push the deadline out seven days",
        icon: Calendar,
        keywords: ["date", "week", "due", "later"],
        field: "title",
        run: () => setDueDate(addDaysKey(7)),
      },
      {
        id: "priority-high",
        label: "High priority",
        hint: "Flag this task as high",
        icon: Flag,
        keywords: ["priority", "high", "flag", "important"],
        field: "title",
        shortcut: "!",
        run: () => setPriority("high"),
      },
      {
        id: "priority-urgent",
        label: "Urgent priority",
        hint: "Top of the pile",
        icon: Zap,
        keywords: ["priority", "urgent", "critical"],
        field: "title",
        run: () => setPriority("urgent"),
      },
      {
        id: "priority-low",
        label: "Low priority",
        hint: "Something for a quiet afternoon",
        icon: Flag,
        keywords: ["priority", "low", "someday"],
        field: "title",
        run: () => setPriority("low"),
      },
      {
        id: "tag",
        label: "Add a tag",
        hint: "Jump straight to the tag field",
        icon: Tag,
        keywords: ["tag", "label", "category"],
        field: "tags",
        shortcut: "#",
        // The run handler is filled in below, where the tag input is in scope.
        run: () => {},
      },
    ],
    []
  );
  const slashMatches = useMemo(
    () => (slash ? filterCommands(commands, slash.query) : []),
    [slash, commands]
  );
  const slashOpen = Boolean(slash) && expanded;

  // Typed tokens win, otherwise the picked chips are used.
  const effectivePriority = parsed.priority ?? priority;
  const effectiveDue = parsed.dueDate ?? dueDate;
  const effectiveTags = tags.length ? tags : parsed.tags;
  const cleanTitle = parsed.title || value.trim();

  useEffect(() => {
    if (!focusSignal) return;
    setExpanded(true);
    inputRef.current?.focus();
  }, [focusSignal]);

  // Highlight resets whenever the typed query changes.
  useEffect(() => setSlashIndex(0), [slash?.query]);

  // A click outside an empty composer collapses it back to one line.
  useEffect(() => {
    if (!expanded) return;
    const onDown = (event: MouseEvent) => {
      if (rootRef.current?.contains(event.target as Node)) return;
      setDateOpen(false);
      if (!value.trim() && !tags.length && !dueDate) setExpanded(false);
    };
    // Deferred: the click that opens an inline composer is still in flight when
    // this listener is attached, and would otherwise close it immediately.
    const timer = window.setTimeout(
      () => document.addEventListener("mousedown", onDown),
      0
    );
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("mousedown", onDown);
    };
  }, [expanded, value, tags.length, dueDate]);

  const resize = () => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  };

  useEffect(resize, [value, expanded]);

  const reset = () => {
    setValue("");
    setPriority("medium");
    setDueDate(undefined);
    setTags([]);
    setTagDraft("");
    requestAnimationFrame(resize);
  };

  const submit = (keepOpen: boolean) => {
    if (!cleanTitle) return;
    onSubmit({
      title: cleanTitle,
      priority: effectivePriority,
      dueDate: effectiveDue,
      tags: effectiveTags,
      caretOffset: hasTokens ? cleanTitle.length : undefined,
    });
    reset();
    if (keepOpen) {
      inputRef.current?.focus();
    } else {
      setExpanded(false);
      inputRef.current?.blur();
    }
  };

  /** Remove the "/query" token the menu was opened from. */
  const clearSlashToken = () => {
    if (!slash) return;
    const next = (value.slice(0, slash.start) + value.slice(caret))
      .replace(/\s{2,}/g, " ")
      .trimEnd();
    setValue(next);
    setCaret(slash.start);
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(slash.start, slash.start);
      resize();
    });
  };

  const runCommand = (command: SlashCommand) => {
    if (command.field === "tags") {
      clearSlashToken();
      requestAnimationFrame(() => tagInputRef.current?.focus());
      return;
    }
    command.run();
    clearSlashToken();
  };

  const addTag = (raw: string) => {
    const tag = raw.trim().replace(/^#/, "").toLowerCase();
    if (!tag) return;
    setTags((prev) => (prev.includes(tag) ? prev : [...prev, tag]));
    setTagDraft("");
  };

  const isInline = variant === "inline";

  return (
    <div
      ref={rootRef}
      className={`task-composer ${expanded ? "is-expanded" : ""} ${
        isInline ? "task-composer--inline" : ""
      }`}
    >
      {isInline && parentTitle ? (
        <span className="task-composer__parent">
          <CornerDownLeft className="h-3 w-3" />
          {parentTitle}
        </span>
      ) : null}

      <div className="task-composer__row">
        <button
          type="button"
          aria-label="Mark complete"
          tabIndex={-1}
          className="task-check task-composer__check"
          onClick={() => {
            setExpanded(true);
            inputRef.current?.focus();
          }}
        >
          {isInline ? <Check className="h-3 w-3 stroke-[2.75]" /> : null}
        </button>

        <textarea
          ref={inputRef}
          rows={1}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setCaret(e.target.selectionStart ?? e.target.value.length);
            setExpanded(true);
          }}
          onClick={(e) => setCaret(e.currentTarget.selectionStart ?? 0)}
          onKeyUp={(e) => setCaret(e.currentTarget.selectionStart ?? 0)}
          onFocus={() => setExpanded(true)}
          onKeyDown={(e) => {
            // The "/" menu owns these keys while it is open.
            if (slashOpen && slashMatches.length > 0) {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSlashIndex((i) => (i + 1) % slashMatches.length);
                return;
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setSlashIndex(
                  (i) => (i - 1 + slashMatches.length) % slashMatches.length
                );
                return;
              }
              if (e.key === "Enter" || e.key === "Tab") {
                e.preventDefault();
                const picked = slashMatches[slashIndex];
                if (picked) runCommand(picked);
                return;
              }
            }
            // "---" is reserved for a divider in Notion; ignore it quietly.
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit(false);
            } else if (e.key === "Escape") {
              if (slashOpen) {
                e.preventDefault();
                clearSlashToken();
                return;
              }
              e.preventDefault();
              if (value.trim()) reset();
              setExpanded(false);
              inputRef.current?.blur();
              onCancel?.();
            }
          }}
          placeholder={
            placeholder ??
            (addTargetName
              ? `Add a task to ${addTargetName}…`
              : "Add a task… try “pay rent tomorrow !high #home”")
          }
          aria-expanded={slashOpen}
          aria-controls={slashOpen ? "task-composer-slash" : undefined}
          className="task-composer__input"
        />

        {expanded ? (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            onClick={() => submit(false)}
            disabled={!cleanTitle}
            className="btn btn-primary !h-8 !px-3"
          >
            Add
          </motion.button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setExpanded(true);
              inputRef.current?.focus();
            }}
            aria-label="New task"
            className="task-composer__ghost"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {slashOpen ? (
        <div id="task-composer-slash">
          <SlashMenu
            commands={slashMatches}
            activeIndex={Math.min(slashIndex, Math.max(slashMatches.length - 1, 0))}
            onHover={setSlashIndex}
            onPick={runCommand}
          />
        </div>
      ) : null}

      {expanded ? (
        <div className="task-composer__props">
          <PriorityPicker value={effectivePriority} onChange={setPriority} />

          <div className="relative">
            <button
              type="button"
              onClick={() => setDateOpen((prev) => !prev)}
              data-active={Boolean(effectiveDue)}
              className="task-prop"
            >
              <Calendar className="h-3 w-3" />
              {effectiveDue ? formatDueKey(effectiveDue) : "Due date"}
            </button>
            {dateOpen ? (
              <div className="task-popover">
                {[
                  { label: "Today", key: () => todayKey() },
                  { label: "Tomorrow", key: () => addDaysKey(1) },
                  { label: "Next week", key: () => addDaysKey(7) },
                ].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    className="task-popover__item"
                    onClick={() => {
                      setDueDate(item.key());
                      setDateOpen(false);
                      inputRef.current?.focus();
                    }}
                  >
                    {item.label}
                  </button>
                ))}
                <div className="task-popover__custom">
                  <input
                    type="date"
                    value={effectiveDue ?? ""}
                    onChange={(e) => {
                      setDueDate(e.target.value || undefined);
                      setDateOpen(false);
                    }}
                  />
                </div>
              </div>
            ) : null}
          </div>

          {effectiveDue ? (
            <button
              type="button"
              onClick={() => setDueDate(undefined)}
              title="Clear date"
              className="task-prop task-prop--clear"
            >
              <X className="h-3 w-3" />
            </button>
          ) : null}

          {effectiveTags.map((tag) => (
            <span key={tag} className="tag task-prop__tag">
              <Tag className="h-2.5 w-2.5" />
              {tag}
              <button
                type="button"
                aria-label={`Remove ${tag}`}
                onClick={() =>
                  setTags((prev) => prev.filter((item) => item !== tag))
                }
                className="task-prop__remove"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </span>
          ))}

          <input
            ref={tagInputRef}
            value={tagDraft}
            onChange={(e) => setTagDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                addTag(tagDraft);
              }
              if (e.key === "Backspace" && !tagDraft) {
                setTags((prev) => prev.slice(0, -1));
              }
            }}
            onBlur={() => addTag(tagDraft)}
            placeholder="Tag"
            className="task-composer__taginput"
          />
        </div>
      ) : null}

      {expanded && value.trim() ? (
        <p className="task-composer__hint">
          <CornerDownLeft className="h-2.5 w-2.5" /> Enter to add
          <span className="opacity-40">·</span>
          Shift + Enter for a new line
          {parsed.dueDate && parseDueDate(parsed.dueDate)
            ? ` · date read from text`
            : null}
        </p>
      ) : null}
    </div>
  );
}

function PriorityPicker({
  value,
  onChange,
}: {
  value: TaskPriority;
  onChange: (priority: TaskPriority) => void;
}) {
  return (
    <div className="task-prop--group" role="group" aria-label="Priority">
      {PRIORITIES.map((item) => (
        <button
          key={item}
          type="button"
          onClick={() => onChange(item)}
          data-active={value === item}
          className={`task-prop task-prop--seg chip chip--${item}`}
        >
          {item}
        </button>
      ))}
    </div>
  );
}

export type { TaskItem };
