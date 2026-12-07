# Notion-Inspired To-Do Application

Scalable Notion-like To-Do workspace built with Next.js, Node.js, PostgreSQL, Redis, and local AWS emulation via Floci.

## Repository Structure

```text
devops/
├── frontend/          # Next.js (App Router, TypeScript, Tailwind CSS) Notion-inspired UI
├── backend/           # Node.js (TypeScript, Express/Fastify) API, PostgreSQL schema & Redis layer
├── infra/             # Docker Compose, local Floci scripts, and AWS IaC / deployment manifests
├── docs/              # Architecture, data model, and API contracts
├── .env.example       # Shared environment template (Floci, Postgres, Redis, API, Frontend)
└── package.json       # Root convenience scripts
```

## Local Floci Configuration

- **Floci Gateway:** `http://127.0.0.1:4566` (always use `127.0.0.1` instead of `localhost` on this host)
- **Floci UI:** `http://127.0.0.1:4500`
- **Available Emulated Services:** `rds`, `elasticache`, `elb`/`elasticloadbalancing`, `secretsmanager`, `ssm`, `s3`, `sqs`, etc.

## Quick Start

1. Copy `.env.example` to `.env` (and configure `frontend/.env.local` / `backend/.env` as needed).
2. Start infrastructure services in `infra/` (PostgreSQL & Redis).
3. Install and run backend: `npm --prefix backend install && npm --prefix backend run dev` (default port `4000`).
4. Install and run frontend: `npm --prefix frontend install && npm --prefix frontend run dev` (default port `3000`).