# Architecture & Conventions

- **Frontend:** Next.js App Router on `http://127.0.0.1:3000`, consuming `NEXT_PUBLIC_API_URL=http://127.0.0.1:4000/api/v1`.
- **Backend:** Node.js API on `http://127.0.0.1:4000`, exposing `/health` and `/api/v1/*` routes.
- **Database:** PostgreSQL (`DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/notion_todo`) with schemas for `users`, `workspaces`, `tasks`, `guest_sessions`, and `task_access_control`.
- **Cache & Rate Limiting:** Redis (`REDIS_URL=redis://127.0.0.1:6379`).
- **AWS Emulation (Floci):** `AWS_ENDPOINT_URL=http://127.0.0.1:4566` (`AWS_REGION=us-east-1`, `AWS_ACCESS_KEY_ID=test`, `AWS_SECRET_ACCESS_KEY=test`).