# Backend foundation

Run from `backend/` with Python 3.11 or newer:

```sh
python -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn api.main:app --host 127.0.0.1 --no-access-log
```

The runtime emits structured request events with `requestId`; keep raw
access logging disabled or independently scrubbed at the proxy and host.
`GET /api/health` returns `200` with `{"status":"ok"}` when PostgreSQL
responds, or `503` with the shared `service_unavailable` error envelope
otherwise. Both responses include `X-Request-ID`. The process can start
without PostgreSQL in local mode and reports degraded until it can connect.
If present, `frontend/dist/` is served under the same origin; `/api` and
`/auth` never use the React fallback.

| Setting | Purpose |
| --- | --- |
| `APP_ENVIRONMENT` | `local` by default; set `hosted` for hosted test and live pilot. |
| `DATABASE_URL` | Inject a PostgreSQL connection URL, including the approved TLS options. Required in hosted mode. |
| `DB_POOL_SIZE` / `DB_MAX_OVERFLOW` | Per-instance pool limits (default `5` / `5`). |
| `DB_TIMEOUT_SECONDS` | Connection, pool checkout and readiness probe timeout (default `3`). |
| `PUBLIC_ORIGIN` | Bare public origin; HTTPS is required in hosted mode. |
| `PILOT_TIME_ZONE` | Approved IANA zone, required in hosted mode. `Australia/Sydney` is provisional and only the local default. |
| `ENABLE_API_DOCS` | Opt in to `/docs` and `/openapi.json` in local mode only. |

Use `alembic upgrade head --sql` to render migration SQL and
`alembic upgrade head` to apply checked-in revisions with `DATABASE_URL`
set. The foundation defines no application tables; add revisions alongside
the later domain models. Use `Database.transaction()` for application
transactions. Database unavailability returns the shared 503 response.
Generated validation failures use the shared 422 schema; declare other
applicable OpenAPI failures with `error_responses(...)` when adding routes.

## Deployment and acceptance gates

- Confirm final API paths and versioning (ARC-OQ-001) and get APAC Advisory
  approval for the configured pilot time zone before acceptance (ARC-OQ-006).
- Before hosted setup and handoff, get Customer IT approval for the hosting
  platform, PostgreSQL service and version, networking, encryption, IaC tool,
  and Git destination and transfer process (ARC-OQ-002).
- Obtain the identity and session configuration approvals before hosted
  identity validation and launch (ARC-OQ-003).
- Approve retention and closeout policy (ARC-OQ-004) and recovery and alert
  objectives (ARC-OQ-005), and exercise recovery and alerting before launch.
