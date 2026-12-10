"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Heading1, Heading2, Image as ImageIcon, List, ListOrdered, Minus, Quote, Smile, SquareCheck, Type } from "lucide-react";
import type { NoteBlock } from "@/lib/notes";
import { NoteSlashMenu, type NoteCommand } from "@/components/NoteSlashMenu";
import { FormatBar } from "@/components/FormatBar";
import { useHistory } from "@/lib/useHistory";
import { EmojiPicker } from "@/components/EmojiPicker";
import { createBlock, isEmptyBlock, isTextBlock } from "@/lib/notes";


interface BlockEditorProps {
  blocks: NoteBlock[];
  onChange: (blocks: NoteBlock[]) => void;
  onBlur: () => void;
  /** Uploads an image and resolves to a URL, or null when it fails. */
  onUploadImage?: (file: File) => Promise<string | null>;
}


/**
 * Caret position as an index into the block's plain text.
 *
 * A range inside a contenteditable reports an offset within its *child node*,
 * not within the whole block, so a naive startOffset splits in the wrong place
 * as soon as the element has more than one child.
 */
function caretOffset(el: HTMLElement): number {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return 0;
  const range = sel.getRangeAt(0);
  if (!el.contains(range.startContainer)) return 0;
  const before = range.cloneRange();
  before.selectNodeContents(el);
  before.setEnd(range.startContainer, range.startOffset);
  return before.toString().length;
}

const HEADING_CLASS: Record<number, string> = {
  1: "text-[26px] font-bold leading-tight tracking-[-0.02em]",
  2: "text-[20px] font-semibold leading-snug tracking-[-0.01em]",
  3: "text-[16px] font-semibold leading-snug",
};

/**
 * A contenteditable block editor.
 *
 * Each block is its own editable element rather than one big editable region:
 * that keeps the caret model simple and means the DOM never has to be
 * reconciled against a stored HTML string.
 */
export function BlockEditor({ blocks, onChange, onBlur, onUploadImage }: BlockEditorProps) {
  const refs = useRef(new Map<string, HTMLDivElement>());
  // Editable elements, keyed by block, for the caret-safe text sync below.
  const blockTextSync = useRef(new Map<string, HTMLDivElement>());

  const register = useCallback((id: string, el: HTMLDivElement | null) => {
    if (el) refs.current.set(id, el);
    else refs.current.delete(id);
  }, []);

  const update = useCallback(
    (id: string, patch: Partial<NoteBlock>) => {
      onChange(blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)));
    },
    [blocks, onChange]
  );


  const focusBlock = useCallback((id: string, atStart: boolean) => {
    // Wait for React to commit the new block before moving the caret.
    requestAnimationFrame(() => {
      const el = refs.current.get(id);
      if (!el) return;
      el.focus();
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(atStart);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    });
  }, []);

  const insertAfter = useCallback(
    (id: string, type: NoteBlock["type"] = "paragraph") => {
      const index = blocks.findIndex((b) => b.id === id);
      const fresh = createBlock(type);
      const next = [...blocks];
      next.splice(index + 1, 0, fresh);
      onChange(next);
      focusBlock(fresh.id, true);
    },
    [blocks, onChange, focusBlock]
  );

  /** Backspace at the start of a block: turn a styled block back into text first. */
  const handleBackspaceAtStart = useCallback(
    (block: NoteBlock) => {
      if (block.type !== "paragraph") {
        update(block.id, { type: "paragraph", level: undefined, checked: undefined });
        return true;
      }
      const index = blocks.findIndex((b) => b.id === block.id);
      if (index <= 0) return true;

      const prev = blocks[index - 1];
      // Merge into the previous text block, which is what typing Backspace implies.
      if (prev && isTextBlock(prev.type)) {
        const merged = prev.text + block.text;
        const next = blocks
          .filter((b) => b.id !== block.id)
          .map((b) =>
            b.id === prev.id
              ? { ...b, text: merged }
              : b
          );
        onChange(next);
        requestAnimationFrame(() => {
          const el = refs.current.get(prev.id);
          if (!el) return;
          el.focus();
          const range = document.createRange();
          range.selectNodeContents(el);
          range.collapse(false);
          const sel = window.getSelection();
          sel?.removeAllRanges();
          sel?.addRange(range);
        });
      }
      return true;
    },
    [blocks, onChange, update]
  );


  // ---- slash menu -------------------------------------------------------
  const [slash, setSlash] = useState<{ blockId: string; query: string; anchor: { top: number; left: number } } | null>(null);
  const history = useHistory<NoteBlock[]>(blocks);
  const [uploading, setUploading] = useState(false);
  // Record an undo checkpoint at most once per burst of typing, so Ctrl+Z
  // steps back through edits rather than through individual keystrokes.
  const pushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Undo/redo also replace `blocks`; recording that as a new checkpoint would
  // erase the redo stack, so restores are excluded from history.
  const restoring = useRef(false);
  // Write each block's text into its element only when the DOM disagrees.
  //
  // React must not render the editable text: reconciling it on every keystroke
  // rewrites the text node and drops the caret to the start of the block. This
  // effect runs before paint, so real changes (undo, block conversions, a
  // remote reload) still appear, while plain typing leaves the node and the
  // browser's selection untouched.
  useEffect(() => {
    for (const block of blocks) {
      const el = blockTextSync.current.get(block.id);
      if (!el) continue;
      const want = block.text ?? "";
      if (el.textContent !== want) el.textContent = want;
    }
  }, [blocks]);

  useEffect(() => {
    if (restoring.current) {
      restoring.current = false;
      return;
    }
    if (pushTimer.current) clearTimeout(pushTimer.current);
    pushTimer.current = setTimeout(() => history.push(blocks), 450);
    return () => {
      if (pushTimer.current) clearTimeout(pushTimer.current);
    };
  }, [blocks, history]);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [emojiFor, setEmojiFor] = useState<string | null>(null);

  /**
   * Clears the slash token in a block and keeps the caret there, so the user can
   * type content immediately after choosing a command.
   *
   * `keep` lets a command preserve text the user already typed in that block.
   */
  const replaceBlock = useCallback(
    (blockId: string, patch: Partial<NoteBlock>, keep?: string) => {
      onChange(
        blocks.map((b) =>
          b.id === blockId ? { ...b, text: keep ?? "", ...patch } : b
        )
      );
      focusBlock(blockId, true);
    },
    [blocks, onChange, focusBlock]
  );

  const insertImageAfter = useCallback(
    async (blockId: string, file: File, keep: string) => {
      if (!onUploadImage) return;
      setUploading(true);
      const url = await onUploadImage(file);
      setUploading(false);
      const index = blocks.findIndex((b) => b.id === blockId);
      const image: NoteBlock = { ...createBlock("image"), url: url ?? undefined };
      // Uploading takes time, so rebuild from current state and apply the same
      // cleared text here rather than trusting the snapshot from before.
      const next = blocks.map((b) => (b.id === blockId ? { ...b, text: keep } : b));
      next.splice(index + 1, 0, image);
      onChange(next);
      focusBlock(image.id, false);
    },
    [blocks, onChange, onUploadImage, focusBlock]
  );

  const commands: NoteCommand[] = [
    {
      id: "heading1",
      label: "Heading 1",
      hint: "Big section heading",
      icon: Heading1,
      keywords: ["h1", "title"],
      apply: (id) => replaceBlock(id, { type: "heading", level: 1 }),
    },
    {
      id: "heading2",
      label: "Heading 2",
      hint: "Medium section heading",
      icon: Heading2,
      keywords: ["h2", "subtitle"],
      apply: (id) => replaceBlock(id, { type: "heading", level: 2 }),
    },
    {
      id: "paragraph",
      label: "Text",
      hint: "Plain paragraph",
      icon: Type,
      keywords: ["body", "plain"],
      apply: (id) => replaceBlock(id, { type: "paragraph", level: undefined }),
    },
    {
      id: "bulleted",
      label: "Bulleted list",
      hint: "Simple bullet list",
      icon: List,
      keywords: ["ul", "bullet", "list"],
      apply: (id) => replaceBlock(id, { type: "bulleted" }),
    },
    {
      id: "numbered",
      label: "Numbered list",
      hint: "List with numbering",
      icon: ListOrdered,
      keywords: ["ol", "ordered", "1."],
      apply: (id) => replaceBlock(id, { type: "numbered" }),
    },
    {
      id: "todo",
      label: "To-do",
      hint: "Track a task with a checkbox",
      icon: SquareCheck,
      keywords: ["check", "task"],
      apply: (id) => replaceBlock(id, { type: "todo", checked: false }),
    },
    {
      id: "quote",
      label: "Quote",
      hint: "Capture a quote",
      icon: Quote,
      keywords: ["blockquote"],
      apply: (id) => replaceBlock(id, { type: "quote" }),
    },
    {
      id: "divider",
      label: "Divider",
      hint: "Visually separate sections",
      icon: Minus,
      keywords: ["line", "hr", "rule"],
      apply: (id) => replaceBlock(id, { type: "divider" }),
    },
    {
      id: "emoji",
      label: "Emoji",
      hint: "Insert an emoji",
      icon: Smile,
      keywords: ["icon", "smiley", "reaction"],
      apply: (id) => {
        // Clear only the "/emoji" token; any text typed before it must survive.
        replaceBlock(id, {}, (blocks.find((b) => b.id === id)?.text ?? "").replace(/(?:^|\s)\/\w*$/, ""));
        setSlash(null);
        setEmojiFor(id);
      },
    },
    {
      id: "image",
      label: "Image",
      hint: "Upload a picture",
      icon: ImageIcon,
      keywords: ["photo", "picture", "upload", "file"],
      apply: (id) =>
        openImagePicker(
          id,
          // Remove the slash token itself from whatever the user typed before it.
          (blocks.find((b) => b.id === id)?.text ?? "").replace(/(?:^|\s)\/[\w]*$/, "")
        ),
    },
  ];

  // A hidden input keeps the picker native; the / menu only triggers it.
  const openImagePicker = useCallback(
    (blockId: string, keep: string) => {
      // Drop the "/image" token first, so cancelling the picker does not leave
      // the command text sitting in the document as literal text. "keep" is the
      // text without the token, so the insert below cannot write a stale copy.
      replaceBlock(blockId, {}, keep);
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "image/png,image/jpeg,image/gif,image/webp";
      input.onchange = () => {
        const file = input.files?.[0];
        if (file) void insertImageAfter(blockId, file, keep);
      };
      input.click();
    },
    [insertImageAfter, replaceBlock]
  );

  const closeSlash = useCallback(() => setSlash(null), []);

  const pickCommand = useCallback(
    (command: NoteCommand) => {
      if (!slash) return;
      const blockId = slash.blockId;
      // Close the menu before applying, so its keydown handler cannot steal the
      // focus that the command is about to set on the block.
      setSlash(null);
      command.apply(blockId);
    },
    [slash]

  );

  /**
   * Detects a trailing slash token ("/" or "/head") at the caret and opens the
   * menu. A slash inside a word or URL is not a command trigger.
   */
  const syncSlashMenu = useCallback(
    (block: NoteBlock, el: HTMLDivElement | null) => {
      const text = block.text;
      const match = /(?:^|\s)\/([\w]*)$/.exec(text);
      if (!match || !el) {
        if (slash) setSlash(null);
        return;
      }
      const rect = el.getBoundingClientRect();
      const lineHeight = 28;
      const rows = Math.max(1, Math.ceil((el.clientHeight || lineHeight) / lineHeight));
      setSlash({
        blockId: block.id,
        query: match[1] ?? "",
        anchor: { top: rect.top + Math.min(rows, 6) * lineHeight + 4, left: rect.left + 16 },
      });
    },
    [slash]
  );

  const focusedBlock = focusedId ? blocks.find((b) => b.id === focusedId) ?? null : null;

  /** Applies a formatting patch to the focused block and keeps the caret in it. */
  const patchFocused = useCallback(
    (patch: Partial<NoteBlock>) => {
      if (!focusedId) return;
      update(focusedId, patch);
      focusBlock(focusedId, false);
    },
    [focusedId, update, focusBlock]
  );

  const pickEmoji = useCallback(
    (emoji: string) => {
      const targetId = emojiFor ?? focusedId;
      setEmojiFor(null);
      if (!targetId) return;
      const target = blocks.find((b) => b.id === targetId);
      if (!target) return;
      update(targetId, { text: (target.text ?? "") + emoji });
      // Place the caret after the emoji once React has committed the new text.
      // Nothing currently holds the caret (the picker stole it), so it can be
      // restored synchronously after the commit instead of through a frame.
      setTimeout(() => {
        const el = refs.current.get(targetId);
        if (!el) return;
        el.focus();
        const range = document.createRange();
        range.selectNodeContents(el);
        range.collapse(false);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
      }, 0);
    },
    [emojiFor, focusedId, blocks, update, focusBlock]
  );

  /** Undo/redo restore a whole snapshot; refocusing keeps typing natural. */
  const applySnapshot = useCallback(
    (snapshot: NoteBlock[] | null) => {
      if (!snapshot) return;
      if (pushTimer.current) clearTimeout(pushTimer.current);
      restoring.current = true;
      onChange(snapshot);
      const target = snapshot.find((b) => isTextBlock(b.type));
      if (target) focusBlock(target.id, false);
    },
    [onChange, focusBlock]
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const meta = event.metaKey || event.ctrlKey;
      if (!meta || event.key.toLowerCase() !== "z") return;
      event.preventDefault();
      applySnapshot(history.redo ? (event.shiftKey ? history.redo() : history.undo()) : null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [history, applySnapshot]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>, block: NoteBlock) => {
    // The slash menu owns the keyboard while it is open.
    if (slash) {
      if (["ArrowDown", "ArrowUp", "Enter", "Escape"].includes(event.key)) return;
    }
    const el = refs.current.get(block.id) ?? null;
    const caretAtStart = el ? caretOffset(el) === 0 : false;

    if (event.key === "Enter" && !event.shiftKey) {
      // Enter splits: text after the caret moves to a new block.
      event.preventDefault();
      const caret = el ? caretOffset(el) : block.text.length;
      const before = block.text.slice(0, caret);
      const after = block.text.slice(caret);
      const index = blocks.findIndex((b) => b.id === block.id);
      const fresh = createBlock("paragraph", after);
      const next = blocks.map((b) => (b.id === block.id ? { ...b, text: before } : b));
      next.splice(index + 1, 0, fresh);
      onChange(next);
      focusBlock(fresh.id, true);
      return;
    }

    if (event.key === "Backspace") {
      // Only an *empty* block is removed outright. A block that still has text
      // merges into the previous one when the caret is at its start - including
      // when the caret sits on the element rather than inside its text node.
      if (block.text === "") {
        event.preventDefault();
        handleBackspaceAtStart(block);
        return;
      }
      if (caretAtStart) {
        event.preventDefault();
        handleBackspaceAtStart(block);
      }
    }

    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      const index = blocks.findIndex((b) => b.id === block.id);
      const target = blocks[event.key === "ArrowUp" ? index - 1 : index + 1];
      if (target && isTextBlock(target.type)) {
        event.preventDefault();
        focusBlock(target.id, event.key === "ArrowUp");
      }
    }
  };

  return (
    <div className="note-blocks" data-testid="note-blocks">
      {slash ? (
        <NoteSlashMenu
          query={slash.query}
          commands={commands}
          anchor={slash.anchor}
          onPick={pickCommand}
          onClose={closeSlash}
        />
      ) : null}
      {blocks.map((block) => {
        if (block.type === "divider") {
          return (
            <div key={block.id} className="group relative py-2" data-block-id={block.id}>
              <hr className="border-t border-[var(--hairline)]" />
            </div>
          );
        }

        if (block.type === "image") {
          return (
            <figure key={block.id} className="my-2" data-block-id={block.id}>
              {block.url ? (
                <img
                  src={block.url}
                  alt={block.caption ?? ""}
                  className="max-h-[420px] w-auto max-w-full rounded-[8px] border border-[var(--hairline)] object-contain"
                />
              ) : (
                <div className="rounded-[8px] border border-dashed border-[var(--hairline)] px-3 py-6 text-center text-[11.5px] text-[var(--ink-3)]">
                  Image
                </div>
              )}
              {block.caption ? (
                <figcaption className="mt-1 text-[11px] text-[var(--ink-3)]">{block.caption}</figcaption>
              ) : null}
            </figure>
          );
        }

        // React must not own the editable text node. Reconciling it on every
        // keystroke rewrites the node and drops the caret to the start of the
        // block. The text is written from a layout effect instead, and only when
        // it genuinely differs from what the DOM already shows.

        const common = {
          contentEditable: true,
          suppressContentEditableWarning: true,
          // Filled in after mount by the effect below; see syncText.
          ref: (el: HTMLDivElement | null) => {
            register(block.id, el);
            if (el) blockTextSync.current.set(block.id, el);
            else blockTextSync.current.delete(block.id);
          },
          spellCheck: false,
          "data-block-id": block.id,
          "data-block-type": block.type,
          onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => handleKeyDown(e, block),
          onInput: (e: React.FormEvent<HTMLDivElement>) => {
            const text = e.currentTarget.textContent ?? "";
            update(block.id, { text });
            syncSlashMenu({ ...block, text }, e.currentTarget);
          },
          onPaste: (e: React.ClipboardEvent<HTMLDivElement>) => {
            const text = e.clipboardData.getData("text/plain");
            if (!text.includes("\n")) return;
            e.preventDefault();
            const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);
            if (lines.length === 0) return;
            const index = blocks.findIndex((b) => b.id === block.id);
            const created = lines.map((line, i) =>
              i === 0
                ? { ...block, text: `${block.text}${line}`.trim() }
                : createBlock("paragraph", line.trim())
            );
            const next = [...blocks];
            next.splice(index, 1, ...created);
            onChange(next);
          },
          onFocus: () => setFocusedId(block.id),
          onBlur,
        } as const;

        const headingClass =
          block.type === "heading" ? HEADING_CLASS[block.level ?? 1] : "text-[13.5px] leading-7";

        // Stored formatting is applied as classes, never as raw style strings.
        const emphasisClass = [
          block.bold ? "font-semibold" : "",
          block.italic ? "italic" : "",
          block.strike ? "line-through" : "",
          block.code ? "rounded bg-[var(--field)] px-1 font-mono text-[12.5px]" : "",
        ]
          .filter(Boolean)
          .join(" ");
        const sizeClass =
          block.size === "small"
            ? "text-[12px]"
            : block.size === "large"
              ? "text-[16px]"
              : "";

        if (block.type === "todo") {
          return (
            <div key={block.id} className="flex items-start gap-2 py-0.5" data-block-id={block.id}>
              <input
                type="checkbox"
                checked={Boolean(block.checked)}
                onChange={(e) => update(block.id, { checked: e.target.checked })}
                className="mt-[7px] h-3.5 w-3.5 shrink-0 accent-[var(--accent)]"
                aria-label="Mark complete"
              />
              <div
                {...common}
                className={`min-w-0 flex-1 outline-none leading-7 ${emphasisClass} ${sizeClass} ${
                  block.checked ? "text-[var(--ink-3)] line-through" : "text-[var(--ink)]"
                }`}
              >
                
              </div>
            </div>
          );
        }

        const prefix =
          block.type === "bulleted" ? (
            <span className="select-none pt-[2px] text-[var(--ink-3)]">•</span>
          ) : block.type === "numbered" ? (
            <span className="select-none pt-[2px] text-[11px] tabular-nums text-[var(--ink-3)]">
              {blocks.filter((b) => b.type === "numbered").indexOf(block) + 1}.
            </span>
          ) : block.type === "quote" ? (
            <span className="w-[2px] shrink-0 self-stretch rounded bg-[var(--hairline)]" />
          ) : null;

        return (
          <div key={block.id} className="rt-block flex items-start gap-2 py-0.5" data-block-id={block.id}>
            {prefix}
            <div
              {...common}
              className={`min-w-0 flex-1 outline-none ${headingClass} ${sizeClass || "text-[13.5px] leading-7"} ${emphasisClass} ${
                block.type === "quote" ? "italic text-[var(--ink-2)]" : ""
              } ${block.type === "code" ? "rounded bg-[var(--field)] px-2 py-1 font-mono text-[12.5px]" : ""}`}
            >
              
            </div>
          </div>
        );
      })}

      {focusedBlock ? <FormatBar block={focusedBlock} onPatch={patchFocused} /> : null}

      {emojiFor ? (
        <div className="fixed inset-0 z-50" onMouseDown={() => setEmojiFor(null)}>
          <EmojiPicker onPick={pickEmoji} onClose={() => setEmojiFor(null)} />
        </div>
      ) : null}

      {/* Clicking below the last block gives you somewhere to type. */}
      <div
        className="min-h-[80px] cursor-text"
        onClick={() => {
          const last = blocks[blocks.length - 1];
          if (!last) return;
          if (isEmptyBlock(last)) focusBlock(last.id, false);
          else insertAfter(last.id);
        }}
      />
    </div>
  );
}