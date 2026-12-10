"use client";

import { useEffect, useMemo, useRef } from "react";
import {
  Calendar,
  CalendarClock,
  Flag,
  Hash,
  type LucideIcon,
  Sun,
  Zap,
} from "lucide-react";

/** Where a slash command wants the caret to sit once it has run. */
export type SlashField = "title" | "tags" | "due";

export interface SlashCommand {
  id: string;
  label: string;
  /** Small grey text that explains the effect, Notion-style. */
  hint: string;
  icon: LucideIcon;
  /** Extra words the filter should match, e.g. "date deadline". */
  keywords: string[];
  field: SlashField;
  /** Optional keyboard shortcut, shown on the right. */
  shortcut?: string;
  run: () => void;
}

export interface SlashCommandContext {
  setPriority: (value: "low" | "medium" | "high" | "urgent") => void;
  setDue: (key: string) => void;
  openTagEntry: () => void;
}

/** Matches what the user types against the label and the keyword list. */
export function filterCommands(
  commands: SlashCommand[],
  query: string
): SlashCommand[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return commands;
  return commands.filter((command) =>
    [command.label, ...command.keywords].some((word) =>
      word.toLowerCase().includes(needle)
    )
  );
}

/**
 * Detects a trailing slash token in the composer text.
 * Returns the query after "/" and where that token starts in the string.
 * A slash mid-word ("https://...") is not a command trigger.
 */
export function findSlashToken(
  value: string,
  caret: number
): { query: string; start: number } | null {
  const upto = value.slice(0, caret);
  const start = upto.lastIndexOf("/");
  if (start === -1) return null;

  const query = upto.slice(start + 1);
  // A space, or more slashes, means the user is just typing text.
  if (/\s/.test(query) || query.includes("/")) return null;

  // Only a slash at the start of the input or after whitespace opens the menu.
  const before = start === 0 ? "" : upto[start - 1];
  if (before && !/\s/.test(before)) return null;

  return { query, start };
}

/**
 * The Notion-style "/" menu: type "/" in the task input and pick a property
 * (priority, due date, tag) without reaching for the mouse.
 */
export function SlashMenu({
  commands,
  activeIndex,
  onHover,
  onPick,
}: {
  commands: SlashCommand[];
  activeIndex: number;
  onHover: (index: number) => void;
  onPick: (command: SlashCommand) => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);

  // Keep the highlighted row in view while arrowing through a long list.
  useEffect(() => {
    const node = listRef.current?.children[activeIndex] as HTMLElement | undefined;
    node?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  if (commands.length === 0) {
    return (
      <div className="slash-menu" ref={listRef} data-testid="slash-menu">
        <p className="slash-menu__empty">No matching command</p>
      </div>
    );
  }

  return (
    <div className="slash-menu" role="listbox" ref={listRef} data-testid="slash-menu">
      {commands.map((command, index) => {
        const Icon = command.icon;
        return (
          <button
            key={command.id}
            type="button"
            role="option"
            aria-selected={index === activeIndex}
            data-active={index === activeIndex}
            // Pointer hover must not yank the row out from under the click.
            onMouseDown={(event) => event.preventDefault()}
            onMouseEnter={() => onHover(index)}
            onClick={() => onPick(command)}
            className="slash-menu__item"
          >
            <span className="slash-menu__icon">
              <Icon className="h-3.5 w-3.5" />
            </span>
            <span className="slash-menu__body">
              <span className="slash-menu__label">{command.label}</span>
              <span className="slash-menu__hint">{command.hint}</span>
            </span>
            {command.shortcut ? (
              <kbd className="slash-menu__key">{command.shortcut}</kbd>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}