# Pilot delivery and operations runbook

This is a baseline, not approval, deployment evidence, or a launch record.
Use synthetic data for local and hosted-test checks; never clone live data into
test. Store evidence in the approved restricted destination, not in this repo.

## Local package and browser smoke

1. Install Docker with Compose. From the repository root, run `cp .env.example .env`.
   Generate a disposable password with `openssl rand -hex 24` and set
   `POSTGRES_PASSWORD` in the ignored `.env`. Use hex so it is safe to embed in
   the local database URL. Never reuse it in hosted environments or share
   rendered Compose config, which includes the expanded URL.
2. Run `docker compose up --build --wait`. The web image builds React, then
   serves the bundle and API from FastAPI on port 8000. The separate PostgreSQL
   container persists to `postgres_data` and has no published port. Local
   Compose uses loopback HTTP and unencrypted DB transport on a private
   container network; do not deploy this Compose configuration to hosted test
   or live. The local bootstrap database role is not a hosted role model.
3. Open `http://127.0.0.1:8000/` in Chrome and Edge (or use `WEB_PORT` from
   `.env`). Use clean browser profiles and record browser versions, origin and
   release identifier. Check that the app shell and assets load, then confirm
   `/api/health` returns `200` with `{"status":"ok"}` and `X-Request-ID` on the
   same origin. For hosted validation, substitute the approved HTTPS test
   origin; validate sign-in and agreed role workflows only after identity is
   approved and those flows exist. Use only synthetic inputs and redact any
   browser evidence; do not save cookies, auth headers, or raw HAR exports.
4. Run `docker compose down` when done. The volume survives. For a deliberate
   reset of **disposable local data only**, use `docker compose down --volumes`
   and recreate the stack; changing `.env` alone does not reset the DB password.

## Hosted setup and customer gates

| Gate | Decision and timing | Owner |
| --- | --- | --- |
| ARC-OQ-001 | Final API/path conventions and architecture sign-off before handoff. | Solution Architect and Engineering Lead |
| ARC-OQ-002 | Managed platform, PostgreSQL service/version, network, encryption and IaC tool before hosted setup; Git destination and transfer process before handoff. | Customer IT |
| ARC-OQ-003 | Separate OIDC registrations, roster/roles, bootstrap, sessions/cookies, secret provisioning and rotation before identity validation and launch. | Customer IT and Security, with APAC Advisory lead |
| ARC-OQ-004 | Data classification, per-type retention and authority to retain/delete before launch; explicit decision at closeout. | Customer IT and Security/Privacy |
| ARC-OQ-005 | RTO/RPO, monitoring thresholds/windows, notification routes, and response/support ownership before hosted recovery and alert drills; verify before launch. | Customer IT |
| ARC-OQ-006 / ARC-OQ-007 | Approved IANA pilot time zone and browser acceptance scenarios, workload and evidence format before acceptance. | APAC Advisory lead and Engineering Lead |
| ARC-OQ-008 | Launch date and resource limits before launch. | Customer product and deployment stakeholders |

All gates above are pending here. Record each decision, named approver, date,
affected environment and approved evidence reference. Do not promote a test
approval to live approval. Use [the IaC baseline](../infra/README.md) after
platform approval. Deploy one web container per instance with TLS at the
approved ingress and one public HTTPS origin for UI and API. Do not expose
PostgreSQL publicly. Keep hosted test and live on independent databases,
identity registrations, secrets and access boundaries.

Inject `APP_ENVIRONMENT=hosted`, `PUBLIC_ORIGIN` (the bare HTTPS origin), the
approved `PILOT_TIME_ZONE` and the secret `DATABASE_URL` at deployment. Require
PostgreSQL TLS with server identity verification (`sslmode=verify-full` and the
approved CA trust configuration) for app, migration and administrative
connections. Require encryption at rest for database data, logs, backups,
and restores. Store credentials and identity secrets in the platform's approved
secret store; never put them in source, image layers, tests, browser config,
logs, or evidence. Use least-privilege runtime roles, separate migration and
restore identities, and scoped access to deploy, secrets, logs and backups.
Keep raw access logging off or scrub it at ingress; do not log credentials,
tokens, cookies, raw URLs, bodies, private payloads, or live record values.

## Release checklist

For each candidate, record source commit, immutable web image digest, build
tool outputs, reviewer, date, and evidence references:

- Passing React lint (ESLint) and FastAPI lint (Ruff).
- Successful production React bundle (`npm run build` from `frontend/`) and
  runnable web image (`docker build -t pilot-web .` from the root). Smoke that
  exact image against an isolated PostgreSQL database: confirm `/`, an actual
  bundle asset, and `GET /api/health` under one origin. Complete the request-log
  smoke below and record both results.
- Frontend and backend test results and coverage reports for review; no numeric
  coverage cutoff.
- Dependency scans for frontend and backend and a scan of the runnable container
  image. Produce and associate a software bill of materials (SBOM) with the
  exact image digest and source commit, alongside the scan evidence.
- Approval of the migration and recovery approach, previous compatible web
  image digest, and references to applicable hosted-test drill evidence.

Block release if any required artifact is missing. Block unresolved High or
Critical findings unless Customer Security documents a finding-specific
exception, including scope, rationale, approver and expiry. Exceptions for
findings do not waive missing artifacts.

### Exact-image request-log smoke (AC-005)

With the exact candidate image running its packaged entry point, set `origin`
to its smoke-test origin. Generate distinct synthetic markers for each run;
do not use a real token or record value. Send both markers in one request:

```sh
query_marker="pilot-smoke-query-$(openssl rand -hex 12)"
auth_marker="pilot-smoke-auth-$(openssl rand -hex 12)"
curl --fail --silent --show-error --dump-header - --output /dev/null \
  --header "Authorization: Bearer ${auth_marker}" \
  "${origin}/api/health?smoke_marker=${query_marker}"
```

Require HTTP `200` and a nonempty `X-Request-ID`. Inspect both stdout and
stderr from the candidate container (`docker logs <container>`), including
runtime access logs. Search the collected logs for both exact marker strings;
neither may appear. Find the structured `request_completed` event whose
`requestId` equals the response header and verify its timestamp, status `200`
and null error `code`. Missing logs, a missing or mismatched event, or either
marker in the logs fails the smoke. Record the image digest, time, request ID
and sanitized pass/fail result, not the raw logs or request headers.

During hosted-test validation, repeat through the approved HTTPS ingress with
fresh markers. After log collection catches up, repeat the marker search on
both collected container and ingress logs for the request window. Confirm
that the response ID still matches the safe application event. Treat missing
ingress log evidence or any leaked marker as a failed check.

## Separate hosted-test drills and evidence

**Previous-image rollback (application regression).** Identify and retain the
previous compatible image by immutable digest. Use expand/contract migrations:
add compatible schema first, apply via a separate `alembic upgrade head` job
from `/app/backend` in the image with hosted settings and a scoped migration role,
and rehearse reads/writes with both images against the migrated schema. Defer
destructive changes until the rollback window closes. If the candidate fails,
redeploy the previous image without downgrading the schema or restoring data.
Record both digests, schema revision before and after image rollback, synthetic
reads/writes, and elapsed time. If the old image is incompatible, escalate
rather than improvising a database restore.

**Point-in-time recovery (data incident).** Separately, use hosted test with
PITR enabled. Commit synthetic markers before and after a known UTC target;
simulate a controlled loss, record the incident time and restore to the chosen
point into an isolated encrypted database, never over the running database.
Confirm the pre-target marker survives and the later marker is absent. Point
an isolated web instance at the restored DB and check readiness and core reads
and writes. Record target and recovered timestamps, marker results, observed
data loss (time and affected synthetic writes), and elapsed recovery from
incident to application verification. Compare with approved RPO (maximum loss)
and RTO (maximum recovery time), record pass/fail and remediation, and expire
the restore under the approved policy.

**Operational failure and alerting.** Before the drill, record approved
availability/DB-health, latency and error-rate thresholds, measurement windows,
routes and responders. Monitor external application availability (`/`), database
readiness (`/api/health` uses a DB probe) and request latency/error metrics. Use
independent PostgreSQL monitoring to distinguish database and web outages.
In hosted test, separately induce sustained web failure and database
unreachability, and exercise approved sustained latency/error alerts with
controlled synthetic traffic. Capture the request ID shown for a failed UI/API
request. For the foundation shell, use the browser Network panel on the same
origin to read `X-Request-ID` for `/api/health`. Match that ID to the safe event's
`requestId`, status, code and timestamp. Record onset, detected signals, window
and threshold applied, Customer IT notification and acknowledgement, recovery and
alert clearance. Retain sanitized results separately from rollback and
PITR evidence. No drill is complete until the named owner reviews its evidence.

## Handoff and closeout

- Transfer source, migrations, versioned hosted IaC once approved, deploy and
  rollback instructions, release/evidence references and the runbook through the
  approved customer Git and artifact destinations. Transfer operational access
  through approved identity/secret channels, not Git.
- Before launch, record the named customer support owner and backup, contact
  route/hours, escalation path, and drill ownership. At handoff record accepted
  artifacts, commit and image digests, approvals and all open decisions with an
  owner and due date; acceptance does not imply a deployment has happened.
- At pilot closeout, record the authorized retain/delete decision, owner, scope
  and deadline. Assign approved per-type expiry for pilot records, audit logs,
  operational logs/evidence, backups/snapshots/PITR logs and restored copies.
  Restrict access and document any approved hold or backup expiry delay; where
  retained backups are later restored, apply prior deletions before reuse and
  expire the restored copy separately. Verify and record completion without
  retaining deleted record values in the evidence.
