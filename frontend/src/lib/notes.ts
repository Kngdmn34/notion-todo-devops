export type BlockType =
  | "paragraph"
  | "heading"
  | "bulleted"
  | "numbered"
  | "todo"
  | "quote"
  | "code"
  | "divider"
  | "image";

export interface NoteBlock {
  id: string;
  type: BlockType;
  text: string;
  level?: 1 | 2 | 3;
  checked?: boolean;
  url?: string;
  caption?: string;
  /** Semantic size, stored instead of a raw px value so documents stay readable. */
  size?: "small" | "normal" | "large";
  /** Inline emphasis for the whole block. Deliberately not a font family. */
  bold?: boolean;
  italic?: boolean;
  strike?: boolean;
  /** True when the text is a code/monospace block. */
  code?: boolean;
}

export interface Note {
  id: string;
  workspaceId: string;
  parentNoteId: string | null;
  title: string;
  icon: string;
  blocks: NoteBlock[];
  isArchived: boolean;
  position: number;
  createdAt: string;
  updatedAt: string;
}

const ELLIPSIS = "\u2026";

let counter = 0;

/** Ids only need to be unique within a note; crypto.randomUUID is not always available. */
export function newBlockId(): string {
  counter += 1;
  return "b" + Date.now().toString(36) + counter.toString(36);
}

export function createBlock(type: BlockType = "paragraph", text = ""): NoteBlock {
  return { id: newBlockId(), type, text };
}

/** Blocks that render as plain text inside a contenteditable field. */
export function isTextBlock(type: BlockType): boolean {
  return type !== "divider" && type !== "image";
}

/** A block that holds no content and can be removed on Backspace. */
export function isEmptyBlock(block: NoteBlock): boolean {
  return isTextBlock(block.type) && block.text.trim() === "";
}

/** Drop an empty block but never leave the note with none to type into. */
export function normalizeBlocks(blocks: NoteBlock[]): NoteBlock[] {
  if (blocks.length === 0) return [createBlock()];
  return blocks;
}

/** Plain text of a note, used for search and list previews. */
export function notePlainText(note: Note): string {
  return note.blocks
    .map((b) => (b.type === "image" ? b.caption ?? "" : b.text))
    .filter(Boolean)
    .join(" ");
}

/** A short snippet shown in the note list. */
export function noteSnippet(note: Note, max = 90): string {
  const text = notePlainText(note).replace(/\s+/g, " ").trim();
  if (!text) return "Empty note";
  return text.length > max ? text.slice(0, max).trimEnd() + ELLIPSIS : text;
}