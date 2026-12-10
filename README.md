# Nofira

A calm, local-first task workspace. Capture tasks in plain words, see what is
due today, and focus on one thing at a time.

Nofira is a portfolio project: a complete product (UI, API, database,
deployment) built to show full-stack and infrastructure work end to end. It is
single-user by design — no teams, no enterprise tier.

## Try it

**Live:** <https://nofira.vercel.app/welcome> — the real app in guest mode. No
account or setup needed.

### Browser preview (fastest)

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:3000> and visit `/welcome` for the product tour. The app
runs in guest mode: everything is stored in your browser, no database needed.

### Full stack with Docker

```bash
docker compose -f infra/docker-compose.demo.yml up -d --build
```

Open <http://localhost:8080>. This starts the real stack — Next.js, Express,
PostgreSQL 17, Redis 7 and Nginx — and applies the SQL migrations on first
boot. No cloud account, secrets, or `.env` file required. The first build takes
a few minutes.

Stop it with:

```bash
docker compose -f infra/docker-compose.demo.yml down
```

## Features

- **Capture in plain words** — one line, parsed as you type:
  `Pay rent tomorrow !high #home`
- **Smart lists** — Today, Inbox, Upcoming, Someday, and custom lists, derived
  from due dates and task state rather than stored by hand.
- **Three views** — list, board, and table over the same data.
- **Focus mode** — one task, full screen, optional timer.
- **Notes** — block-based notes with image attachments.
- **Local-first** — works offline in the browser and syncs to the API when it
  is reachable; the UI shows a quiet connection state instead of errors.
- **Accessible, calm UI** — light and dark themes, keyboard-first, respects
  `prefers-reduced-motion`.

## Architecture

```
Browser ──► Nginx (TLS, rate limiting, load balancing)
              ├─► Next.js frontend (App Router, server-rendered UI)
              └─► Express API ──► PostgreSQL (data)
                               └─► Redis (rate limits, SSE fan-out)
                               └─► S3 (note images)
```

In production the API runs as two replicas behind Nginx with weighted traffic
shifting for blue-green deploys. The full system design, including the AWS
services used for the real deployment, is documented in the app at
`/welcome/technical`.

## Repository layout

```
frontend/   Next.js 14 (App Router, TypeScript, Tailwind CSS, framer-motion)
backend/    Express + TypeScript API, SQL schema and migrations
infra/      Docker Compose (demo, dev, production), Nginx, blue-green script
scripts/    AWS helpers: ECR push, ECS deploy, ALB target management
docs/       Architecture notes and diagrams
```

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | `/api/v1` | Same-origin API path. Next proxies it in development; Nginx routes it in production. |
| `BACKEND_ORIGIN` | `http://127.0.0.1:4000` | Where the Next server reaches the API. |
| `DATABASE_URL` | — | PostgreSQL connection string. |
| `REDIS_URL` | `redis://127.0.0.1:6379` | Redis for rate limits and SSE. |
| `JWT_SECRET` | dev default | Signing key for sessions. Required in production. |
| `DB_SECRET_ARN` | — | Optional. When set, database credentials and `JWT_SECRET` are loaded from AWS Secrets Manager at boot. |

The browser never calls the API origin directly. Next rewrites `/api/v1` in
development and Nginx routes it in production, so there is no CORS traffic and
a stopped backend does not produce console noise.

## Database

Migrations live in `backend/db/migrations` and are written to be idempotent, so
they can be re-applied safely. The demo stack runs them automatically; apply
them by hand with:

```bash
docker compose -f infra/docker-compose.demo.yml run --rm migrate
```

## Production deployment

`infra/docker-compose.prod.yml` describes the real topology: two API replicas,
Nginx with weighted upstreams, Redis, PostgreSQL, and Prometheus/Grafana for
observability. `infra/scripts/bluegreen.sh` moves traffic between replicas
after health checks pass.

Credentials come from AWS Secrets Manager (`DB_SECRET_ARN`); nothing sensitive
is baked into the images. The API refuses to start in production with default
credentials.

```bash
cd infra
cp .env.example .env   # set POSTGRES_*, DB_SECRET_ARN, AWS_REGION, DOMAIN
docker compose -f docker-compose.prod.yml up -d --build
curl -I https://your-domain.example/health
```

## Continuous integration

GitHub Actions runs lint, typecheck, and Docker image builds on pushes and pull
requests to `main` and `develop` (`.github/workflows/ci.yml`).

## License

Portfolio project, shared for review. Please ask before reusing it as a
template.
