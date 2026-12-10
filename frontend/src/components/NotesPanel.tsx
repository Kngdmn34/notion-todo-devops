"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { FileText, Loader2, Plus, Trash2, X } from "lucide-react";
import { BlockEditor } from "@/components/BlockEditor";
import {
  createNote,
  deleteNote,
  fetchNotes,
  updateNote,
  uploadNoteImage,
  type SessionAuth,
} from "@/lib/api";
import {
  notePlainText,
  noteSnippet,
  type Note,
  type NoteBlock,
} from "@/lib/notes";

interface NotesPanelProps {
  workspaceId: string;
  session: SessionAuth;
  onClose: () => void;
  /** Notes live in the API; the hosted preview has no backend. */
  available?: boolean;
}

const AUTOSAVE_MS = 700;

/**
 * Notes: a list on the left, a document on the right.
 *
 * Saving is debounced rather than explicit - documents are usually written in
 * bursts, so a Save button would mostly be a way to lose work.
 */
export function NotesPanel({ workspaceId, session, onClose, available = true }: NotesPanelProps) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const active = notes.find((n) => n.id === activeId) ?? null;

  const load = useCallback(async () => {
    if (!available) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const result = await fetchNotes(workspaceId, session);
    setNotes(result ?? []);
    setLoading(false);
    if (result && result.length > 0 && !activeId) setActiveId(result[0].id);
  }, [workspaceId, session, activeId, available]);

  useEffect(() => {
    void load();
    // Only on mount / workspace change; load() must not re-run on every save.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceId, available]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleCreate = async () => {
    if (!available) return;
    const created = await createNote(
      { workspaceId, title: "Untitled", blocks: [{ id: "b0", type: "paragraph", text: "" }] },
      session
    );
    if (!created) {
      setError("Could not create the note.");
      return;
    }
    setNotes((prev) => [...prev, created]);
    setActiveId(created.id);
  };

  const handleRemove = async (id: string) => {
    const ok = await deleteNote(id, session);
    if (!ok) {
      setError("Could not delete the note.");
      return;
    }
    setNotes((prev) => {
      const next = prev.filter((n) => n.id !== id);
      if (activeId === id) void selectNote(next[0]?.id ?? null);
      return next;
    });
  };

  // Debounced autosave. Saves are keyed by note id so switching notes mid-
  // debounce cannot write one document over another.
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef<{ id: string; patch: Record<string, unknown> } | null>(null);

  const flush = useCallback(async () => {
    const pending = dirty.current;
    if (!pending) return;
    dirty.current = null;
    setSaving(true);
    const saved = await updateNote(pending.id, pending.patch, session);
    setSaving(false);
    if (!saved) {
      setError("Changes could not be saved. Check the backend.");
      return;
    }
    setNotes((prev) =>
      prev.map((n) =>
        n.id === saved.id
          ? { ...n, title: saved.title, icon: saved.icon, blocks: saved.blocks, updatedAt: saved.updatedAt }
          : n
      )
    );
  }, [session]);

  /**
   * Saves anything pending, then switches notes. Without this, changing notes
   * cancels the debounce timer and the last edit is silently dropped.
   */
  const selectNote = useCallback(
    async (id: string | null) => {
      if (saveTimer.current) {
        clearTimeout(saveTimer.current);
        saveTimer.current = null;
      }
      await flush();
      setActiveId(id);
    },
    [flush]
  );

  const queueSave = useCallback(
    (id: string, patch: Record<string, unknown>) => {
      dirty.current = { id, patch: { ...(dirty.current?.id === id ? dirty.current.patch : {}), ...patch } };
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => { void flush(); }, AUTOSAVE_MS);
    },
    [flush]
  );

  // Never lose the last edit when the panel closes or the tab goes away.
  useEffect(() => {
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      void flush();
    };
  }, [flush]);

  const [query, setQuery] = useState("");

  // Search titles and document text: a note is findable by what is inside it,
  // not only by its title.
  const visibleNotes = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return notes;
    return notes.filter(
      (note) =>
        note.title.toLowerCase().includes(needle) ||
        notePlainText(note).toLowerCase().includes(needle)
    );
  }, [notes, query]);

  const patchLocal = (id: string, patch: Partial<Note>) => {
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, ...patch } : n)));
  };

  const handleTitle = (value: string) => {
    if (!active) return;
    patchLocal(active.id, { title: value });
    queueSave(active.id, { title: value });
  };

  const handleBlocks = (blocks: NoteBlock[]) => {
    if (!active) return;
    patchLocal(active.id, { blocks });
    queueSave(active.id, { blocks });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 px-4"
      role="dialog"
      aria-label="Notes"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/*
        No entrance animation on the window itself. A motion component whose
        animation did not start sat at its initial state (opacity 0.001), which
        made the whole panel nearly invisible and swallowed caret placement in
        the editor. The panel opens in its final state; only the backdrop fades.
      */}
      <motion.div
        initial={false}
        className="flex h-[min(680px,calc(100dvh-64px))] w-[900px] max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-[10px] border border-[var(--hairline)] bg-[var(--panel-solid)] shadow-xl sm:flex-row"
      >
        <aside className="flex max-h-[42%] w-full shrink-0 flex-col border-b border-[var(--hairline)] bg-[var(--panel-solid-muted)] sm:max-h-none sm:w-[230px] sm:border-b-0 sm:border-r">
          <div className="flex items-center justify-between px-3 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-3)]">Notes</p>
            <button
              type="button"
              onClick={() => void handleCreate()}
              disabled={!available}
              className="rounded p-1 text-[var(--ink-3)] hover:bg-[var(--hover)] hover:text-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-40"
              title={available ? "New note" : "Notes need the local Docker stack"}
              aria-label="New note"
            >
              <Plus size={14} />
            </button>
          </div>
          <div className="px-1.5 pb-1.5">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search notes"
              aria-label="Search notes"
              className="w-full rounded-md border border-[var(--hairline)] bg-[var(--panel-solid)] px-2 py-1 text-[11.5px] text-[var(--ink)] outline-none placeholder:text-[var(--ink-3)]"
            />
          </div>
          <div className="flex-1 overflow-y-auto px-1.5 pb-2">
            {loading ? (
              <p className="px-2 py-3 text-[11.5px] text-[var(--ink-3)]">Loading…</p>
            ) : notes.length === 0 ? (
              <p className="px-2 py-3 text-[11.5px] leading-5 text-[var(--ink-3)]">
                {available
                  ? "No notes yet. Create one to start writing."
                  : "Notes run on the local stack. Start the Docker demo to write here."}
              </p>
            ) : (
              visibleNotes.map((note) => (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => void selectNote(note.id)}
                  className={`mb-0.5 flex w-full flex-col gap-0.5 rounded-md px-2 py-1.5 text-left ${
                    note.id === activeId ? "bg-[var(--hover)]" : "hover:bg-[var(--hover)]"
                  }`}
                  data-note-id={note.id}
                >
                  <span className="flex items-center gap-1.5 truncate text-[12.5px] font-medium text-[var(--ink)]">
                    <span aria-hidden>{note.icon}</span>
                    <span className="truncate">{note.title || "Untitled"}</span>
                  </span>
                  <span className="truncate pl-[22px] text-[11px] text-[var(--ink-3)]">
                    {noteSnippet(note, 40)}
                  </span>
                </button>
              ))
            )}
          </div>
        </aside>

        <section className="flex min-h-0 min-w-0 flex-1 flex-col">
          <header className="flex items-center justify-between border-b border-[var(--hairline)] px-3 py-2">
            <span className="flex items-center gap-1.5 text-[11px] text-[var(--ink-3)]">
              {saving ? (
                <>
                  <Loader2 size={11} className="animate-spin" /> Saving…
                </>
              ) : (
                <>Saved</>
              )}
            </span>
            <span className="flex items-center gap-0.5">
              {active ? (
                <button
                  type="button"
                  onClick={() => void handleRemove(active.id)}
                  className="rounded p-1.5 text-[var(--ink-3)] hover:bg-[var(--hover)] hover:text-[var(--danger,#d14343)]"
                  title="Delete note"
                  aria-label="Delete note"
                >
                  <Trash2 size={13} />
                </button>
              ) : null}
              <button
                type="button"
                onClick={onClose}
                className="rounded p-1.5 text-[var(--ink-3)] hover:bg-[var(--hover)] hover:text-[var(--ink)]"
                aria-label="Close notes"
              >
                <X size={14} />
              </button>
            </span>
          </header>

          {error ? (
            <p className="border-b border-[var(--hairline)] px-4 py-1.5 text-[11.5px] text-[var(--danger,#d14343)]">
              {error}
            </p>
          ) : null}

          {active ? (
            <>
              <input
                value={active.title}
                onChange={(e) => handleTitle(e.target.value)}
                placeholder="Untitled"
                aria-label="Note title"
                className="mx-4 mt-4 bg-transparent text-[24px] font-bold tracking-[-0.02em] text-[var(--ink)] outline-none placeholder:text-[var(--ink-3)]"
              />
              <div className="mt-2 flex-1 overflow-y-auto px-4 pb-16">
                <BlockEditor
                  blocks={active.blocks.length ? active.blocks : [{ id: "b0", type: "paragraph", text: "" }]}
                  onChange={handleBlocks}
                  onBlur={() => { if (saveTimer.current) clearTimeout(saveTimer.current); void flush(); }}
                  onUploadImage={(file) => uploadNoteImage(workspaceId, active.id, file, session)}
                />
              </div>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 text-[var(--ink-3)]">
              <FileText size={22} />
              <p className="text-[12px]">
                {loading ? "Loading…" : available ? "Select or create a note" : "Notes need the local Docker stack"}
              </p>
              {!loading && available ? (
                <button
                  type="button"
                  onClick={() => void handleCreate()}
                  className="rounded-md border border-[var(--hairline)] px-2.5 py-1 text-[11.5px] hover:bg-[var(--hover)]"
                >
                  New note
                </button>
              ) : null}
            </div>
          )}
        </section>
      </motion.div>
    </div>
  );
}