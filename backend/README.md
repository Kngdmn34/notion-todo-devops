# Notion Todo Backend (Node.js + TypeScript + PostgreSQL)

Backend API service and PostgreSQL database schema templates for the Notion-inspired To-Do workspace.

## Local Configuration (Floci + PostgreSQL + Redis)

Use `127.0.0.1` instead of `localhost` on this host:
- **API Base:** `http://127.0.0.1:4000` (`/health`, `/api/v1/*`)
- **PostgreSQL:** `postgresql://postgres:postgres@127.0.0.1:5432/notion_todo`
- **Redis:** `redis://127.0.0.1:6379`
- **Floci (AWS Emulation):** `http://127.0.0.1:4566` (`AWS_REGION=us-east-1`, `S3_FORCE_PATH_STYLE=true`)
- **Frontend CORS Origin:** `http://127.0.0.1:3000` (accepts `Authorization` and `X-Guest-Token`)

## Database Schema Templates

- `db/schema.sql` — Canonical PostgreSQL schema template (`users`, `workspaces`, `guest_sessions`, `tasks`, `task_access_control`)
- `db/migrations/001_initial_schema.sql` — Initial versioned SQL migration
- `db/seed.sql` — Idempotent local development seed data

## Scripts

```bash
npm install
npm run dev         # Start development server on http://127.0.0.1:4000
npm run build       # Compile TypeScript to dist/
npm run start       # Run compiled server
npm run lint        # Run ESLint
npm run typecheck   # Run tsc --noEmit
npm run db:migrate  # Apply SQL migrations in db/migrations/
npm run db:seed     # Seed sample local workspace & tasks
```