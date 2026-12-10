"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Plus, X } from "lucide-react";

interface CreateWorkspaceModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (name: string, icon: string) => Promise<void>;
}

const ICON_CHOICES = [
  "📝",
  "📄",
  "🚀",
  "✅",
  "📌",
  "📅",
  "💡",
  "🎯",
  "📚",
  "🔧",
  "🌟",
  "🗂️",
] as const;

export function CreateWorkspaceModal({
  open,
  onClose,
  onCreate,
}: CreateWorkspaceModalProps) {
  const [name, setName] = useState("");
  const [icon, setIcon] = useState<string>(ICON_CHOICES[0]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const trimmed = name.trim();
  const canSubmit = trimmed.length >= 1 && trimmed.length <= 120 && !submitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      await onCreate(trimmed, icon);
      setName("");
      setIcon(ICON_CHOICES[0]);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create workspace."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 400, damping: 32 }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="New project"
        className="sheet"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="sheet-title">New project</h2>
            <p className="sheet-subtitle">Pick an icon and a name.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="icon-btn"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="mb-1.5 block text-[11px] font-medium text-[var(--ink-2)]">
              Icon
            </label>
            <div className="grid grid-cols-6 gap-1.5">
              {ICON_CHOICES.map((choice) => {
                const active = choice === icon;
                return (
                  <button
                    key={choice}
                    type="button"
                    onClick={() => setIcon(choice)}
                    aria-label={`Icon ${choice}`}
                    aria-pressed={active}
                    className={`flex h-10 items-center justify-center rounded-[9px] text-lg transition-all ${
                      active
                        ? "border border-[var(--accent)] bg-[var(--accent-glow)] shadow-[0_0_0_3px_var(--accent-glow)]"
                        : "border border-[var(--hairline)] bg-[var(--field)] hover:bg-[var(--hover)]"
                    }`}
                  >
                    {choice}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="workspace-name"
              className="mb-1 block text-[11px] font-medium text-[var(--ink-2)]"
            >
              Name
            </label>
            <input
              id="workspace-name"
              type="text"
              required
              maxLength={120}
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My roadmap"
              className="input"
            />
          </div>

          {error ? (
            <p className="rounded-[9px] bg-[rgba(217,58,47,0.1)] px-3 py-2 text-[11.5px] leading-relaxed text-[var(--danger)]">
              {error}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="btn btn-ghost"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="btn btn-primary"
            >
              <Plus className="h-3.5 w-3.5" />
              {submitting ? "Creating…" : "Create"}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
