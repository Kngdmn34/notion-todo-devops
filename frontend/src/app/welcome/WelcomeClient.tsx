"use client";

import Link from "next/link";
import {
  motion,
  useInView,
  useReducedMotion,
  type Variants,
} from "framer-motion";
import {
  ArrowRight,
  CalendarCheck,
  CalendarDays,
  Check,
  Columns3,
  Command,
  Download,
  ExternalLink,
  HardDrive,
  Hash,
  Inbox,
  Layers,
  ListTodo,
  Maximize2,
  Moon,
  Plus,
  Sun,
  Table2,
  Terminal,
  Timer,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import NofiraMark from "@/components/NofiraMark";

/* ------------------------------------------------------------------ */
/*  Motion                                                             */
/* ------------------------------------------------------------------ */

const ease = [0.22, 1, 0.36, 1] as const;

const heroContainer: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.07, delayChildren: 0.04 } },
};

const heroItem: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease } },
};

function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-70px" }}
      transition={{ duration: 0.5, delay, ease }}
    >
      {children}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/*  Small blocks                                                       */
/* ------------------------------------------------------------------ */

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[12px] font-medium tracking-[0.01em] text-[var(--ink-3)]">
      {children}
    </p>
  );
}

function SectionHeading({
  eyebrow,
  title,
  text,
}: {
  eyebrow: string;
  title: string;
  text: string;
}) {
  return (
    <div className="max-w-[38rem]">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="mt-3 text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] text-[var(--ink)] sm:text-[34px]">
        {title}
      </h2>
      <p className="mt-4 text-[15px] leading-7 text-[var(--ink-2)]">{text}</p>
    </div>
  );
}

function Keycap({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.kbd
      whileHover={reduce ? undefined : { y: -1.5 }}
      transition={{ duration: 0.16, ease: "easeOut" }}
      className="inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-[6px] border border-[var(--hairline)] bg-[var(--field)] px-1.5 font-sans text-[11px] font-medium text-[var(--ink-2)]"
    >
      {children}
    </motion.kbd>
  );
}

/* ------------------------------------------------------------------ */
/*  Product preview                                                    */
/* ------------------------------------------------------------------ */

const PREVIEW_NAV: {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  count?: number;
  active?: boolean;
}[] = [
  { label: "Today", icon: CalendarCheck, count: 6, active: true },
  { label: "Inbox", icon: Inbox, count: 3 },
  { label: "Upcoming", icon: CalendarDays, count: 4 },
  { label: "Someday", icon: Moon },
  { label: "All tasks", icon: Layers, count: 12 },
];

const PREVIEW_TASKS = [
  {
    title: "Ship onboarding email",
    priority: "high" as const,
    due: "Today",
    selected: true,
  },
  { title: "Review Q3 metrics", priority: "medium" as const, due: "Today" },
  { title: "Call the dentist", priority: "low" as const, due: "Overdue" },
];

function AppPreview() {
  const reduce = useReducedMotion();
  return (
    <div
      role="img"
      aria-label="Nofira app preview showing the Today view with tasks"
      className="relative flex h-[420px] overflow-hidden rounded-[16px] border border-[var(--window-border)] shadow-[var(--window-shadow)]"
      style={{
        background: "var(--window-bg)",
        backdropFilter: "blur(36px) saturate(170%)",
        WebkitBackdropFilter: "blur(36px) saturate(170%)",
      }}
    >
      <aside className="sidebar hidden w-[168px] shrink-0 sm:flex">
        <div className="flex h-14 items-center gap-2 px-3">
          <NofiraMark size={24} />
          <span className="text-[13px] font-semibold tracking-tight text-[var(--ink)]">
            Nofira
          </span>
        </div>
        <nav className="flex-1 space-y-0.5 px-2 pt-1">
          {PREVIEW_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} data-active={item.active} className="nav-item">
                <span className="flex items-center gap-2">
                  <Icon
                    className={`h-4 w-4 ${
                      item.active ? "text-[var(--accent)]" : "text-[var(--ink-3)]"
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                {item.count ? (
                  <span className="text-[11px] tabular-nums text-[var(--ink-3)]">
                    {item.count}
                  </span>
                ) : null}
              </div>
            );
          })}
        </nav>
        <div className="flex items-center gap-2 px-3 py-3">
          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--field)] text-[10px] font-semibold text-[var(--ink-2)]">
            Y
          </div>
          <span className="text-[11px] text-[var(--ink-3)]">Local profile</span>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="toolbar">
          <div className="flex items-baseline gap-2">
            <span className="text-[13px] font-semibold tracking-tight text-[var(--ink)]">
              Today
            </span>
            <span className="text-[11px] text-[var(--ink-3)]">Wed 10 Dec</span>
          </div>
          <div className="segmented hidden sm:inline-flex" aria-hidden>
            <span className="segmented-item" data-active="true">
              <span className="segmented-pill" />
              <span className="relative z-10 flex items-center gap-1.5">
                <ListTodo className="h-3.5 w-3.5" />
                List
              </span>
            </span>
            <span className="segmented-item">
              <Columns3 className="h-3.5 w-3.5" />
            </span>
            <span className="segmented-item">
              <Table2 className="h-3.5 w-3.5" />
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-hidden px-4 py-4">
          <p className="mb-3 text-[11px] text-[var(--ink-3)]">6 tasks · 2 overdue</p>
          <motion.div
            className="space-y-2"
            initial={reduce ? false : "hidden"}
            animate="visible"
            variants={{
              hidden: {},
              visible: { transition: { staggerChildren: 0.08, delayChildren: 0.35 } },
            }}
          >
            {PREVIEW_TASKS.map((task) => (
              <motion.div
                key={task.title}
                data-selected={task.selected}
                variants={{
                  hidden: { opacity: 0, x: -8 },
                  visible: { opacity: 1, x: 0, transition: { duration: 0.35, ease: "easeOut" } },
                }}
                className="task-card px-3 py-2.5"
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border border-[var(--check-border)]"
                    aria-hidden
                  >
                    {task.due === "Overdue" ? (
                      <Check className="h-2.5 w-2.5 text-[var(--ink-3)]" />
                    ) : null}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-medium text-[var(--ink)]">
                      {task.title}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span className={`chip chip--${task.priority}`}>{task.priority}</span>
                      <span
                        className={`inline-flex items-center gap-1 text-[10.5px] ${
                          task.due === "Overdue" ? "text-[var(--warning)]" : "text-[var(--ink-3)]"
                        }`}
                      >
                        <CalendarDays className="h-3 w-3" />
                        {task.due === "Overdue" ? "Needs a new date" : task.due}
                      </span>
                    </div>
                  </div>
                  <Maximize2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--ink-3)]" />
                </div>
              </motion.div>
            ))}
          </motion.div>

          <div className="mt-2.5 flex items-center gap-2 rounded-[12px] border border-[var(--hairline)] bg-[var(--card)] px-3 py-2.5">
            <Plus className="h-4 w-4 shrink-0 text-[var(--ink-3)]" />
            <span className="flex-1 truncate text-[12px] text-[var(--ink-3)]">
              Add a task in plain words
            </span>
            <span className="hidden items-center gap-1 text-[10px] text-[var(--ink-3)] sm:inline-flex">
              <Keycap>⌘N</Keycap>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Capture demo                                                       */
/* ------------------------------------------------------------------ */

function CaptureDemo() {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  const full = "Pay rent tomorrow !high #home";
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (reduce) {
      setCount(full.length);
      return;
    }
    if (!inView) return;
    let i = 0;
    const id = window.setInterval(() => {
      i += 1;
      setCount(i);
      if (i >= full.length) window.clearInterval(id);
    }, 55);
    return () => window.clearInterval(id);
  }, [inView, reduce, full.length]);

  const done = count >= full.length;

  return (
    <div ref={ref} className="mt-5 rounded-[12px] border border-[var(--hairline)] bg-[var(--card)] p-4">
      <div className="flex min-h-[20px] items-center gap-2 text-[12.5px] text-[var(--ink)]">
        <Plus className="h-3.5 w-3.5 shrink-0 text-[var(--ink-3)]" />
        <span className="font-mono text-[12px]">
          {full.slice(0, count)}
          {!done ? (
            <span className="ml-0.5 inline-block h-[1.05em] w-[1.5px] translate-y-[2px] animate-pulse bg-[var(--ink-2)]" />
          ) : null}
        </span>
      </div>
      <motion.div
        className="mt-3 flex flex-wrap items-center gap-1.5"
        initial={false}
        animate={{ opacity: done ? 1 : 0, y: done ? 0 : 6 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
      >
        <span className="chip chip--high">high</span>
        <span className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--hairline)] bg-[var(--field)] px-1.5 py-0.5 text-[10.5px] text-[var(--ink-2)]">
          <CalendarDays className="h-3 w-3" />
          Tomorrow
        </span>
        <span className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--hairline)] bg-[var(--field)] px-1.5 py-0.5 text-[10.5px] text-[var(--ink-2)]">
          <Hash className="h-3 w-3" />
          home
        </span>
      </motion.div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

const DOCKER_STEPS = [
  {
    title: "Clone the project",
    command:
      "git clone https://github.com/Kngdmn34/notion-todo-devops.git\ncd notion-todo-devops",
  },
  {
    title: "Start the full stack",
    command: "docker compose -f infra/docker-compose.demo.yml up -d --build",
  },
  {
    title: "Open the app",
    command: "http://localhost:8080",
  },
];

export default function WelcomeClient() {
  const [themeMode, setThemeMode] = useState<"system" | "light" | "dark">("system");
  const [isDark, setIsDark] = useState(false);
  const [mounted, setMounted] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    try {
      const saved = localStorage.getItem("nofira_theme_mode");
      if (saved === "system" || saved === "light" || saved === "dark") {
        setThemeMode(saved);
      }
    } catch {}
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = themeMode === "dark" || (themeMode === "system" && media.matches);
      document.documentElement.dataset.theme = dark ? "dark" : "light";
      try {
        localStorage.setItem("nofira_theme_mode", themeMode);
        localStorage.setItem("nofira_theme", dark ? "dark" : "light");
      } catch {}
      setIsDark(dark);
    };
    apply();
    const onChange = () => {
      if (themeMode === "system") apply();
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [themeMode, mounted]);

  const cycleTheme = () =>
    setThemeMode((prev) => (prev === "system" ? "light" : prev === "light" ? "dark" : "system"));

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-dvh text-[var(--ink)]" style={{ background: "var(--canvas)", backgroundAttachment: "fixed" }}>
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-[var(--hairline)] bg-[var(--window-bg)] backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/welcome" className="flex items-center gap-2.5">
            <NofiraMark size={28} animated />
            <span className="text-[15px] font-semibold tracking-tight text-[var(--ink)]">Nofira</span>
          </Link>

          <nav className="hidden items-center gap-7 text-[13px] font-medium text-[var(--ink-2)] md:flex">
            <Link href="/" className="transition-colors hover:text-[var(--ink)]">
              Live preview
            </Link>
            <button type="button" onClick={() => scrollTo("run-locally")} className="transition-colors hover:text-[var(--ink)]">
              Run locally
            </button>
            <Link href="/welcome/technical" className="transition-colors hover:text-[var(--ink)]">
              Technical
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={cycleTheme}
              className="icon-btn"
              title={isDark ? "Switch to light mode" : "Switch to dark mode"}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link href="/" className="btn btn-primary !h-9 !px-3.5 !text-[13px]">
              Live preview
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-[1120px] px-5 pb-16 pt-16 sm:px-8 md:pb-24 md:pt-24">
          <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:gap-14">
            <motion.div variants={heroContainer} initial={reduce ? false : "hidden"} animate="visible" className="min-w-0">
              <motion.p variants={heroItem} className="text-[12px] font-medium tracking-[0.01em] text-[var(--ink-3)]">
                Portfolio project · task workspace
              </motion.p>

              <motion.h1
                variants={heroItem}
                className="mt-4 max-w-[32rem] text-[38px] font-semibold leading-[1.06] tracking-[-0.03em] text-[var(--ink)] sm:text-[52px]"
              >
                A calm place to keep what you have to do.
              </motion.h1>

              <motion.p
                variants={heroItem}
                className="mt-5 max-w-[30rem] text-[16px] leading-7 text-[var(--ink-2)]"
              >
                Nofira is a local-first task app. Capture in plain words, see what matters today, and focus on one thing at a time.
              </motion.p>

              <motion.div variants={heroItem} className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link href="/" className="btn btn-primary !h-11 !rounded-[10px] !px-5 !text-[14px]">
                  Open live preview
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => scrollTo("run-locally")}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] border border-[var(--hairline)] bg-[var(--card)] px-5 text-[14px] font-medium text-[var(--ink)] shadow-[var(--card-shadow)] transition-colors hover:bg-[var(--card-hover)]"
                >
                  <Terminal className="h-4 w-4 text-[var(--ink-2)]" />
                  Run locally with Docker
                </button>
              </motion.div>

              <motion.p variants={heroItem} className="mt-5 text-[13px] leading-6 text-[var(--ink-3)]">
                For reviewers: the live preview opens instantly. No account or setup needed.
              </motion.p>
            </motion.div>

            <motion.div
              initial={reduce ? false : { opacity: 0, y: 18, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.12, ease }}
              className="min-w-0"
            >
              <motion.div
                animate={reduce ? undefined : { y: [0, -6, 0] }}
                transition={reduce ? undefined : { duration: 7, repeat: Infinity, ease: "easeInOut" }}
              >
                <AppPreview />
              </motion.div>
            </motion.div>
          </div>
        </section>

        {/* Live preview */}
        <section className="border-y border-[var(--hairline)] bg-[var(--content-bg)]">
          <div className="mx-auto max-w-[1120px] px-5 py-16 sm:px-8 md:py-20">
            <Reveal>
              <SectionHeading
                eyebrow="Live preview"
                title="Try it in your browser."
                text="The preview is the real app running in guest mode. Your changes stay in this browser, so you can explore freely."
              />
            </Reveal>

            <Reveal delay={0.06} className="mt-10 grid gap-4 md:grid-cols-3">
              {[
                {
                  icon: Command,
                  title: "Capture a task",
                  text: "Press ⌘N and type something like “Pay rent tomorrow !high #home”.",
                },
                {
                  icon: Columns3,
                  title: "Switch views",
                  text: "Use List, Board, or Table. The same tasks, three ways to work.",
                },
                {
                  icon: Timer,
                  title: "Open focus mode",
                  text: "Pick one task and give it your full attention with an optional timer.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="panel p-6">
                    <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[var(--field)] text-[var(--ink-2)]">
                      <Icon className="h-[18px] w-[18px]" />
                    </span>
                    <h3 className="mt-4 text-[15px] font-semibold text-[var(--ink)]">{item.title}</h3>
                    <p className="mt-2 text-[13px] leading-6 text-[var(--ink-3)]">{item.text}</p>
                  </div>
                );
              })}
            </Reveal>

            <Reveal delay={0.1} className="mt-8">
              <Link href="/" className="btn btn-primary !h-11 !rounded-[10px] !px-5 !text-[14px]">
                Open live preview
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Reveal>
          </div>
        </section>

        {/* Run locally */}
        <section id="run-locally" className="scroll-mt-20">
          <div className="mx-auto max-w-[1120px] px-5 py-16 sm:px-8 md:py-20">
            <div className="grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-14">
              <Reveal className="min-w-0">
                <SectionHeading
                  eyebrow="Run locally"
                  title="Run the full stack with Docker."
                  text="The project includes a Next.js frontend, Node.js API, PostgreSQL, Redis, and an Nginx load balancer. One demo compose file starts all of it — no cloud account, secrets, or env file required."
                />

                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  <a
                    href="/download/nofira-source.zip"
                    download
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] border border-[var(--hairline)] bg-[var(--card)] px-5 text-[14px] font-medium text-[var(--ink)] shadow-[var(--card-shadow)] transition-colors hover:bg-[var(--card-hover)]"
                  >
                    <Download className="h-4 w-4 text-[var(--ink-2)]" />
                    Download source (ZIP)
                  </a>
                  <a
                    href="/download/RUN-LOCALLY.txt"
                    download
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] px-2 text-[14px] font-medium text-[var(--ink-2)] transition-colors hover:text-[var(--ink)]"
                  >
                    Quickstart notes
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>

                <p className="mt-6 text-[13px] leading-6 text-[var(--ink-3)]">
                  Requires Docker Desktop. The download includes the frontend, API, database
                  migrations, and infrastructure files.
                </p>
              </Reveal>

              <Reveal delay={0.06} className="min-w-0">
                <div className="panel overflow-hidden">
                  <div className="border-b border-[var(--hairline)] px-5 py-4">
                    <p className="text-[13px] font-semibold text-[var(--ink)]">Local setup</p>
                    <p className="mt-1 text-[12px] text-[var(--ink-3)]">Three steps, from clone to running app.</p>
                  </div>
                  <div className="divide-y divide-[var(--hairline)]">
                    {DOCKER_STEPS.map((step, index) => (
                      <div key={step.title} className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--field)] font-mono text-[11px] text-[var(--ink-2)]">
                            {index + 1}
                          </span>
                          <p className="text-[13px] font-medium text-[var(--ink)]">{step.title}</p>
                        </div>
                        <pre className="mt-3 overflow-x-auto rounded-[10px] border border-[var(--hairline)] bg-[var(--field)] px-3 py-3 text-[12px] leading-6 text-[var(--ink-2)]">
                          <code>{step.command}</code>
                        </pre>
                      </div>
                    ))}
                  </div>
                </div>
              </Reveal>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-20 border-t border-[var(--hairline)] bg-[var(--content-bg)]">
          <div className="mx-auto max-w-[1120px] px-5 py-16 sm:px-8 md:py-20">
            <Reveal>
              <SectionHeading
                eyebrow="What’s inside"
                title="Small features, carefully made."
                text="The interface stays quiet. The useful details are close at hand."
              />
            </Reveal>

            <Reveal delay={0.06} className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <motion.div
                whileHover={reduce ? undefined : { y: -3 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="panel p-6 sm:col-span-2"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[var(--field)] text-[var(--ink-2)]">
                    <Command className="h-[18px] w-[18px]" />
                  </span>
                  <h3 className="text-[15px] font-semibold text-[var(--ink)]">Capture in plain words</h3>
                </div>
                <p className="mt-3 max-w-[36rem] text-[13px] leading-6 text-[var(--ink-3)]">
                  Type one line. Nofira reads the date, priority, and tags as you go.
                </p>
                <CaptureDemo />
              </motion.div>

              <FeatureTile icon={Inbox} title="Smart lists" text="Today, Inbox, Upcoming, Someday, and more — sorted automatically." />
              <FeatureTile icon={Columns3} title="Three views" text="List, Board, and Table show the same work in different shapes." />
              <FeatureTile icon={Timer} title="Focus mode" text="Open one task fullscreen with an optional timer." />
              <FeatureTile icon={HardDrive} title="Local-first" text="Works offline in the browser and syncs when a backend is available." />
            </Reveal>
          </div>
        </section>

        {/* Final CTA */}
        <section className="border-t border-[var(--hairline)]">
          <div className="mx-auto max-w-[1120px] px-5 py-16 sm:px-8 md:py-20">
            <Reveal className="flex flex-col items-start justify-between gap-6 rounded-[16px] border border-[var(--hairline)] bg-[var(--window-bg)] p-8 sm:flex-row sm:items-center md:p-10">
              <div>
                <h2 className="text-[28px] font-semibold tracking-[-0.02em] text-[var(--ink)]">
                  See it in action.
                </h2>
                <p className="mt-3 max-w-[30rem] text-[14px] leading-7 text-[var(--ink-2)]">
                  Open the live preview, or run the full Docker stack on your machine.
                </p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Link href="/" className="btn btn-primary !h-11 !rounded-[10px] !px-5 !text-[14px]">
                  Open live preview
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/welcome/technical"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] border border-[var(--hairline)] bg-[var(--card)] px-5 text-[14px] font-medium text-[var(--ink)] shadow-[var(--card-shadow)] transition-colors hover:bg-[var(--card-hover)]"
                >
                  Technical details
                </Link>
              </div>
            </Reveal>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--hairline)] bg-[var(--window-bg)]">
        <div className="mx-auto flex max-w-[1120px] flex-col gap-4 px-5 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div className="flex items-center gap-2.5">
            <NofiraMark size={24} />
            <span className="text-[13px] text-[var(--ink-3)]">Nofira — a calm task workspace.</span>
          </div>
          <div className="flex items-center gap-5 text-[13px] text-[var(--ink-2)]">
            <Link href="/" className="transition-colors hover:text-[var(--ink)]">Live preview</Link>
            <a href="/download/nofira-source.zip" download className="transition-colors hover:text-[var(--ink)]">Download</a>
            <Link href="/welcome/technical" className="transition-colors hover:text-[var(--ink)]">Technical</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FeatureTile({
  icon: Icon,
  title,
  text,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  text: string;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      whileHover={reduce ? undefined : { y: -3 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="panel p-6"
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[var(--field)] text-[var(--ink-2)]">
        <Icon className="h-[18px] w-[18px]" />
      </span>
      <h3 className="mt-4 text-[15px] font-semibold text-[var(--ink)]">{title}</h3>
      <p className="mt-2 text-[13px] leading-6 text-[var(--ink-3)]">{text}</p>
    </motion.div>
  );
}
