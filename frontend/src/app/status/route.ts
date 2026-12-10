import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const PROBE_TIMEOUT_MS = 1200;

/**
 * Same-origin API status probe.
 *
 * The browser never talks to the backend origin directly, so a stopped backend
 * produces no CORS or 502 noise in the console — just a calm "Local Preview"
 * state. The probe runs server-side with a short timeout.
 */
export async function GET() {
  const origin = (
    process.env.BACKEND_ORIGIN ||
    process.env.INTERNAL_API_ORIGIN ||
    "http://127.0.0.1:4000"
  ).replace(/\/+$/, "");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);

  try {
    const res = await fetch(`${origin}/health/live`, {
      signal: controller.signal,
      cache: "no-store",
    });

    if (res.ok) {
      return NextResponse.json({
        reachable: true,
        statusText: "API Connected",
      });
    }

    return NextResponse.json({
      reachable: false,
      statusText: `API HTTP ${res.status}`,
    });
  } catch {
    return NextResponse.json({
      reachable: false,
      statusText: "Local Preview",
    });
  } finally {
    clearTimeout(timer);
  }
}
