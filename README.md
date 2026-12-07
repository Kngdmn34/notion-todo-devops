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

## Production Deployment (Single Server)

Deploy everything on one VPS with Docker Compose (`restart: always` for always-on):

```bash
# On your VPS
git clone https://github.com/Kngdmn34/notion-todo-devops.git
cd notion-todo-devops/infra

# Copy env example and fill in production values
cp .env.example .env
# Edit infra/.env: DOMAIN, CERTBOT_EMAIL, DB_SECRET_ARN, POSTGRES_*

# Build and start
docker compose -f docker-compose.prod.yml up -d --build

# Verify
curl -I https://yourdomain.com/health
```

Services exposed publicly: **Nginx only** (ports 80 + 443). Postgres, Redis, and Floci bind to `127.0.0.1` only and are reached by backends over the internal Docker network. Let's Encrypt handles HTTPS via Certbot.

### Free ($0) hosting options

- **Home server + Cloudflare Tunnel** (recommended for your case) — run on spare hardware at home; Cloudflare Tunnel exposes it publicly with **no open router ports, no credit card, truly $0**. See `scripts/deploy_home.sh` and `infra/.env.example` for setup steps.
- **Oracle Cloud Free Tier** — 4 OCPU ARM + 24 GB RAM, always free (credit card required for identity verification, not charged).

## Architecture Overview

```mermaid
flowchart TB
    subgraph Client ["Public Internet / Browser"]
        UI[Frontend<br/>Next.js]
    end

    subgraph Edge ["Edge (Public)"]
        Nginx[Nginx Reverse Proxy<br/>Port 80 → 443]
        Certbot[Certbot / Let's Encrypt<br/>HTTPS certificates]
    end

    subgraph App ["Single VPS — Docker Compose (private network)"]
        B1[Backend-1<br/>Node.js :4000]
        B2[Backend-2<br/>Node.js :4001]
    end

    subgraph Data ["Data Layer (127.0.0.1 only)"]
        PG[(PostgreSQL 19<br/>pgdata volume)]
        Redis[(Redis 7<br/>redisdata volume)]
    end

    subgraph Floci ["Floci AWS Emulator<br/>127.0.0.1:4566"]
        SM[Secrets Manager<br/>DB creds + JWT]
        TG[Target Group<br/>backend targets]
        ECR[ECR Repositories<br/>backend / frontend images]
    end

    UI -->|HTTPS| Nginx
    Nginx --> B1
    Nginx --> B2
    B1 -->|SQL| PG
    B1 -->|Rate limiting| Redis
    B2 -->|SQL| PG
    B2 -->|Rate limiting| Redis
    B1 -->|Get secret / register targets| SM
    B1 --> TG
    SM -.->|Persistent state| FV[(floci-data<br/>named volume)]
    PG -.-> PGV[(pgdata<br/>named volume)]
    Redis -.-> RV[(redisdata<br/>named volume)]

    classDef edge fill:#fff3e0,stroke:#e65100,stroke-width:2px
    classDef app fill:#e8f5e9,stroke:#1b5e20,stroke-width:2px
    classDef data fill:#f3e5f5,stroke:#4a148c,stroke-width:2px
    classDef floci fill:#ffebee,stroke:#b71c1c,stroke-width:2px

    class Nginx,Certbot edge
    class B1,B2 app
    class PG,Redis data
    class SM,TG,ECR floci
```

Full diagram with local Floci setup is in `docs/ARCHITECTURE.mmd`.

## What's in this repo

- **Backend**: Express + TypeScript, custom JWT auth, email verification (dev-mode link logged to container stdout), Prisma ORM, PostgreSQL, Redis rate limiting.
- **Frontend**: Next.js App Router + TypeScript + Tailwind + framer-motion animations, guest + authenticated modes.
- **Infrastructure**: Docker Compose (dev + prod), Nginx load balancer + rate limiting, Floci local AWS emulator, named volumes for persistence.
- **CI**: GitHub Actions — lint → typecheck → build & push Docker images to GHCR.
- **Docs**: `docs/ARCHITECTURE.mmd` — Mermaid system design diagram.