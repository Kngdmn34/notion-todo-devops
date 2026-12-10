"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import NofiraMark from "@/components/NofiraMark";

const DEPLOYMENT_NOTES = [
  {
    title: "Blue-green releases",
    text: "backend-1 serves traffic while backend-2 stages the next build. Traffic shifts by changing Nginx upstream weights, so a rollback is one command.",
  },
  {
    title: "Two layers of rate limiting",
    text: "Nginx enforces 60 requests/second per IP at the edge. The API adds a Redis-backed limit of 120 requests/minute per user, guest token or IP.",
  },
  {
    title: "Stateful services",
    text: "PostgreSQL keeps tasks and workspaces in a named volume. Redis holds cache entries and shared rate-limit counters across both API replicas.",
  },
  {
    title: "Secrets",
    text: "Database credentials and the JWT secret are loaded from AWS Secrets Manager at boot via DB_SECRET_ARN. Nothing is baked into the image.",
  },
  {
    title: "Observability",
    text: "Prometheus scrapes the API, frontend, Postgres and Redis exporters. Grafana dashboards stay on the private Docker network.",
  },
];

const FEATURES = [
  {
    title: "Capture",
    text: "An inline composer and a ⌘K command palette. Plain words become dated, tagged and prioritized tasks.",
  },
  {
    title: "Smart lists",
    text: "Today, Inbox, Upcoming, Someday, All and High & Urgent, shared across every project.",
  },
  {
    title: "Three views",
    text: "List, Board and Table over the same tasks, with nesting and drag reordering.",
  },
  {
    title: "Focus mode",
    text: "One task fullscreen with an optional timer and a clean done gesture.",
  },
  {
    title: "Calm by default",
    text: "Overdue work is reframed as \"needs a new date\" instead of red shame. Light and dark glass themes.",
  },
];

const STACK: [string, string][] = [
  ["Framework", "Next.js 14 (App Router)"],
  ["Language", "TypeScript (strict)"],
  ["Styling", "Tailwind CSS + CSS variables"],
  ["Animation", "framer-motion"],
  ["Icons", "lucide-react"],
  ["Backend", "Node.js + PostgreSQL + Redis"],
];

function SystemDiagram() {
  return (
    <div className="overflow-x-auto">
      <svg
        role="img"
        aria-labelledby="system-diagram-title system-diagram-desc"
        viewBox="0 0 720 672"
        className="h-auto w-full min-w-[640px]"
      >
        <title id="system-diagram-title">Nofira system design</title>
        <desc id="system-diagram-desc">
          A browser reaches Cloudflare Tunnel, which forwards to Nginx on a single
          Docker host. Nginx serves the Next.js frontend and load-balances the
          Node API across two blue-green replicas. The API reads and writes
          PostgreSQL and Redis. Prometheus scrapes metrics for Grafana, and
          secrets come from AWS Secrets Manager.
        </desc>

        <defs>
          <marker
            id="sd-arrow"
            viewBox="0 0 8 8"
            refX="7"
            refY="4"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L8,4 L0,8 z" fill="var(--ink-3)" />
          </marker>
          <marker
            id="sd-arrow-accent"
            viewBox="0 0 8 8"
            refX="7"
            refY="4"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L8,4 L0,8 z" fill="var(--accent)" />
          </marker>
        </defs>

        {/* Client */}
        <rect
          x="260"
          y="14"
          width="200"
          height="40"
          rx="12"
          fill="var(--raised)"
          stroke="var(--hairline)"
        />
        <text
          x="360"
          y="39"
          textAnchor="middle"
          fontSize="12.5"
          fontWeight="600"
          fill="var(--ink)"
        >
          Browser / web client
        </text>
        <path
          d="M360 54 V74"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.5"
          markerEnd="url(#sd-arrow-accent)"
        />

        {/* Edge */}
        <rect
          x="250"
          y="76"
          width="220"
          height="46"
          rx="12"
          fill="var(--card)"
          stroke="var(--hairline)"
        />
        <text
          x="360"
          y="96"
          textAnchor="middle"
          fontSize="13"
          fontWeight="600"
          fill="var(--ink)"
        >
          Cloudflare Tunnel
        </text>
        <text
          x="360"
          y="112"
          textAnchor="middle"
          fontSize="10.5"
          fill="var(--ink-3)"
        >
          HTTPS · public edge
        </text>
        <path
          d="M360 122 V140"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.5"
          markerEnd="url(#sd-arrow-accent)"
        />

        {/* Docker host */}
        <rect
          x="16"
          y="142"
          width="688"
          height="436"
          rx="18"
          fill="var(--content-bg)"
          stroke="var(--hairline-strong)"
          strokeDasharray="5 5"
        />
        <text x="36" y="168" fontSize="11.5" fontWeight="600" fill="var(--ink-2)">
          Docker host · single server
        </text>
        <text
          x="684"
          y="168"
          textAnchor="end"
          fontSize="10.5"
          fill="var(--ink-3)"
        >
          docker compose
        </text>

        {/* Nginx */}
        <rect
          x="200"
          y="182"
          width="320"
          height="56"
          rx="12"
          fill="var(--raised)"
          stroke="var(--hairline)"
        />
        <text
          x="360"
          y="205"
          textAnchor="middle"
          fontSize="14"
          fontWeight="600"
          fill="var(--ink)"
        >
          Nginx
        </text>
        <text
          x="360"
          y="222"
          textAnchor="middle"
          fontSize="10.5"
          fill="var(--ink-3)"
        >
          port 80 · load balancer · edge rate limit
        </text>

        {/* Traffic split */}
        <path
          d="M360 238 V252"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.5"
        />
        <path
          d="M180 252 H430"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.5"
        />
        <path
          d="M180 252 V280"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.5"
          markerEnd="url(#sd-arrow-accent)"
        />
        <path
          d="M430 252 V305"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.5"
        />
        <path
          d="M430 305 H438"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.5"
          markerEnd="url(#sd-arrow-accent)"
        />
        <path
          d="M430 305 V359"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.5"
        />
        <path
          d="M430 359 H438"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.5"
          markerEnd="url(#sd-arrow-accent)"
        />

        {/* Frontend */}
        <rect
          x="70"
          y="282"
          width="220"
          height="56"
          rx="12"
          fill="var(--card)"
          stroke="var(--hairline)"
        />
        <text
          x="180"
          y="305"
          textAnchor="middle"
          fontSize="13.5"
          fontWeight="600"
          fill="var(--ink)"
        >
          Next.js frontend
        </text>
        <text
          x="180"
          y="322"
          textAnchor="middle"
          fontSize="10.5"
          fill="var(--ink-3)"
        >
          port 3000 · UI + landing
        </text>

        {/* API replicas */}
        <rect
          x="440"
          y="282"
          width="200"
          height="46"
          rx="12"
          fill="var(--card)"
          stroke="var(--hairline)"
        />
        <circle cx="456" cy="299" r="3" fill="var(--accent)" />
        <text x="468" y="299" fontSize="12" fontWeight="600" fill="var(--ink)">
          backend-1 · blue
        </text>
        <text x="456" y="315" fontSize="10" fill="var(--ink-3)">
          Node API · :4000 · stable
        </text>

        <rect
          x="440"
          y="336"
          width="200"
          height="46"
          rx="12"
          fill="var(--card)"
          stroke="var(--hairline)"
        />
        <circle cx="456" cy="353" r="3" fill="var(--ink-3)" />
        <text x="468" y="353" fontSize="12" fontWeight="600" fill="var(--ink)">
          backend-2 · green
        </text>
        <text x="456" y="369" fontSize="10" fill="var(--ink-3)">
          staging · weight 0
        </text>

        {/* Data */}
        <path
          d="M540 382 V400"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.5"
        />
        <path
          d="M195 400 H525"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.5"
        />
        <path
          d="M195 400 V418"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.5"
          markerEnd="url(#sd-arrow-accent)"
        />
        <path
          d="M525 400 V418"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.5"
          markerEnd="url(#sd-arrow-accent)"
        />

        <rect
          x="90"
          y="420"
          width="210"
          height="56"
          rx="12"
          fill="var(--card)"
          stroke="var(--hairline)"
        />
        <text
          x="195"
          y="443"
          textAnchor="middle"
          fontSize="13"
          fontWeight="600"
          fill="var(--ink)"
        >
          PostgreSQL 17
        </text>
        <text
          x="195"
          y="459"
          textAnchor="middle"
          fontSize="10.5"
          fill="var(--ink-3)"
        >
          pgdata volume · persistence
        </text>

        <rect
          x="420"
          y="420"
          width="210"
          height="56"
          rx="12"
          fill="var(--card)"
          stroke="var(--hairline)"
        />
        <text
          x="525"
          y="443"
          textAnchor="middle"
          fontSize="13"
          fontWeight="600"
          fill="var(--ink)"
        >
          Redis 7
        </text>
        <text
          x="525"
          y="459"
          textAnchor="middle"
          fontSize="10.5"
          fill="var(--ink-3)"
        >
          cache · shared rate limits
        </text>

        {/* Observability */}
        <rect
          x="90"
          y="500"
          width="210"
          height="46"
          rx="12"
          fill="var(--card)"
          stroke="var(--hairline)"
        />
        <text
          x="195"
          y="520"
          textAnchor="middle"
          fontSize="12.5"
          fontWeight="600"
          fill="var(--ink)"
        >
          Prometheus
        </text>
        <text
          x="195"
          y="536"
          textAnchor="middle"
          fontSize="10.5"
          fill="var(--ink-3)"
        >
          scrapes /metrics
        </text>

        <rect
          x="420"
          y="500"
          width="210"
          height="46"
          rx="12"
          fill="var(--card)"
          stroke="var(--hairline)"
        />
        <text
          x="525"
          y="520"
          textAnchor="middle"
          fontSize="12.5"
          fontWeight="600"
          fill="var(--ink)"
        >
          Grafana
        </text>
        <text
          x="525"
          y="536"
          textAnchor="middle"
          fontSize="10.5"
          fill="var(--ink-3)"
        >
          dashboards · internal
        </text>

        <path
          d="M300 523 H418"
          fill="none"
          stroke="var(--ink-3)"
          strokeWidth="1.2"
          strokeDasharray="4 4"
          markerEnd="url(#sd-arrow)"
        />
        <text
          x="360"
          y="515"
          textAnchor="middle"
          fontSize="9.5"
          fill="var(--ink-3)"
        >
          queries
        </text>

        {/* AWS */}
        <rect
          x="240"
          y="604"
          width="240"
          height="54"
          rx="12"
          fill="var(--card)"
          stroke="var(--hairline)"
          strokeDasharray="5 4"
        />
        <text
          x="360"
          y="626"
          textAnchor="middle"
          fontSize="12.5"
          fontWeight="600"
          fill="var(--ink)"
        >
          AWS Secrets Manager
        </text>
        <text
          x="360"
          y="642"
          textAnchor="middle"
          fontSize="10.5"
          fill="var(--ink-3)"
        >
          DB creds + JWT secret
        </text>
        <path
          d="M640 305 H666 V631 H482"
          fill="none"
          stroke="var(--ink-3)"
          strokeWidth="1.2"
          strokeDasharray="4 4"
          markerEnd="url(#sd-arrow)"
        />
      </svg>
    </div>
  );
}

export default function TechnicalPage() {
  return (
    <div
      className="min-h-dvh text-[var(--ink)]"
      style={{ background: "var(--canvas)", backgroundAttachment: "fixed" }}
    >
      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b border-[var(--hairline)] bg-[var(--window-bg)] backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between gap-4 px-5 sm:px-8">
          <Link
            href="/welcome"
            className="flex items-center gap-2.5"
            aria-label="Nofira home"
          >
            <NofiraMark size={28} animated />
            <span className="text-[15px] font-semibold tracking-tight text-[var(--ink)]">
              Nofira
            </span>
          </Link>
          <nav className="hidden items-center gap-7 text-[13px] font-medium text-[var(--ink-2)] md:flex">
            <Link
              href="/welcome"
              className="transition-colors hover:text-[var(--ink)]"
            >
              Welcome
            </Link>
            <Link href="/welcome/technical" className="text-[var(--ink)]">
              Technical
            </Link>
          </nav>
          <Link href="/" className="btn btn-primary">
            Open app
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[820px] px-5 py-12 sm:px-8 md:py-16">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-8"
        >
          <div>
            <Link
              href="/welcome"
              className="inline-flex items-center gap-2 text-[12.5px] font-medium text-[var(--ink-2)] transition-colors hover:text-[var(--ink)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to welcome
            </Link>
            <h1 className="mt-5 text-[28px] font-semibold tracking-[-0.02em] text-[var(--ink)] sm:text-[32px]">
              How it is built
            </h1>
            <p className="mt-3 max-w-[34rem] text-[14px] leading-relaxed text-[var(--ink-2)]">
              A quick look at the stack and architecture behind Nofira — a
              local-first, individual-mode task workspace.
            </p>
          </div>

          {/* Stack */}
          <section className="panel p-6">
            <h2 className="text-[13px] font-semibold text-[var(--ink)]">
              Stack
            </h2>
            <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {STACK.map(([label, value]) => (
                <div key={label} className="flex flex-col gap-0.5">
                  <dt className="text-[11px] font-medium text-[var(--ink-3)]">
                    {label}
                  </dt>
                  <dd className="text-[13px] text-[var(--ink)]">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          {/* System design */}
          <section className="panel p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[13px] font-semibold text-[var(--ink)]">
                System design
              </h2>
              <span className="text-[11px] text-[var(--ink-3)]">
                single-server Docker Compose
              </span>
            </div>
            <p className="mt-2 max-w-[38rem] text-[12.5px] leading-relaxed text-[var(--ink-2)]">
              Nginx is the load balancer in front of the Next.js app and two
              blue-green API replicas. Everything below runs on one Docker host,
              with AWS Secrets Manager supplying credentials at boot.
            </p>

            <div className="mt-5">
              <SystemDiagram />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-[var(--ink-3)]">
              <span className="inline-flex items-center gap-2">
                <span className="h-[2px] w-6 rounded-full bg-[var(--accent)]" />
                request path
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="w-6 border-t-2 border-dashed border-[var(--ink-3)]" />
                secret lookup
              </span>
            </div>

            <div className="mt-6 grid gap-x-6 gap-y-4 border-t border-[var(--hairline)] pt-5 sm:grid-cols-2">
              {DEPLOYMENT_NOTES.map((note) => (
                <div key={note.title}>
                  <h3 className="text-[12.5px] font-semibold text-[var(--ink)]">
                    {note.title}
                  </h3>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--ink-3)]">
                    {note.text}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Features */}
          <section className="panel p-6">
            <h2 className="text-[13px] font-semibold text-[var(--ink)]">
              Features
            </h2>
            <ul className="mt-4 space-y-3">
              {FEATURES.map((feature) => (
                <li
                  key={feature.title}
                  className="flex items-start gap-2.5 text-[13px] leading-relaxed text-[var(--ink-2)]"
                >
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" />
                  <span>
                    <strong className="font-semibold text-[var(--ink)]">
                      {feature.title}.
                    </strong>{" "}
                    {feature.text}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </motion.div>
      </main>

      <footer className="border-t border-[var(--hairline)] bg-[var(--window-bg)]">
        <div className="mx-auto flex max-w-[1120px] items-center justify-between px-5 py-6 text-[12px] text-[var(--ink-3)] sm:px-8">
          <span>Nofira · A calmer place to keep what you have to do.</span>
          <Link
            href="/welcome"
            className="transition-colors hover:text-[var(--ink)]"
          >
            Welcome
          </Link>
        </div>
      </footer>
    </div>
  );
}
