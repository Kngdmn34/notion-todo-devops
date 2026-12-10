"use client";

import { motion, useReducedMotion } from "framer-motion";

type NofiraMarkProps = {
  /** Outer tile size in pixels. */
  size?: number;
  /** Draw the mark in on mount. */
  animated?: boolean;
  /** Accessible name. Omit when the mark is decorative beside a text label. */
  label?: string;
  /** Native tooltip text. */
  title?: string;
  className?: string;
};

/**
 * Nofira logomark: a calm, continuous N. The diagonal bows like a path,
 * and a small detached dot marks the next thing to do.
 */
export default function NofiraMark({
  size = 28,
  animated = false,
  label,
  title,
  className = "",
}: NofiraMarkProps) {
  const reduce = useReducedMotion();
  const draw = animated && !reduce;
  const glyph = Math.round(size * 0.66);

  const stroke = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2.4,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  const drawProps = (delay: number) =>
    draw
      ? {
          initial: { pathLength: 0, opacity: 0 },
          animate: { pathLength: 1, opacity: 1 },
          transition: { duration: 0.45, delay, ease: "easeOut" as const },
        }
      : { initial: false as const };

  return (
    <span
      className={`brand-mark ${className}`}
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.29),
      }}
      {...(label
        ? { role: "img", "aria-label": label }
        : { "aria-hidden": true })}
      title={title}
    >
      <svg
        width={glyph}
        height={glyph}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden
      >
        <motion.path d="M7.2 18.4V5.6" {...stroke} {...drawProps(0)} />
        <motion.path
          d="M7.2 5.6C7.2 9.8 16.8 14.2 16.8 18.4"
          {...stroke}
          {...drawProps(0.1)}
        />
        <motion.path d="M16.8 18.4V5.6" {...stroke} {...drawProps(0.2)} />
        <motion.circle
          cx="20"
          cy="4.4"
          r="1.35"
          fill="currentColor"
          initial={draw ? { scale: 0, opacity: 0 } : false}
          animate={draw ? { scale: 1, opacity: 1 } : undefined}
          transition={
            draw
              ? { duration: 0.3, delay: 0.32, ease: "backOut" }
              : undefined
          }
          style={{ transformOrigin: "20px 4.4px" }}
        />
      </svg>
    </span>
  );
}
