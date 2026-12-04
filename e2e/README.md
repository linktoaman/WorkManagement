# Pilot Foundation acceptance tests

From `e2e`, run `npm ci`, then `npx playwright install chromium chrome msedge` on a host that supports both branded browsers. Update Chrome and Edge to their current stable releases before recording keyboard evidence. The test records the versions it launched and skips rather than substituting Chromium if a branded browser is missing.

Set `E2E_DATABASE_URL` to a disposable, reachable PostgreSQL instance before running readiness. Do not point it at live. Readiness only runs `SELECT 1`, so no application tables or seed writes are needed. The backend rejects SQLite URLs. FastAPI serves the staged Vite build and API on `http://127.0.0.1:4173`.

The web server reuses installed dependencies where available. Otherwise, it installs frontend dependencies from the frontend lockfile and backend dependencies into a virtual environment, both under `.tmp/`. The frontend build and backend setup run in parallel. On slow package registries, run `bash support/start-foundation.sh` once from `e2e`, then stop it before starting Playwright to warm the local dependency caches.

## Hosted drill evidence

FAC-002 checks sanitized observations from real hosted drills. It does not deploy releases, change databases, trigger alerts, or establish that an approval exists. Run the drills only with the prerequisites and approvals in `../docs/pilot-operations.md`. No hosted environment or observations are bundled; a scenario skips if its `.tmp/hosted/<drill>.json` is absent. Do not copy expected outcomes from the seed into an observation file.

Use the observation types in `tests/feat-000/fac-002.spec.ts` as the JSON contracts. Keep raw logs, credentials, secret values, DSNs, and private data out of the workspace and evidence artifacts. Use stable, non-secret identifiers for infrastructure, approval, route, and responder references. Capture UTC timestamps from the actual drill and use the approved labels for synthetic markers; the seed clock specifies relative ordering, not dates to backdate transactions to.

- `hosted-test-isolation.json`: Record observed test and live identifiers by category (`origin`, `database`, `identity registration`, `secrets`) and the source classification of each dataset used. Do not access live records.
- `compatible-release-rollback.json`: Record image digests, database identifiers and schema revisions, marker readbacks, whether a restore occurred, and a fresh synthetic write read back through the previous release.
- `isolated-point-in-time-restore.json`: Record commit, recovery point, incident and verification times, database identifiers, restored marker and write readbacks, readiness, approved thresholds in milliseconds, and the restore report referencing the separate rollback report ID.
- `readiness-failure-alert.json`: Capture the failure response and request-reference header, the matching safe event in the measured UTC request window, alert receipt/clearance, and recovery response. Record leak counts by seed category from the approved ingress and application log review; never export raw logs.
