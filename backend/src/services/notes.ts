import { z } from 'zod';

/**
 * Block model for notes.
 *
 * This is a whitelist, not a parser. Anything the renderer does not know how
 * to draw is rejected at the API boundary, so a stored note can never carry
 * markup the client would have to sanitize.
 */

export const BLOCK_TYPES = [
  'paragraph',
  'heading',
  'bulleted',
  'numbered',
  'todo',
  'quote',
  'code',
  'divider',
  'image',
] as const;

export type BlockType = (typeof BLOCK_TYPES)[number];

export interface NoteBlock {
  id: string;
  type: BlockType;
  /** Plain text. Never HTML - the renderer renders it as a text node. */
  text: string;
  /** Heading level 1-3. */
  level?: 1 | 2 | 3;
  /** Checkbox state for todo blocks. */
  checked?: boolean;
  /** Image source URL (uploaded asset), for image blocks. */
  url?: string;
  /** Optional caption under an image. */
  caption?: string;
  /** Semantic size; raw pixel sizes are intentionally not accepted. */
  size?: 'small' | 'normal' | 'large';
  bold?: boolean;
  italic?: boolean;
  strike?: boolean;
  code?: boolean;
}

const MAX_BLOCKS = 2000;
const MAX_TEXT = 20000;

const blockSchema = z
  .object({
    id: z.string().trim().min(1).max(64),
    type: z.enum(BLOCK_TYPES),
    // Text is stored verbatim; length is the only constraint.
    text: z.string().max(MAX_TEXT).default(''),
    level: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
    checked: z.boolean().optional(),
    size: z.enum(['small', 'normal', 'large']).optional(),
    bold: z.boolean().optional(),
    italic: z.boolean().optional(),
    strike: z.boolean().optional(),
    code: z.boolean().optional(),
    url: z.string().max(2048).optional(),
    caption: z.string().max(500).optional(),
  })
  .strip();

export const blocksSchema = z.array(blockSchema).max(MAX_BLOCKS);

export const createNoteSchema = z.object({
  workspaceId: z.string().uuid().optional(),
  title: z.string().max(240).optional(),
  icon: z.string().max(16).optional(),
  parentNoteId: z.string().uuid().nullable().optional(),
  blocks: blocksSchema.optional(),
});

export const updateNoteSchema = z.object({
  title: z.string().max(240).optional(),
  icon: z.string().max(16).optional(),
  blocks: blocksSchema.optional(),
  isArchived: z.boolean().optional(),
  position: z.number().int().min(0).optional(),
});

/**
 * Only http(s) and same-origin relative URLs may be rendered as an image src.
 * A `javascript:` or `data:` URL in an <img> is an execution vector, so it is
 * dropped here rather than trusted by the renderer.
 */
export function isSafeImageUrl(url: string): boolean {
  const value = url.trim();
  if (!value) return false;
  if (value.startsWith('/')) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}