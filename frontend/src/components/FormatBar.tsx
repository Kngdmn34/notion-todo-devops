"use client";

import { Bold, Code2, Heading1, Heading2, Pilcrow, Strikethrough, Italic } from "lucide-react";
import type { NoteBlock } from "@/lib/notes";

interface FormatBarProps {
  block: NoteBlock;
  onPatch: (patch: Partial<NoteBlock>) => void;
}

interface ToggleProps {
  active: boolean;
  label: string;
  onToggle: () => void;
  children: React.ReactNode;
}

function Toggle({ active, label, onToggle, children }: ToggleProps) {
  return (
    <button
      type="button"
      // mousedown + preventDefault keeps the caret where it was, which is the
      // whole point of a formatting bar in a contenteditable document.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onToggle}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={`rounded px-1.5 py-1 text-[11px] ${
        active ? "bg-[var(--hover)] text-[var(--ink)]" : "text-[var(--ink-3)] hover:bg-[var(--hover)] hover:text-[var(--ink)]"
      }`}
    >
      {children}
    </button>
  );
}

const SIZES: Array<{ value: NonNullable<NoteBlock["size"]>; label: string }> = [
  { value: "small", label: "Small" },
  { value: "normal", label: "Normal" },
  { value: "large", label: "Large" },
];

/**
 * Formatting controls for the block the caret is in.
 *
 * Emphasis is applied to the whole block rather than to an arbitrary character
 * range: blocks are stored as plain text, so a partial range would have to be
 * encoded as markup - exactly what this data model exists to avoid.
 */
export function FormatBar({ block, onPatch }: FormatBarProps) {
  const isText = block.type !== "divider" && block.type !== "image";
  if (!isText) return null;

  return (
    <div
      className="mt-3 flex flex-wrap items-center gap-0.5 rounded-md border border-[var(--hairline)] bg-[var(--panel-solid-muted)] px-1 py-1"
      data-testid="format-toolbar"
      role="toolbar"
      aria-label="Formatting"
    >
      <Toggle label="Bold" active={Boolean(block.bold)} onToggle={() => onPatch({ bold: !block.bold })}>
        <Bold size={12} />
      </Toggle>
      <Toggle label="Italic" active={Boolean(block.italic)} onToggle={() => onPatch({ italic: !block.italic })}>
        <Italic size={12} />
      </Toggle>
      <Toggle label="Strikethrough" active={Boolean(block.strike)} onToggle={() => onPatch({ strike: !block.strike })}>
        <Strikethrough size={12} />
      </Toggle>
      <Toggle label="Code" active={Boolean(block.code)} onToggle={() => onPatch({ code: !block.code })}>
        <Code2 size={12} />
      </Toggle>

      <span className="mx-1 h-3 w-px bg-[var(--hairline)]" />

      <Toggle
        label="Heading 1"
        active={block.type === "heading" && block.level === 1}
        onToggle={() => onPatch({ type: "heading", level: 1 })}
      >
        <Heading1 size={12} />
      </Toggle>
      <Toggle
        label="Heading 2"
        active={block.type === "heading" && block.level === 2}
        onToggle={() => onPatch({ type: "heading", level: 2 })}
      >
        <Heading2 size={12} />
      </Toggle>
      <Toggle
        label="Paragraph"
        active={block.type === "paragraph"}
        onToggle={() => onPatch({ type: "paragraph", level: undefined })}
      >
        <Pilcrow size={12} />
      </Toggle>

      <span className="mx-1 h-3 w-px bg-[var(--hairline)]" />

      <span className="flex items-center gap-0.5">
        {SIZES.map((size) => (
          <Toggle
            key={size.value}
            label={`Text size ${size.label}`}
            active={(block.size ?? "normal") === size.value}
            onToggle={() => onPatch({ size: size.value })}
          >
            <span className={size.value === "small" ? "text-[10px]" : size.value === "large" ? "text-[13px]" : "text-[11px]"}>
              {size.label}
            </span>
          </Toggle>
        ))}
      </span>
    </div>
  );
}