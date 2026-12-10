"use client";

import { useEffect, useMemo, useState } from "react";

interface EmojiPickerProps {
  onPick: (emoji: string) => void;
  onClose: () => void;
}

const GROUPS: Array<{ label: string; emojis: string[] }> = [
  {
    label: "Deploy",
    emojis: ["\u{1F680}", "\u{1F6E0}\uFE0F", "\u2699\uFE0F", "\u{1F4E6}", "\u{1F9EA}", "\u{1F433}", "\u{1F6A2}", "\u{1F527}"],
  },
  {
    label: "Status",
    emojis: ["\u2705", "\u274C", "\u26A0\uFE0F", "\u{1F534}", "\u{1F7E1}", "\u{1F7E2}", "\u{1F535}", "\u{1F6A8}"],
  },
  {
    label: "Work",
    emojis: ["\u{1F4CB}", "\u{1F4C5}", "\u{1F4CC}", "\u{1F4DD}", "\u{1F4C8}", "\u{1F4CA}", "\u{1F5C2}\uFE0F", "\u{1F9F0}"],
  },
  {
    label: "People",
    emojis: ["\u{1F468}\u200D\u{1F4BB}", "\u{1F469}\u200D\u{1F4BB}", "\u{1F465}", "\u{1F44D}", "\u{1F44C}", "\u{1F64C}", "\u{1F440}", "\u{1F9D1}\u200D\u{1F4BB}"],
  },
  {
    label: "Ideas",
    emojis: ["\u{1F4A1}", "\u{1F525}", "\u{2B50}", "\u2728", "\u{1F3AF}", "\u{1F9E0}", "\u2764\uFE0F", "\u{1F389}"],
  },
];

const ALL = GROUPS.flatMap((g) => g.emojis);

export function EmojiPicker({ onPick, onClose }: EmojiPickerProps) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  // Emoji names are not shipped, so search matches by group label instead of
  // pretending to support keyword search over characters.
  const groups = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return GROUPS;
    return GROUPS.filter((g) => g.label.toLowerCase().includes(needle));
  }, [query]);

  const flat = groups.flatMap((g) => g.emojis);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (flat.length === 0) return;
      if (event.key === "ArrowRight") {
        event.preventDefault();
        setActive((i) => (i + 1) % flat.length);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        setActive((i) => (i - 1 + flat.length) % flat.length);
      } else if (event.key === "Enter") {
        event.preventDefault();
        const picked = flat[active];
        if (picked) onPick(picked);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [flat, active, onPick, onClose]);

  return (
    <div
      className="fixed z-[60] w-[268px] rounded-lg border border-[var(--hairline)] bg-[var(--panel-solid)] p-1.5 shadow-xl"
      data-testid="emoji-picker"
      role="dialog"
      aria-label="Emoji picker"
    >
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Filter by group"
        aria-label="Filter emoji groups"
        className="mb-1.5 w-full rounded border border-[var(--hairline)] bg-[var(--panel-solid-muted)] px-2 py-1 text-[11.5px] text-[var(--ink)] outline-none"
      />
      {groups.length === 0 ? (
        <p className="px-2 py-3 text-center text-[11.5px] text-[var(--ink-3)]">No groups match</p>
      ) : (
        groups.map((group) => (
          <div key={group.label} className="mb-1">
            <p className="px-1 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-3)]">
              {group.label}
            </p>
            <div className="flex flex-wrap gap-4 p-1">
              {group.emojis.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onPick(emoji)}
                  aria-label={`Emoji ${emoji}`}
                  className="rounded text-[16px] leading-none hover:bg-[var(--hover)]"
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        ))
      )}
      <p className="px-1 pt-1 text-[10px] text-[var(--ink-3)]">
        {ALL.length} emojis \u00B7 Esc closes
      </p>
    </div>
  );
}