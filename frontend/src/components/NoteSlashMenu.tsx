"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Heading1,
  Heading2,
  Image as ImageIcon,
  List,
  ListOrdered,
  Minus,
  Quote,
  Smile,
  SquareCheck,
  Type,
  type LucideIcon,
} from "lucide-react";
import type { NoteBlock } from "@/lib/notes";

export interface NoteCommand {
  id: string;
  label: string;
  hint: string;
  icon: LucideIcon;
  keywords: string[];
  /** Replaces the current block, or inserts a new one after it for media. */
  apply: (blockId: string) => void;
}

interface Props {
  query: string;
  commands: NoteCommand[];
  /** Screen position of the caret, so the menu opens next to it. */
  anchor: { top: number; left: number } | null;
  onPick: (command: NoteCommand) => void;
  onClose: () => void;
}

export function filterNoteCommands(commands: NoteCommand[], query: string): NoteCommand[] {
  // Compare with punctuation removed: "To-do" must match "/todo", and "H1" must
  // match "/h1" however it is capitalised or spaced.
  const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
  const needle = normalize(query);
  if (!needle) return commands;
  return commands.filter((c) =>
    [c.label, ...c.keywords].some((w) => normalize(w).includes(needle))
  );
}

/**
 * The "/" menu for a note.
 *
 * Keyboard behaviour deliberately matches the task composer: arrows move,
 * Enter picks, Escape closes, so the gesture is the same everywhere.
 */
export function NoteSlashMenu({ query, commands, anchor, onPick, onClose }: Props) {
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const matches = useMemo(() => filterNoteCommands(commands, query), [commands, query]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((prev) => (prev + 1) % Math.max(matches.length, 1));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((prev) => (prev - 1 + matches.length) % Math.max(matches.length, 1));
      return;
    }
    if (event.key === "Enter") {
      const picked = matches[active];
      if (picked) {
        event.preventDefault();
        onPick(picked);
      }
    }
  };

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [handleKeyDown]);

  if (matches.length === 0) {
    return (
      <div
        className="fixed z-[60] w-[240px] rounded-lg border border-[var(--hairline)] bg-[var(--panel-solid)] px-3 py-2 text-[11.5px] text-[var(--ink-3)] shadow-lg"
        style={{ top: anchor?.top ?? 120, left: anchor?.left ?? 120 }}
        data-testid="note-slash-menu"
      >
        No matching block
      </div>
    );
  }

  return (
    <div
      ref={listRef}
      className="fixed z-[60] max-h-[280px] w-[250px] overflow-y-auto rounded-lg border border-[var(--hairline)] bg-[var(--panel-solid)] p-1 shadow-xl"
      style={{ top: anchor?.top ?? 120, left: anchor?.left ?? 120 }}
      data-testid="note-slash-menu"
      role="listbox"
      aria-label="Insert block"
    >
      <p className="px-2 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--ink-3)]">
        Blocks
      </p>
      {matches.map((command, index) => {
        const Icon = command.icon;
        return (
          <button
            key={command.id}
            type="button"
            role="option"
            aria-selected={index === active}
            onMouseEnter={() => setActive(index)}
            onClick={() => onPick(command)}
            className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left ${
              index === active ? "bg-[var(--hover)]" : ""
            }`}
            data-command={command.id}
          >
            <Icon size={13} className="shrink-0 text-[var(--ink-3)]" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12.5px] text-[var(--ink)]">{command.label}</span>
              <span className="block truncate text-[10.5px] text-[var(--ink-3)]">{command.hint}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

// Small helper so the initial highlight does not need a separate import.
import { useState as useStateSafe } from "react";