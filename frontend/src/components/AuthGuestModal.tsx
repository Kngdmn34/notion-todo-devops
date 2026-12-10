"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { ShieldCheck, X } from "lucide-react";
import {
  createRemoteGuestSession,
  loginWithPassword,
  registerAccount,
} from "@/lib/api";
import type { SessionState } from "@/types/todo";

interface AuthGuestModalProps {
  open: boolean;
  onClose: () => void;
  session: SessionState;
  onSessionChange: (next: SessionState) => void;
}

const TABS = ["guest", "login", "register"] as const;

export function AuthGuestModal({
  open,
  onClose,
  session,
  onSessionChange,
}: AuthGuestModalProps) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("guest");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!open) return null;

  const handleGuestContinue = async () => {
    setSubmitting(true);
    setFeedback(null);
    const remote = await createRemoteGuestSession();
    if (remote) {
      onSessionChange(remote);
      setSubmitting(false);
      onClose();
      return;
    }

    onSessionChange({
      mode: "guest",
      id: `guest_local_${Date.now()}`,
      displayName: "Guest Explorer",
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    });
    setSubmitting(false);
    onClose();
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    const res =
      tab === "login"
        ? await loginWithPassword(email, password)
        : await registerAccount(
            displayName || "Workspace User",
            email,
            password
          );

    setSubmitting(false);
    if (res.session) {
      onSessionChange(res.session);
      onClose();
    } else if (res.needsVerification) {
      setFeedback(`${res.error} A verification link was sent to ${email}.`);
    } else {
      setFeedback(res.error || "Unable to sign in right now.");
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
        aria-label="Workspace access"
        className="sheet"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="sheet-title">Workspace access</h2>
            <p className="sheet-subtitle">
              {session.mode === "guest"
                ? "You are browsing in a scoped guest session."
                : `Signed in as ${session.email ?? session.displayName}.`}
            </p>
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

        <div className="segmented mt-4 w-full">
          {TABS.map((t) => {
            const active = tab === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTab(t);
                  setFeedback(null);
                }}
                data-active={active}
                className="segmented-item !h-8 flex-1 justify-center"
              >
                {active ? (
                  <motion.span
                    layoutId="auth-tab-pill"
                    className="segmented-pill"
                    transition={{ type: "spring", stiffness: 500, damping: 38 }}
                  />
                ) : null}
                <span className="relative z-10">
                  {t === "guest" ? "Guest" : t === "login" ? "Sign in" : "Register"}
                </span>
              </button>
            );
          })}
        </div>

        {tab === "guest" ? (
          <div className="mt-4 space-y-3">
            <div className="rounded-[12px] border border-[var(--hairline)] bg-[var(--field)] p-3.5">
              <div className="flex items-center gap-2 text-[12px] font-medium text-[var(--ink)]">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent-glow)]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent)]" />
                </span>
                7-day guest session
              </div>
              <p className="mt-2 text-[11.5px] leading-relaxed text-[var(--ink-2)]">
                Explore, edit tasks, and test optimistic updates right away.
                When the API is running, guest tokens sync with PostgreSQL and
                Redis automatically.
              </p>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={handleGuestContinue}
              className="btn btn-primary !h-9 w-full"
            >
              {submitting ? "Starting session…" : "Continue as guest"}
            </button>
          </div>
        ) : (
          <form onSubmit={handleAuthSubmit} className="mt-4 space-y-3">
            {tab === "register" ? (
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[var(--ink-2)]">
                  Display name
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="input"
                />
              </div>
            ) : null}

            <div>
              <label className="mb-1 block text-[11px] font-medium text-[var(--ink-2)]">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="input"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-[var(--ink-2)]">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="input"
              />
            </div>

            {feedback ? (
              <p className="rounded-[9px] bg-[rgba(255,159,10,0.12)] px-3 py-2 text-[11.5px] leading-relaxed text-[var(--warning)]">
                {feedback}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="btn btn-primary !h-9 w-full"
            >
              {submitting
                ? "Connecting…"
                : tab === "login"
                ? "Sign in"
                : "Create account"}
            </button>
          </form>
        )}
      </motion.div>
    </div>
  );
}
