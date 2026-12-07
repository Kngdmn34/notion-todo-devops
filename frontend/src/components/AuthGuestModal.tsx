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

const modalOverlayVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1 },
  exit: { opacity: 0 },
} as const;

const modalContentVariants = {
  hidden: { opacity: 0, y: 20, scale: 0.95 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: "spring", stiffness: 400, damping: 26 },
  },
  exit: { opacity: 0, y: 20, scale: 0.95 },
} as const;

const tabVariants = {
  hidden: { opacity: 0, x: -10 },
  visible: { opacity: 1, x: 0 },
} as const;

const buttonVariants = {
  hover: { scale: 1.05 },
  tap: { scale: 0.95 },
} as const;

export function AuthGuestModal({
  open,
  onClose,
  session,
  onSessionChange,
}: AuthGuestModalProps) {
  const [tab, setTab] = useState<"login" | "register" | "guest">("guest");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [registrationPending, setRegistrationPending] = useState(false);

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
    setRegistrationPending(false);

    const res =
      tab === "login"
        ? await loginWithPassword(email, password)
        : await registerAccount(displayName || "Workspace User", email, password);

    setSubmitting(false);
    if (res.session) {
      onSessionChange(res.session);
      onClose();
    } else if (res.needsVerification) {
      // Registration succeeded but email verification is pending.
      setFeedback(`${res.error} A verification link was sent to ${email}.`);
      setRegistrationPending(true);
    } else {
      setFeedback(res.error || "Unable to sign in right now.");
    }
  };

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      exit="exit"
      variants={modalOverlayVariants}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4 backdrop-blur-[1px]"
    >
      <motion.div
        initial="hidden"
        animate="visible"
        exit="exit"
        variants={modalContentVariants}
        className="w-full max-w-md rounded-xl border border-[#e9e9e7] bg-white p-5 shadow-lg"
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#37352f]">
              Workspace Access & Guest Mode
            </h2>
            <p className="mt-0.5 text-xs text-[#787774]">
              Current mode:{" "}
              <span className="font-medium text-[#37352f]">
                {session.mode === "guest" ? "Guest Session" : session.email}
              </span>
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

        <div className="mt-4 flex rounded-md border border-[#e9e9e7] bg-[#fbfbfa] p-0.5 text-xs">
          {(["guest", "login", "register"] as const).map((t) => (
            <motion.button
              key={t}
              whileHover={buttonVariants.hover}
              whileTap={buttonVariants.tap}
              type="button"
              onClick={() => {
                setTab(t);
                setFeedback(null);
              }}
              initial="hidden"
              animate="visible"
              variants={tabVariants}
              className={`flex-1 rounded py-1.5 font-medium capitalize transition-colors ${
                tab === t
                  ? "bg-white text-[#37352f] shadow-2xs"
                  : "text-[#787774] hover:text-[#37352f]"
              }`}
            >
              {t === "guest" ? "Guest Mode" : t === "login" ? "Sign In" : "Register"}
            </motion.button>
          ))}
        </div>

        {tab === "guest" ? (
          <motion.div
            initial="hidden"
            animate="visible"
            variants={modalContentVariants}
            className="mt-4 space-y-3"
          >
            <div className="rounded-lg border border-[#e9e9e7] bg-[#fbfbfa] p-3 text-xs text-[#5f5e5b]">
              <div className="flex items-center gap-2 font-medium text-[#37352f]">
                <ShieldCheck className="h-4 w-4 text-[#2383e2]" />
                <span>7-day scoped Guest Session</span>
              </div>
              <p className="mt-1 leading-relaxed">
                Explore, edit blocks, and test optimistic task updates immediately.
                When the backend API is running on{" "}
                <code className="font-mono text-[11px]">127.0.0.1:4000</code>,
                guest tokens sync with PostgreSQL & Redis.
              </p>
            </div>
            <motion.button
              whileHover={buttonVariants.hover}
              whileTap={buttonVariants.tap}
              type="button"
              disabled={submitting}
              onClick={handleGuestContinue}
              className="w-full rounded-md bg-[#37352f] py-2 text-sm font-medium text-white hover:bg-[#2f2d28] disabled:opacity-60 transition-colors"
            >
              {submitting ? "Starting Guest Session..." : "Continue as Guest"}
            </motion.button>
          </motion.div>
        ) : (
          <motion.form
            initial="hidden"
            animate="visible"
            variants={modalContentVariants}
            onSubmit={handleAuthSubmit}
            className="mt-4 space-y-3"
          >
            {tab === "register" ? (
              <div>
                <label className="block text-xs font-medium text-[#5f5e5b]">
                  Display Name
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="mt-1 w-full rounded-md border border-[#e9e9e7] px-3 py-1.5 text-sm focus:border-[#2383e2] focus:outline-none"
                />
              </div>
            ) : null}

            <div>
              <label className="block text-xs font-medium text-[#5f5e5b]">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 w-full rounded-md border border-[#e9e9e7] px-3 py-1.5 text-sm focus:border-[#2383e2] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5f5e5b]">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 w-full rounded-md border border-[#e9e9e7] px-3 py-1.5 text-sm focus:border-[#2383e2] focus:outline-none"
              />
            </div>

            {feedback ? (
              <p className="rounded-md bg-[#fdecc8]/70 px-3 py-2 text-xs text-[#9a6700]">
                {feedback}
              </p>
            ) : null}

            <motion.button
              whileHover={buttonVariants.hover}
              whileTap={buttonVariants.tap}
              type="submit"
              disabled={submitting}
              className="w-full rounded-md bg-[#37352f] py-2 text-sm font-medium text-white hover:bg-[#2f2d28] disabled:opacity-60 transition-colors"
            >
              {submitting
                ? "Connecting..."
                : tab === "login"
                ? "Sign In"
                : "Create Account"}
            </motion.button>
          </motion.form>
        )}
      </motion.div>
    </motion.div>
  );
}