# Infrastructure & Deployment

Local Docker Compose stack for the Notion-like To-Do backend.

## Services

| Service | Purpose |
|---|---|
| `postgres` | PostgreSQL database (persisted in `pgdata` volume, health-checked) |
| `redis:7` | Redis for caching + rate-limit counters (AOF persistence, health-checked) |
| `backend-1` / `backend-2` | Two Node.js API replicas behind Nginx |
| `nginx` | Load balancer (port 80) with `least_conn`, edge rate limiting, health passthrough |

Floci (AWS cloud emulator, `http://127.0.0.1:4566`) runs as a standalone container on the host;
the compose backends reach it via `host.docker.internal:4566`.

## Usage

```bash
# First time: copy infra/.env.example to infra/.env and fill in values
# (postgres init credentials + the Secrets Manager id), then:
cd infra
docker compose up -d --build
curl http://127.0.0.1/health   # via Nginx
```

## Credentials & secrets

No credentials are hardcoded in `docker-compose.yml`.

- `infra/.env` (gitignored, see `.env.example`) holds the values Compose
  interpolates for the `postgres` service itself (`POSTGRES_USER`,
  `POSTGRES_PASSWORD`, `POSTGRES_DB`) and `DB_SECRET_ARN`.
- Backend containers never receive DB credentials as environment variables.
  On startup (`backend/src/config/secrets.ts`) they fetch the secret named by
  `DB_SECRET_ARN` from Floci / AWS Secrets Manager, which provides
  `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` and `JWT_SECRET`.
  Explicitly set environment values always win over the stored secret.
- In production the same path is used: store the secret in AWS Secrets
  Manager, set `DB_SECRET_ARN` on the task/service, done.
- `backend/scripts/putDbSecret.cjs` (re)creates the local Floci secret:
  `node scripts/putDbSecret.cjs` from `backend/`.
- The backend refuses to start with `NODE_ENV=production` if it only has
  development-default credentials (`backend/src/config/env.ts`).

Image pins: `postgres:19.0` (matches the initialized `pgdata` volume — do not
downgrade the major version against an existing data directory), `redis:7`,
`nginx:1.27-alpine`.

## Rate limiting (two layers)

1. **App level (Redis, shared across both backend replicas)**: `backend/src/middleware/rateLimit.ts`,
   a fixed-window limiter keyed per user / guest token / IP. Defaults: 120 requests / 60 s
   (`RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX_REQUESTS`). Returns `429` with `Retry-After`.
   Falls back to an in-process limiter if Redis is unavailable.
2. **Edge level (Nginx)**: `limit_req` 60 r/s, burst 40, status 429 (`infra/nginx/nginx.conf`).

## Files

- `docker-compose.yml` — dev stack (exposes backend ports 4000/4001 directly for local testing)
- `docker-compose.prod.yml` — single-server production stack (Nginx + HTTPS, `restart: always`, resource limits, log rotation, Certbot)
- `nginx/nginx.conf` — load balancer + edge rate limiting
- `../backend/Dockerfile` — backend image
