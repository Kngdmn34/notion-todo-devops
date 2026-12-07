# Notion Todo — Frontend (Next.js)

Minimal, Notion-inspired collaborative To-Do UI built with Next.js App Router, TypeScript, and Tailwind CSS.

## Local Configuration

Copy `.env.example` to `.env.local` (already pre-populated for local development):

- `NEXT_PUBLIC_API_URL=http://127.0.0.1:4000/api/v1`
- `NEXT_PUBLIC_FLOCI_UI_URL=http://127.0.0.1:4500`
- `NEXT_PUBLIC_FLOCI_ENDPOINT=http://127.0.0.1:4566`

> **Note:** Always use `127.0.0.1` rather than `localhost` on this machine.

## Scripts

- `npm run dev` — Start Next.js dev server on `http://127.0.0.1:3000`
- `npm run build` — Production build
- `npm run lint` — Run ESLint
- `npm run typecheck` — Run TypeScript type check
