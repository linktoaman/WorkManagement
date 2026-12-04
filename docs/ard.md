# Architecture Requirements Document (ARD)

## Document Metadata

- **Product/Application:** Recurring Advisory Work Management Pilot
- **Document ID:** ARD-RECURRING-ADVISORY
- **Version:** TBD (ARC-OQ-001)
- **Status:** Draft
- **Architecture Owner:** Solution Architect; name TBD (ARC-OQ-001)
- **Contributors:** TBD (ARC-OQ-001)
- **Last Updated:** TBD (ARC-OQ-001)
- **Reference PRD:** `PRD.md`

---

## 1. Architecture Summary

Deploy React and FastAPI in one web container per application instance, served under one HTTPS origin on a customer-approved managed container platform. Separate PostgreSQL from the web container. PostgreSQL is the system of record for pilot work, local user and role assignments, and application sessions. Target the customer's enterprise OpenID Connect (OIDC) provider for sign-in, subject to customer approval. FastAPI, not the identity provider or browser, determines what a signed-in user can see or change.

The central design decision is to **generate each quarter from the current master template, not from a prior cycle**. Create the cycle and its independent task records in one database transaction. Enforce client-quarter uniqueness in PostgreSQL, so concurrent requests cannot create duplicate cycles. Existing work remains intact when the template changes or a new cycle begins. This supports the primary pilot outcome: faster next-quarter setup than in the incumbent tool, with no manual duplication or cleanup.

## 2. Architecture Drivers

- **PRD-FR-001, PRD-FR-002, PRD-FR-003** — Generate consistent work for active clients, preserve historical cycle data, prevent duplicate quarters, and warn about earlier unfinished work without blocking creation.
- **PRD-FR-004, PRD-FR-005** — Keep assignment, task edits, and client-specific exceptions local to the cycle. Derive completion from task status; do not reset cycles.
- **PRD-FR-006, PRD-FR-007, PRD-FR-008** — Provide scoped work views with server-side role, record, and field-level enforcement, especially for Employee access to teammate notes.
- **PRD-NFR-001, PRD-NFR-004** — Meet the pilot browser responsiveness target with approximately eight active users on current Edge and Chrome, without an architectural eight-user cap.
- **PRD-NFR-002, PRD-NFR-003** — Protect data with HTTPS, authenticated access, server-side authorization, externally managed secrets, and privacy-aware logs.
- **CON-001 through CON-004** — Limit scope to APAC Advisory; require no integration beyond authentication and deployment; hand off to the customer; exclude highly sensitive, regulated, or private client data.

## 3. Architecture Principles

1. Treat a generated cycle as independent work, not as a live rendering of the master template or a copy of the previous quarter.
2. Enforce permissions before reading or writing protected data. Browser controls explain permissions; they do not enforce them.
3. Reuse established repository and platform patterns where appropriate.
4. Keep presentation, orchestration, domain, integration, and persistence concerns separated.

## 4. System Context

### 4.1 Actors

- **Administrator** — Manages the pilot roster and roles, master template, and client records; can generate cycles and manage all pilot work.
- **Power User** — Generates cycles, coordinates team work, reassigns tasks, and handles cycle-specific exceptions; has no administrative authority.
- **Employee / Advisor** — Updates permitted fields on assigned tasks and sees the sequence and progress of cycles with a current assignment, without teammate notes. The current-assignment-only boundary remains subject to PRD OQ-006.
- **Customer IT and Security** — Approve the identity and hosting setup, operate the deployed service, and manage monitoring, recovery, and retention.
- **Designated customer APAC Advisory lead** — Approves the timing protocol and acceptance evidence; owns the Go, Iterate, or Stop decision.

### 4.2 External Systems

| ID | System | Purpose | Interface | Owner |
|---|---|---|---|---|
| EXT-001 | Customer enterprise identity provider | Verify user identity; does not assign application roles | OIDC browser redirect and HTTPS back-channel token exchange and identity validation | Customer IT |
| EXT-002 | Customer-approved managed container platform and supporting services | Host the application; provide HTTPS ingress, secret injection, and operational monitoring | HTTPS ingress and customer-approved platform management interfaces | Customer IT |
| EXT-003 | Customer-approved Git destination | Receive application source, deployment instructions, and infrastructure definitions at handoff | Git via customer-approved transport | Customer IT |

The incumbent platform is used only for the matched timing comparison. No runtime connection or historical import is required. Document-platform feasibility is a non-blocking stretch item, not a dependency.

## 5. Technology Stack

| Layer | Technology | Version/Constraint | Rationale |
|---|---|---|---|
| Frontend | React | Use the repository-supported React stack | Standard frontend technology stack for generated applications. |
| Backend | FastAPI | Use the repository-supported FastAPI stack | Standard backend API technology stack for generated applications. |
| Data | PostgreSQL | Customer-approved service and supported version TBD (ARC-OQ-002); transactions, uniqueness constraints, and point-in-time recovery required | Keeps generation atomic, enforces one cycle per client and quarter, and persists shared sessions. |
| Hosting | Customer-approved managed container platform | Exact service TBD (ARC-OQ-002); one web container per instance, one HTTPS origin, separate PostgreSQL | Simplifies browser session handling and keeps application releases independent of database storage. |

## 6. Logical Architecture

### 6.1 Components

#### COMP-001 — React Web Application

- **Responsibility:** Present sign-in, role-appropriate navigation, clients, template administration, cycle creation, task editing, and work views.
- **Inputs:** Browser actions and authorized API responses.
- **Outputs:** Same-origin requests, rendered views, warnings, and actionable errors.
- **Dependencies:** COMP-002.
- **Repository Area:** TBD (ARC-OQ-001).

#### COMP-002 — FastAPI Web and API Layer

- **Responsibility:** Serve the React build and API, validate inputs, enforce request and response contracts, and route requests to the application modules.
- **Inputs:** Browser and platform health requests.
- **Outputs:** Static assets, authorized responses, normalized errors, and request correlation IDs.
- **Dependencies:** COMP-003, COMP-004, COMP-005, COMP-006.
- **Repository Area:** TBD (ARC-OQ-001).

#### COMP-003 — Identity, Sessions, and Access Policy

- **Responsibility:** Integrate with OIDC, map verified identities to the pilot roster, manage sessions, and enforce role, record, and field access.
- **Inputs:** OIDC callbacks, session identifiers, current user records, and requested actions.
- **Outputs:** Authenticated principal, scoped authorization decisions, session changes, and roster audit events.
- **Dependencies:** EXT-001 and COMP-006.
- **Repository Area:** TBD (ARC-OQ-001).

#### COMP-004 — Client and Delivery Workflow

- **Responsibility:** Maintain clients and template definitions; preview prior work; generate cycles; edit and assign tasks; apply cycle-specific exceptions.
- **Inputs:** Authorized client, template, cycle, and task commands.
- **Outputs:** Cycle previews, created records, task updates, and workflow audit events.
- **Dependencies:** COMP-003 and COMP-006.
- **Repository Area:** TBD (ARC-OQ-001).

#### COMP-005 — Work Queries and Progress

- **Responsibility:** Provide My Work, client and cycle detail, Team View, and dashboard counts. Apply consistent progress and overdue rules across views.
- **Inputs:** Authenticated principal, filters, task and cycle state, and shared pilot time zone.
- **Outputs:** Scoped work lists, cycle progress, and filtered counts; no restricted notes in Employee responses.
- **Dependencies:** COMP-003 and COMP-006.
- **Repository Area:** TBD (ARC-OQ-001).

#### COMP-006 — PostgreSQL Persistence and Audit Store

- **Responsibility:** Persist application data and sessions, enforce relational integrity, provide transaction boundaries, and retain restricted audit events.
- **Inputs:** Validated reads and writes, migrations, session changes, and audit records.
- **Outputs:** Committed records, query results, uniqueness conflicts, and restricted audit evidence.
- **Dependencies:** Customer-approved PostgreSQL service.
- **Repository Area:** TBD (ARC-OQ-001).

### 6.2 Data Flow

1. The browser starts sign-in through FastAPI. The customer identity provider authenticates the user; FastAPI validates the callback, resolves an active local roster entry, and creates a PostgreSQL session. The browser receives an opaque session cookie.
2. An Administrator or Power User previews a cycle for an active client, a calendar year and quarter, a cycle start date, and the standard template. The API lists every earlier cycle for that client with outstanding work and the count for each. The quarter is independent of the start date.
3. On submission, the API rechecks authorization and creation rules. PostgreSQL commits the cycle and one task per active template definition together, in template order. Each task receives its own name, sequence, default status, and optional default priority; owner, start date, due date, and notes are initially blank. Earlier cycles are neither copied nor modified.
4. Task edits validate both the actor's current permission and the fields being changed. Assignment, reassignment, additions, and Not Applicable changes affect only the selected cycle. A reassignment changes both users' My Work results and may remove the former owner's cycle access.
5. Work views apply access scope before returning task data, then apply eligible filters and derive counts. Complete and Not Applicable tasks are resolved; a nonempty cycle is complete when all tasks are resolved. Adding or reopening unfinished work changes that result immediately on the next read. An outstanding task is overdue only if its due date precedes the current date in the shared pilot time zone.

## 7. Architecture Decisions

### ARD-DEC-001 — Same-Origin Web Deployment

- **Status:** Accepted
- **Related Requirements:** PRD-NFR-001, PRD-NFR-002, PRD-NFR-004

**Decision:** Serve React and FastAPI in one web container per application instance, behind a single HTTPS origin, with PostgreSQL separate.

**Rationale:** A single deployment unit and browser origin simplify pilot operation and session handling.

**Consequences:** Frontend and API are released together. Durable data and sessions do not depend on the web instance or its local filesystem.

**Alternatives Considered:** Separate same-origin deployments add release coordination; different origins add browser and session configuration without a pilot need.

### ARD-DEC-002 — Atomic Cycle Generation and Independent Tasks

- **Status:** Accepted
- **Related Requirements:** PRD-FR-001, PRD-FR-002, PRD-FR-003, PRD-FR-004, PRD-FR-005

**Decision:** Use a PostgreSQL transaction to read a consistent set of active template definitions and create the cycle and its independent tasks. Enforce uniqueness on client ID, calendar year, and quarter. Map a uniqueness conflict to the existing cycle link. Block generation from an empty active template (assumption; ARC-OQ-006).

**Rationale:** Database constraints protect concurrent requests; independent task records preserve already-generated work.

**Consequences:** Generation failures roll back the entire operation. Master edits affect future generation only. Task-level corrections do not regenerate or reset a cycle.

**Alternatives Considered:** Application-only duplicate checks can race; copying past cycles or reading live template values would undermine historical independence.

### ARD-DEC-003 — Enterprise Identity with Local Sessions and Roles

- **Status:** Accepted
- **Related Requirements:** PRD-FR-006, PRD-FR-007, PRD-FR-008, PRD-NFR-002

**Decision:** Target customer enterprise OIDC, subject to approval, and store application roles and server-side sessions in PostgreSQL. Check current roster status and role on every protected request.

**Rationale:** Enterprise identity verifies who signed in; the local roster determines current pilot access without waiting for a new login.

**Consequences:** Access follows roster and role changes on subsequent protected requests. Production sign-in configuration and Admin bootstrapping remain launch gates.

**Alternatives Considered:** An identity gateway or provider-neutral design offers flexibility but is not the chosen target. Sign-in-time-only role checks delay access changes.

### ARD-DEC-004 — Scoped Work Views and Shared Derived State

- **Status:** Proposed
- **Related Requirements:** PRD-FR-004, PRD-FR-005, PRD-FR-006, PRD-FR-007

**Decision:** Use shared server-side eligibility and calculation rules for progress, outstanding warnings, and overdue counts. Employees can see a cycle only while assigned a task there and cannot use team-wide views (dashboard and current-assignment-only scope assumptions; ARC-OQ-006). Active reporting means outstanding work (assumption; ARC-OQ-006).

**Rationale:** A common calculation prevents views from disagreeing. Scoped response models prevent private notes from reaching an unauthorized browser.

**Consequences:** Not Applicable is resolved but does not count as Complete. Overdue and status counts can overlap. No separate close state or timed job changes task status.

**Alternatives Considered:** Persisted closure flags or separate per-view calculations introduce synchronization and reconciliation work.

### ARD-DEC-005 — Isolated Environments and Recoverable Releases

- **Status:** Accepted
- **Related Requirements:** PRD-NFR-001, PRD-NFR-002, PRD-NFR-003

**Decision:** Use local development, a separate hosted test environment with synthetic data, and an isolated live pilot with its own database and identity configuration. Define hosted environments in version-controlled infrastructure as code. Use backward-compatible migrations, previous-image rollback, and PostgreSQL point-in-time recovery.

**Rationale:** Hosted test rehearses release and recovery without exposing real pilot records. Schema compatibility makes application rollback possible without discarding writes.

**Consequences:** Customer IT must approve recovery objectives and verify restore and rollback in hosted test before launch. Platform and infrastructure tooling are pending.

**Alternatives Considered:** Reusing the live environment for acceptance weakens isolation. Restoring the database for routine application rollback can discard valid writes.

### ARD-DEC-006 — Restricted Audit and Policy-Based Retention

- **Status:** Accepted
- **Related Requirements:** PRD-FR-002, PRD-FR-003, PRD-FR-004, PRD-FR-008, PRD-NFR-003

**Decision:** Maintain a restricted audit trail for role and roster changes, template changes, cycle creation, and task assignment changes. Apply customer-approved retention rules by data type; require an explicit decision to retain or delete pilot records at closeout.

**Rationale:** Operational troubleshooting and accountable change history serve different purposes and need different access controls.

**Consequences:** Audit records capture actor, action, target and safe change details, time, and outcome, but no notes. Customer IT must confirm retention and access to audit records before launch.

**Alternatives Considered:** Operational logs alone or roster-only auditing would omit the agreed workflow change history.

## 8. API and Integration Architecture

Route names and version labels below are proposed contracts (assumption; ARC-OQ-001). FastAPI's OpenAPI schema is the contract for application REST endpoints. Use consistent validation and error responses with a request ID; never echo restricted fields or exception internals. Unauthenticated requests receive no protected data. Mutations that fail validation or authorization make no changes.

### ARD-API-001 — Client, Template, and Cycle Management

- **Type:** REST
- **Operation/Topic:** `GET/POST /api/v1/clients`; `GET/PATCH /api/v1/clients/{clientId}`; `GET /api/v1/clients/{clientId}/cycles`; `GET /api/v1/standard-template`; `POST /api/v1/standard-template/tasks`; `PATCH /api/v1/standard-template/tasks/{definitionId}`; `POST /api/v1/cycles/preview`; `POST /api/v1/cycles`.
- **Provider:** COMP-002 with COMP-004.
- **Consumers:** COMP-001, Administrator and Power User workflows.
- **Authentication:** Application session; client and template writes are Administrator-only. Template selection supplies the standard template identifier without exposing the administration interface to Power Users.
- **Versioning:** Proposed `/api/v1` route prefix.

**Request/Input Contract:** Client name and active state; template definition name, sequence, active state, default status and optional default priority; generation input includes client ID, year, quarter, cycle start date, and standard template ID.

**Response/Output Contract:** Authorized client and cycle summaries; template configuration for Administrators; preview with earlier quarter references and outstanding counts; creation response with a link to the new cycle.

**Error Handling:** Reject inactive clients and invalid input. If there are no active definitions, show an explanation (assumption; ARC-OQ-006). Recheck creation conditions at submission. A duplicate, including a retry after an ambiguous response, yields a conflict and the existing cycle link, not another task set. On generation failure, leave no partial data.

### ARD-API-002 — Work Queries and Progress

- **Type:** REST
- **Operation/Topic:** `GET /api/v1/work/mine`; `GET /api/v1/work/team`; `GET /api/v1/cycles/{cycleId}`; `GET /api/v1/dashboard`.
- **Provider:** COMP-002 with COMP-005.
- **Consumers:** COMP-001.
- **Authentication:** Application session and request-time view, record, and field permissions.
- **Versioning:** Proposed `/api/v1` route prefix.

**Request/Input Contract:** My Work filters by client, status, due date, and period; Team View supports those filters plus owner; dashboard filters by client, period, and owner.

**Response/Output Contract:** Scoped task lists; ordered cycle tasks with ownership, dates, and progress; dashboard counts for active, completed, in-progress, blocked, and overdue work. For Employees, omit notes for tasks not currently assigned to them.

**Error Handling:** Reject invalid filters and unauthorized scopes. A denial must not reveal whether an inaccessible cycle exists. Reads are safe to retry.

### ARD-API-003 — Task Mutations

- **Type:** REST
- **Operation/Topic:** `POST /api/v1/cycles/{cycleId}/tasks`; `PATCH /api/v1/tasks/{taskId}`.
- **Provider:** COMP-002 with COMP-004.
- **Consumers:** COMP-001.
- **Authentication:** Application session and action-, record-, and field-level checks.
- **Versioning:** Proposed `/api/v1` route prefix.

**Request/Input Contract:** Allowlisted task fields: name, status, optional priority, owner, dates, and notes as permitted. Cycle and creation timestamp are not mutable through task edits. Employees may update only their assigned tasks' status, dates, and notes; they cannot set Not Applicable or create tasks.

**Response/Output Contract:** Authorized task representation with creation and update timestamps. Task additions are client-specific. There is no cycle reset operation.

**Error Handling:** Reject unauthorized fields rather than silently applying a partial update. Do not blindly retry task additions after an ambiguous response; refresh the cycle first.

### ARD-API-004 — Sign-In, Session, and Roster

- **Type:** REST for application routes; OIDC protocol for provider interaction.
- **Operation/Topic:** `GET /auth/login`; `GET /auth/callback`; `POST /auth/logout`; `GET /api/v1/me`; `GET/POST /api/v1/admin/users`; `PATCH /api/v1/admin/users/{userId}`.
- **Provider:** COMP-002 and COMP-003 for application routes; EXT-001 for OIDC provider endpoints.
- **Consumers:** COMP-001, the browser, and COMP-003 for provider back-channel calls.
- **Authentication:** Verified OIDC callback for session establishment; application session thereafter; roster administration is Administrator-only.
- **Versioning:** Provider-supported OIDC protocol; proposed `/api/v1` for application resource routes. Callback URL registered per hosted environment.

**Request/Input Contract:** OIDC authorization code and callback state; verified issuer and subject for local identity mapping; authorized roster and role changes through the administration API.

**Response/Output Contract:** On valid sign-in, establish a session only for an active roster identity. Return the current user's identity and local role through the session API. Logout invalidates the application session.

**Error Handling:** Invalid callbacks, provider validation failures, and inactive or missing roster records do not establish access. Return generic sign-in errors; do not expose tokens, authorization codes, or roster membership.

## 9. Data Architecture

The classifications below are proposed (assumption; ARC-OQ-004). Excluding highly sensitive, regulated, and private client data does not make work records or credentials public.

### DATA-001 — Clients

- **Purpose:** Store lightweight client name and active state; final fields are pending.
- **System of Record:** PostgreSQL.
- **Classification:** Confidential (assumption).
- **Retention:** Customer-approved pilot-record policy and explicit closeout decision (ARC-OQ-004).
- **Key Relationships:** One client has many delivery cycles. Inactivation prevents new cycles without restricting existing work beyond ordinary role rules.

### DATA-002 — Master Template and Task Definitions

- **Purpose:** Store the single standard template and ordered definitions with name, default status, optional priority, and active state. Seed the exact 12 definitions in PRD-FR-002 in the specified order.
- **System of Record:** PostgreSQL.
- **Classification:** Internal (assumption).
- **Retention:** Customer-approved configuration and closeout policy (ARC-OQ-004).
- **Key Relationships:** One template has many definitions. Generation copies independent task values; no read-time dependency on current template values.

### DATA-003 — Delivery Cycles and Tasks

- **Purpose:** Store cycle start date, calendar period, and task sequence, origin, name, status, optional priority, optional owner and dates, notes, creation timestamp, and last update timestamp.
- **System of Record:** PostgreSQL.
- **Classification:** Confidential (assumption).
- **Retention:** Customer-approved pilot-record policy and explicit closeout decision (ARC-OQ-004).
- **Key Relationships:** A cycle belongs to one client and is unique by client, calendar year, and quarter. Tasks belong to one cycle and may reference one assignee. The cycle supplies client and period context. Use date-only fields for work dates and absolute timestamps for operational and change events.

### DATA-004 — Pilot Roster and Sessions

- **Purpose:** Map verified identity to the active roster and local role; maintain application session state.
- **System of Record:** EXT-001 for enterprise identity; PostgreSQL for roster, application roles, and sessions.
- **Classification:** Confidential for roster data and Restricted for session material (assumption).
- **Retention:** Customer identity and session policy; expire or revoke sessions per the approved configuration (ARC-OQ-003 and ARC-OQ-004).
- **Key Relationships:** A roster user can own tasks and have application sessions. A stable verified issuer and subject identify the user independently of display name or email.

### DATA-005 — Audit Events, Operational Logs, and Backups

- **Purpose:** Record accountable changes, support troubleshooting, and recover PostgreSQL data.
- **System of Record:** PostgreSQL for restricted audit events; approved platform log and backup services for their respective records.
- **Classification:** Confidential for audit events and operational logs, Restricted for backups containing session material (assumption).
- **Retention:** Apply the separately approved rules for audit, logs, and backups. Validate how closeout deletion interacts with backup expiry and future restores (ARC-OQ-004).
- **Key Relationships:** Audit references the actor, target and action without a task-note payload. Operational logs correlate by request ID. Backups inherit the strongest classification of included data.

### Data Migration

- **Required:** No.
- **Approach:** Initialize the database schema, seed the exact 12-task reusable template, and enter pilot clients and roster through approved setup. No historical import from the incumbent platform. Schema changes for later releases follow ARD-DEC-005.

## 10. Security Architecture

### ARD-SEC-001 — Identity and Least-Privilege Access

- **Related Requirements:** PRD-FR-004, PRD-FR-006, PRD-FR-007, PRD-FR-008, PRD-NFR-002

The implementation must:

- Enforce current role, roster, assignment, and permitted fields on protected requests. Apply Employee note restrictions in server response construction, not by hiding text after delivery.
- Use OIDC authorization code flow with PKCE and appropriate issuer, audience, signature, expiry, state, and nonce validation (proposed controls; ARC-OQ-003). Use an opaque Secure, HttpOnly session cookie, a SameSite policy compatible with the approved flow, and server-side CSRF protection for browser mutations (proposed controls; ARC-OQ-003).

The implementation must not:

- Trust browser-submitted roles, use an unverified identity to grant access, expose teammate notes to Employees, or provide safety-critical authorization solely through UI controls.

### ARD-SEC-002 — Data, Secrets, and Release Security

- **Related Requirements:** PRD-FR-008, PRD-NFR-002, PRD-NFR-003

The implementation must:

- Use HTTPS, store secrets outside source control, apply customer-approved encryption and operational access policies, and keep audit records restricted to approved personnel.
- Produce dependency and container scans and an SBOM for each release. Block unresolved Critical and High findings unless customer security approves a documented exception.
- Keep highly sensitive, regulated, and private client data out of the pilot. Require a customer security and privacy review before use with a changed data classification.

The implementation must not:

- Record credentials, tokens, session secrets, task note contents, or raw sensitive payloads in operational logs or audit events. Do not reuse live pilot data in hosted test.

### Security Controls

- **Authentication:** Customer-approved OIDC plus PostgreSQL sessions, verified across all three roles before launch.
- **Authorization:** Server-side role, record, and field policies; check the current roster and role on every protected request. Scope team work to the Administrator and Power User roles.
- **Secrets Management:** Inject environment-specific secrets using the approved platform mechanism. Confirm service identities, rotation, and secret-store integration with Customer IT (ARC-OQ-003).
- **Encryption:** Require HTTPS at ingress. Use encrypted transport to PostgreSQL and provider-managed encryption at rest for PostgreSQL, logs, and backups (proposed controls; ARC-OQ-002 and ARC-OQ-004). Verify deployed settings before launch.
- **Audit Logging:** Record actor, action, target and safe change details, timestamp, and outcome for the agreed audit events; restrict access and omit notes. Commit successful change events with their mutations so rollback does not leave a false success record (proposed implementation; ARC-OQ-004).
- **Dependency/CVE Scanning:** Require dependency and container scans for every release; unresolved Critical or High findings block release absent a documented customer security exception.
- **SBOM:** Required for each release; associate it with the exact release artifact.

## 11. Reliability, Performance, and Scalability

### ARD-OPS-001 — Browser View Responsiveness

- **Target:** Median navigation-to-usable time at or below approximately three seconds for each agreed typical list and task view, with approximately eight active users. No architectural cap at eight users; expansion to approximately 53 users does not require a pilot load test.
- **Validation Method:** Use hosted test and representative synthetic data. For each agreed view, measure from browser navigation until the data is visible and the view is usable. Record view-level medians, test conditions, and results; verify core flows in current Edge and Chrome. Review deployment and database limits for an unintended eight-user cap. Final profile is pending (ARC-OQ-007).

### ARD-OPS-002 — Generation Integrity

- **Target:** One committed cycle per client, calendar year, and quarter. A successful creation contains one task per active definition in the generation snapshot; a failed creation leaves zero partial cycle or task records.
- **Validation Method:** Run parallel submissions, retry after a successful submission, induce a controlled write failure during generation in hosted test, and verify rows, response links, and rollback. Compare earlier cycles and the template before and after new-cycle generation and cycle-local exceptions.

### ARD-OPS-003 — Recovery and Rollback

- **Target:** Redeploy the previous compatible web image following a failed release without restoring PostgreSQL. Recover data to a selected point within customer-approved maximum data loss and recovery time; values TBD (ARC-OQ-005).
- **Validation Method:** In hosted test, apply a representative compatible schema change, roll back the image, and verify core reads and writes. Separately restore PostgreSQL to a selected point using test markers; measure observed data loss and elapsed recovery time through application verification, then compare with approved limits.

### ARD-OPS-004 — Operational Detection

- **Target:** Detect sustained application or database failures and notify Customer IT under approved thresholds and routing; thresholds and windows TBD (ARC-OQ-005).
- **Validation Method:** Exercise a controlled hosted-test failure, verify the configured health signal, alert delivery, and request-ID correlation, and record recovery and alert clearance.

## 12. Observability

- **Logging:** Structured operational events for sign-in outcome, denied access, task-update outcome, and generation failure. Include timestamps, safe event codes, and correlation IDs. Keep the restricted audit trail separate from routine troubleshooting access.
- **Metrics:** Monitor application health, request latency and errors, and database health through customer-approved platform monitoring.
- **Tracing:** Correlate browser-visible request IDs to application events. Distributed tracing is not a pilot requirement.
- **Alerting:** Route sustained application or database failures to Customer IT. Define the specific thresholds, observation windows, destinations, and response owner before launch (ARC-OQ-005). These are operational alerts, not task reminders.
- **Sensitive Data Restrictions:** Exclude note contents, credentials, raw request bodies, OIDC codes and tokens, session identifiers, and secrets from logs. Limit access and apply approved retention.

## 13. Deployment Architecture

- **Environments:** Local development; hosted test with synthetic data for acceptance and recovery drills; isolated live pilot with separate PostgreSQL, identity configuration, and secrets. No additional staging environment was selected.
- **Deployment Model:** Customer-approved managed container platform, serving React and FastAPI from one web container per application instance under one HTTPS origin. PostgreSQL is separate. Transfer the application source and deployment instructions to the approved customer Git destination for customer-controlled operation.
- **Configuration Management:** Version-control nonsecret settings and schema migrations. Inject environment-specific configuration and secrets at deployment. Document the public origin, identity registration, database settings, and shared pilot time zone without embedding credentials. Confirm the initial Administrator bootstrap procedure before launch.
- **Rollback:** Use backward-compatible schema migrations within the rollback window. Keep the previous runnable image available and redeploy it without reverting PostgreSQL for application regressions. Enable PostgreSQL point-in-time recovery for data recovery and rehearse it separately in hosted test.
- **Infrastructure as Code:** Version-control definitions for hosted test and live pilot. Select the customer-approved tool after the managed service is confirmed (ARC-OQ-002). Include topology, database recovery configuration, and environment isolation in the handoff.

## 14. Testing Architecture

Required test levels:

- **Unit tests:** Quarter ordering, outstanding and resolved counts, due-date boundaries in the shared time zone, completion and reopening, and role and field allowlists.
- **Integration tests:** PostgreSQL generation, competing submissions, rollback on failure, template changes affecting future cycles only, inactive clients, reassignment, session and role freshness, and audit evidence.
- **Contract tests:** OpenAPI request and response validation, duplicate links, scoped responses that omit teammate notes, and OIDC callback and session handling against test configuration.
- **End-to-end tests:** Exercise the critical delivery scenarios in current Edge and Chrome: create the seeded 12-task cycle, assign and update tasks, handle Not Applicable and client-specific tasks, review progress and prior-work warnings, and create the next cycle without copying or cleanup. Use the agreed matched scenario in both tools to measure elapsed setup time to the same ready-to-start endpoint. The pilot app must be faster with no manual duplication or cleanup; retain the timing records and workflow evidence for the APAC Advisory lead.
- **Security tests:** Verify allowed and denied actions for each role through the UI and direct API requests; confirm denied mutations leave data unchanged. Verify teammate-note omission, roster and role changes on the next protected request, HTTPS, secret handling, and absence of prohibited data from logs and audit events.
- **Performance tests:** Measure per-view median browser responsiveness in hosted test using ARD-OPS-001. Rehearse rollback and restore using ARD-OPS-003.

Minimum quality expectations:

- **Coverage Threshold:** Report coverage without a numeric cutoff. Passing tests must cover every supported role boundary and critical delivery scenario.
- **Blocking Security Severity:** Missing dependency scans, container scans, or the SBOM block release. Unresolved Critical and High findings block release unless customer security approves a documented exception.
- **Required Build/Lint Checks:** Passing React and FastAPI lint checks, a successful production React build, and a runnable web container that serves the UI and API. Keep release evidence and the defect log; no Severity 1 defects may remain in agreed pilot workflows.

## 15. Architecture Constraints

- **ARC-CON-001** — Use the mandated React and FastAPI technology stack in Section 5.
- **ARC-CON-002** — Use PostgreSQL as the application system of record, with database-enforced client-quarter uniqueness and transactional generation.
- **ARC-CON-003** — Operate a same-origin web container on a customer-approved managed platform, with separate PostgreSQL, hosted test and live isolation, customer-controlled operation, and transfer to an approved Git destination.
- **ARC-CON-004** — Contain the pilot to the approximately six-week APAC Advisory trial for approximately eight users. Do not expand to global rollout, CRM, historical migration, or incumbent cutover as part of the pilot.
- **ARC-CON-005** — Do not require integrations beyond authentication and deployment. Document-platform feasibility cannot gate acceptance. Do not introduce destructive reset, automated status changes, task reminders, advanced BI, or enterprise-scale failover.
- **ARC-CON-006** — Exclude highly sensitive, regulated, and private client data. Require customer security and privacy review before any change in classification. Follow customer-approved retention for records, backups, and logs, with an explicit closeout decision for pilot records.
- **ARC-CON-007** — Require customer-approved sign-in, HTTPS, server-side authorization, and the security evidence in Section 14 before pilot release.

## 16. Risks and Trade-offs

| ID | Risk/Trade-off | Impact | Mitigation |
|---|---|---|---|
| ARC-RISK-001 | Customer hosting, identity, or repository approval arrives late | Delays hosted validation, onboarding, or handoff | Track approval gates separately; validate the portable container and isolated test setup while approvals are pending. |
| ARC-RISK-002 | Authorization differs across views or uses stale role or assignment data | Restricted notes or actions become available | Centralize policies; check current access on protected requests; test reassignment, role changes, and field omission directly. |
| ARC-RISK-003 | One shared database handles work and sessions | A database outage affects both sign-in continuity and delivery work | Monitor availability and database health, fail closed on access checks, and rehearse point-in-time recovery. |
| ARC-RISK-004 | Frontend and API releases are coupled | A defect in either layer can require rolling back both | Ship a tested image and keep the previous image usable with the migrated schema. |
| ARC-RISK-005 | Unmatched timing endpoints or unrepresentative test data | Misleading savings or response-time evidence | Approve one setup script, data profile, and ready-to-start endpoint before measurement. |
| ARC-RISK-006 | Recovery objectives or retention policies do not match the selected service | Launch gate fails, or data outlives the approved policy | Check capabilities during platform selection and verify restore, backup expiry, and the closeout procedure. |

## 17. Open Architecture Questions

| ID | Question | Owner | Status | Decision/Due Date |
|---|---|---|---|---|
| ARC-OQ-001 | Confirm document version, named architecture owner and contributors, document and approval dates, named approvers, repository areas, and final API naming/version conventions. Repository paths and metadata values are TBD. | Solution Architect and Engineering Lead | Open | Before architecture sign-off and feature specification handoff |
| ARC-OQ-002 | Which managed platform, PostgreSQL service and version, network and encryption configuration, infrastructure-as-code tool, Git destination, and transfer process will the customer approve? | Customer IT | Open | Platform and tooling before hosted setup; transfer process before handoff |
| ARC-OQ-003 | Confirm the OIDC provider and registrations, pilot roster and role assignments, first-Administrator bootstrap, session expiry and revocation settings, cookie policy, and secret provisioning and rotation. Proposed sign-in controls in Section 10 are assumptions pending review. | Customer IT and Security, with APAC Advisory lead | Open | Before hosted identity validation and pilot launch |
| ARC-OQ-004 | Confirm proposed data classifications and encryption settings, audit access and storage details, log and backup handling, per-type retention, and the closeout retention/deletion authority and procedure. | Customer IT and Security/Privacy | Open | Approve policy before launch; record the retain/delete decision at closeout |
| ARC-OQ-005 | What maximum data loss and recovery time are acceptable, and what monitoring thresholds, observation windows, notification routes, and support arrangements apply? Numeric objectives are TBD. | Customer IT | Open | Before hosted recovery and alert validation; verify before launch |
| ARC-OQ-006 | Confirm the shared time zone, final labels and client fields, initial defaults, and date validation. Confirm the proposed rules for empty templates, current-assignment-only Employee cycle access, dashboard scope, and active counts (assumptions from PRD OQ-003 through OQ-007 where applicable). | APAC Advisory lead | Open | Before the associated acceptance tests |
| ARC-OQ-007 | Confirm representative data, views, and workload for browser measurements; agree the matched incumbent timing script, ready-to-start endpoint, and evidence format. Confirm whether customer-required accessibility checks affect testing. | APAC Advisory lead and Engineering Lead | Open | Before performance and workflow acceptance testing |
| ARC-OQ-008 | Confirm the launch date, resource limits, and whether to assess non-blocking document-platform feasibility. No integration is assumed for the pilot. | Customer product and deployment stakeholders | Open | Launch details before launch; feasibility during pilot planning |

## 18. Feature Mapping

| Feature | Relevant Components | Decision IDs | Interface IDs | Security IDs |
|---|---|---|---|---|
| FEAT-001 | COMP-001, COMP-002, COMP-003, COMP-004, COMP-005, COMP-006 | ARD-DEC-001, ARD-DEC-002, ARD-DEC-004, ARD-DEC-006 | ARD-API-001, ARD-API-002 | ARD-SEC-001, ARD-SEC-002 |
| FEAT-002 | COMP-001, COMP-002, COMP-003, COMP-004, COMP-005, COMP-006 | ARD-DEC-002, ARD-DEC-003, ARD-DEC-004, ARD-DEC-006 | ARD-API-002, ARD-API-003 | ARD-SEC-001, ARD-SEC-002 |
| FEAT-003 | COMP-001, COMP-002, COMP-003, COMP-005, COMP-006 | ARD-DEC-001, ARD-DEC-003, ARD-DEC-004, ARD-DEC-005 | ARD-API-001, ARD-API-002 | ARD-SEC-001, ARD-SEC-002 |
| FEAT-004 | COMP-001, COMP-002, COMP-003, COMP-006 | ARD-DEC-001, ARD-DEC-003, ARD-DEC-005, ARD-DEC-006 | ARD-API-004 | ARD-SEC-001, ARD-SEC-002 |

## 19. Approval

| Role | Name | Decision | Date |
|---|---|---|---|
| Solution Architect | TBD (ARC-OQ-001) | Pending | TBD (ARC-OQ-001) |
| Security Reviewer | TBD (ARC-OQ-001) | Pending | TBD (ARC-OQ-001) |
| Engineering Lead | TBD (ARC-OQ-001) | Pending | TBD (ARC-OQ-001) |