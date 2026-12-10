import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-[dvh] flex flex-col items-center justify-center bg-[var(--canvas)]">
      <div className="flex h-16 w-16 items-center justify-center rounded-[9px] bg-[#0f766e] text-[12px] font-bold text-white mb-4">
        N
      </div>
      <h1 className="text-2xl font-bold tracking-tight text-[var(--ink)]">
        Page not found
      </h1>
      <p className="mt-2 text-lg text-[var(--ink-2)]">
        The page you're looking for doesn't exist.
      </p>
      <div className="mt-8 flex items-center gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-md bg-[#0f766e] px-4 py-2 text-sm font-medium text-white hover:bg-[#0a7563] transition-colors"
        >
          Back to app
        </Link>
        <Link
          href="/welcome"
          className="inline-flex items-center gap-2 rounded-md border border-[var(--hairline)] bg-[var(--field)] px-4 py-2 text-sm font-medium text-[var(--ink)] hover:bg-[var(--hover)] transition-colors"
        >
          Welcome
        </Link>
      </div>
    </div>
  );
}