# Architecture & Conventions

## Topology

- **Browser** → **Nginx** (single public entry point: rate limiting, static and
  API routing, blue-green traffic shifting).
- **Frontend:** Next.js App Router on port 3000, server-rendered. It talks to
  the API through the same origin (`/api/v1`), so there are no CORS preflights.
- **Backend:** Express + TypeScript on port 4000. Routes: `/health` (readiness
  with dependency checks), `/health/live` (liveness), `/metrics`, `/api/v1/*`.
- **Database:** PostgreSQL. Schema and migrations in `backend/db/migrations`,
  applied in order and safe to re-run.
- **Cache:** Redis for shared rate-limit counters and Server-Sent Events fan-out
  across API replicas. If Redis is unavailable the API degrades to per-instance
  limits rather than failing.
- **Object storage:** S3-compatible storage for note images. Optional in the
  local demo.

## Deployment

`infra/docker-compose.prod.yml` runs two API replicas behind a weighted Nginx
upstream. `infra/scripts/bluegreen.sh` shifts weight between them after the new
replica passes its health check.

Database credentials and the JWT signing key come from AWS Secrets Manager at
startup (`DB_SECRET_ARN`); values already present in the environment win. The
API refuses to boot in production with development credentials.

`infra/docker-compose.demo.yml` is the self-contained local stack used by
reviewers: one API replica, no Secrets Manager, migrations applied by a
one-shot `migrate` service.

See `docs/ARCHITECTURE.mmd` for the diagram and `/welcome/technical` in the app
for the reviewer-facing system design.
