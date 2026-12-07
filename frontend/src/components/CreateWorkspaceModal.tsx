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

const overlayVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1 },
  exit: { opacity: 0 },
} as const;

const contentVariants = {
  hidden: { opacity: 0, y: 20, scale: 0.95 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: "spring", stiffness: 400, damping: 26 },
  },
  exit: { opacity: 0, y: 20, scale: 0.95 },
} as const;

const buttonVariants = {
  hover: { scale: 1.05 },
  tap: { scale: 0.95 },
} as const;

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
      setError(err instanceof Error ? err.message : "Could not create workspace.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      exit="exit"
      variants={overlayVariants}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4 backdrop-blur-[1px]"
    >
      <motion.div
        initial="hidden"
        animate="visible"
        exit="exit"
        variants={contentVariants}
        className="w-full max-w-md rounded-xl border border-[#e9e9e7] bg-white p-5 shadow-lg"
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#37352f]">
              New Workspace
            </h2>
            <p className="mt-0.5 text-xs text-[#787774]">
              Pick an icon and a name. The slug is derived from the name.
            </p>
          </div>
          <motion.button
            whileHover={buttonVariants.hover}
            whileTap={buttonVariants.tap}
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[#787774] hover:bg-[#efefed] transition-colors"
          >
            <X className="h-4 w-4" />
          </motion.button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#5f5e5b]">
              Icon
            </label>
            <div className="mt-1.5 grid grid-cols-6 gap-1.5">
              {ICON_CHOICES.map((choice) => {
                const active = choice === icon;
                return (
                  <motion.button
                    key={choice}
                    whileHover={buttonVariants.hover}
                    whileTap={buttonVariants.tap}
                    type="button"
                    onClick={() => setIcon(choice)}
                    aria-label={`Icon ${choice}`}
                    className={`flex h-9 items-center justify-center rounded-md border text-lg transition-colors ${
                      active
                        ? "border-[#2383e2] bg-[#2383e2]/10"
                        : "border-[#e9e9e7] bg-white hover:bg-[#fbfbfa]"
                    }`}
                  >
                    {choice}
                  </motion.button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="workspace-name"
              className="block text-xs font-medium text-[#5f5e5b]"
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
              className="mt-1 w-full rounded-md border border-[#e9e9e7] px-3 py-1.5 text-sm text-[#37352f] focus:border-[#2383e2] focus:outline-none"
            />
          </div>

          {error ? (
            <p className="rounded-md bg-[#ffe2dd]/70 px-3 py-2 text-xs text-[#b42318]">
              {error}
            </p>
          ) : null}

          <div className="flex justify-end gap-2">
            <motion.button
              whileHover={buttonVariants.hover}
              whileTap={buttonVariants.tap}
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-md px-3 py-1.5 text-xs text-[#787774] hover:bg-[#efefed] disabled:opacity-60 transition-colors"
            >
              Cancel
            </motion.button>
            <motion.button
              whileHover={buttonVariants.hover}
              whileTap={buttonVariants.tap}
              type="submit"
              disabled={!canSubmit}
              className="flex items-center gap-1.5 rounded-md bg-[#37352f] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#2f2d28] disabled:opacity-60 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              {submitting ? "Creating..." : "Create"}
            </motion.button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
