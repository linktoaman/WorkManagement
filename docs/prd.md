# Product Requirements Document (PRD)

## Document Metadata

- **Product/Application:** Recurring Advisory Work Management Pilot
- **Document ID:** PRD-RECURRING-ADVISORY
- **Version:** TBD
- **Status:** Draft
- **Owner:** Designated customer APAC Advisory lead (name TBD)
- **Contributors:** TBD
- **Last Updated:** TBD

---

## 1. Executive Summary

Build a web-based work management application for the Australia/APAC Advisory team at a mid-market retail company. The pilot will run for approximately six weeks with approximately eight users. It will test whether the team can run recurring client delivery using a reusable task template, while keeping client-specific changes within each delivery cycle.

The primary acceptance scenario is creating the next quarter's work from the master template faster than in the incumbent tool, without copying or cleaning up a prior cycle. The pilot does not commit the customer to a global rollout, historical migration, or production cutover.

## 2. Problem Statement

Advisory staff currently duplicate boards for each new delivery period, rename them, reset dates, and remove or modify old information. They repeat essentially the same setup across clients, with limited automation and inconsistent practices across regions. The existing workflow documents the manual steps, but no measured setup-time baseline is available. The pilot will establish one through a matched comparison with the incumbent tool.

## 3. Product Vision

The team starts each quarter from a maintained standard rather than the last quarter's board. Authorized users generate a clean set of tasks, assign and adapt the work for each client, and see what is complete, outstanding, blocked, or overdue. Teams can begin a new quarter while earlier work remains open, without losing sight of that work or altering prior records.

## 4. Goals and Success Measures

### 4.1 Goals

- Eliminate manual board duplication and cleanup from new-quarter setup.
- Run the agreed client delivery workflow end to end, including assignment, task updates, exceptions, and progress review.
- Give each role enough access to do its work without exposing restricted notes or administrative functions.
- Equip the customer APAC Advisory lead to make a Go, Iterate, or Stop decision.

### 4.2 Success Measures

| ID | Measure | Baseline | Target | Measurement Method |
|---|---|---|---|---|
| KPI-001 | Elapsed time to set up the next quarter | Measured setup time in the incumbent tool for the matched scenario | Pilot setup is faster and requires no manual duplication or cleanup | Use the same client, quarter, workflow, and ready-to-start endpoint in both tools. Record elapsed time and manual steps. Agree the comparison script before timing. |
| KPI-002 | End-to-end readiness for the agreed pilot scenarios | Incumbent tool supports the current workflow; no pilot app result yet | Agreed scenarios run in the pilot app without needing the incumbent tool; no Severity 1 defects remain in those workflows | Run the user journeys and Must-priority acceptance tests; review the defect log. |
| KPI-003 | Role and exception handling | No pilot app test result yet | All agreed role checks pass; cycle-specific changes leave the master template unchanged | Test allowed and denied actions with each role and compare the template and prior-cycle data before and after the tests. |

## 5. Scope

### 5.1 In Scope

- **Must:** Lightweight client records, current and prior cycles, one reusable standard task template, and on-demand quarterly task generation.
- **Must:** Task assignment and reassignment, status, optional priority, dates, notes, client-specific tasks, and Not Applicable handling.
- **Must:** Authentication and three roles, My Work, Team View, client delivery detail, and a basic operational dashboard.
- **Could:** Assess a link or integration with the customer's document platform. This cannot block pilot acceptance.

### 5.2 Out of Scope

- Destructive cycle reset, manual board cloning, CRM functionality, and full incumbent feature parity.
- Historical migration, production cutover, global rollout, workflows outside APAC Advisory, and regional or multilingual configurations beyond the pilot.
- Document repository, version management, complex attachments, and required document-platform integration.
- Reminders, alerts, Teams or email notifications, automatic task status changes or archival, employee-availability integration, advanced automation and BI, native mobile apps, and enterprise-scale disaster recovery or multi-region failover.

## 6. Personas and Users

### PERSONA-001 — Administrator

- **Description:** Pilot administrator responsible for users, roles, the master template, and client records; may also manage all delivery work.
- **Primary Need:** Standardize recurring work and control who can access it.
- **Key Pain Point:** Repeated board setup makes it hard to maintain a consistent workflow.

### PERSONA-002 — Power User

- **Description:** Advisory team member who coordinates work across clients and colleagues without system administration access.
- **Primary Need:** Generate cycles, assign work, handle exceptions, and monitor team progress.
- **Key Pain Point:** Preparing new boards and checking ownership and progress across clients takes manual effort.

### PERSONA-003 — Employee / Advisor

- **Description:** Advisory team member who carries out and updates assigned delivery tasks.
- **Primary Need:** Find assigned work, update it quickly, and see where it fits in the delivery cycle.
- **Key Pain Point:** Repeated boards and inconsistent setup make it harder to find current work and understand what remains.

## 7. Assumptions and Dependencies

### Assumptions

- ASM-001 — The pilot starts with approximately eight Australia/APAC Advisory users and runs for approximately six weeks (assumption from the source pilot plan).
- ASM-002 — Client names, work metadata, notes, and user work information are suitable for the pilot; no highly sensitive, regulated, or private client data is intentionally stored (assumption).
- ASM-003 — An empty cycle is not considered complete; cycle creation is blocked if the template has no active tasks (assumption; see OQ-005).
- ASM-004 — Employees cannot navigate to a cycle unless they currently have an assigned task in it, and the aggregate team dashboard is restricted to Administrators and Power Users (assumption; see OQ-006).

### Dependencies

- DEP-001 — The customer approves the authentication method and environment before pilot launch and provides the pilot roster and role assignments.
- DEP-002 — Development and testing use an agreed secure environment. The customer provides an approved Git destination and confirms how it will deploy or operate the application.
- DEP-003 — The designated customer APAC Advisory lead approves the timing script, accepts pilot results, and owns the Go, Iterate, or Stop decision.
- DEP-004 — The customer selects one shared pilot time zone before validating overdue behavior.

## 8. Functional Requirements

### PRD-FR-001 — Client Records

- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-001, PERSONA-002

**Requirement**

The system shall let Administrators create and edit basic client records and mark them active or inactive. Administrators and Power Users shall be able to find clients and view their current and prior delivery cycles. Client records are not CRM records.

**Business Rationale**

The team needs a stable place to find each client's work across quarters.

**Acceptance Criteria**

1. An Administrator saves a client name, edits it, and can open the client's current and prior cycles. A Power User can view those cycles but cannot edit the client record.
2. After an Administrator marks a client inactive, neither an Administrator nor a Power User can create a new cycle for it. Existing cycles remain visible and editable under the usual role rules.

### PRD-FR-002 — Reusable Master Template

- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-001

**Requirement**

The system shall provide one reusable master template. Administrators shall be able to add task definitions and edit their names, sequence, default status, optional default priority, and active state. Only active definitions generate tasks. Template edits shall apply to future generations only. Status and priority lists are fixed: Not Started, In Progress, Blocked, Complete, and Not Applicable; and Low, Medium, and High, respectively. Administrators configure template defaults, not the lists.

**Business Rationale**

The team can maintain its standard workflow without hard-coding it or changing work already created.

**Acceptance Criteria**

1. The initial template generates these 12 tasks in order:
   1. Initial Slide / Platform Check-In
   2. Platform Pre-Meeting
   3. Schedule Presentation and Advisory Owner Update
   4. Account Team Meeting to Review Data Story
   5. Delivery Creation Including Executive Summary and Draft Recommendations
   6. Review Draft Delivery Assets
   7. Implement Final Changes / Data and Commentary Review
   8. Review Final Document Including Recommendations and Actions
   9. Upload Recommendations, Actions, and Assets
   10. Share Final Delivery Asset with Client
   11. Presentation Preparation
   12. Deliver Presentation
2. After an Administrator adds, reorders, renames, deactivates, or changes the defaults of a definition, a newly generated cycle reflects the active template; an existing cycle retains its task data and sequence.
3. No role can add, rename, or retire a status or priority value. A task can have no priority.

### PRD-FR-003 — Generate a Quarterly Cycle

- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-001, PERSONA-002

**Requirement**

The system shall let an Administrator or Power User select an active client, calendar quarter and year, cycle start date, and the standard template, then create the cycle and its tasks together. The quarter is independent of the start date. The system shall prevent duplicate client-quarter-year cycles and warn, without blocking creation, when the same client has unfinished work in any earlier quarter.

**Business Rationale**

Fresh generation removes the need to copy or clean a prior board and allows overlapping delivery periods.

**Acceptance Criteria**

1. Creating a cycle generates one independent task per active definition in template order, using the configured default status and optional priority. Task owners, start dates, and due dates are blank. The selected start date is stored on the cycle, even if it falls outside the selected quarter.
2. A duplicate attempt, including a retry or concurrent submission, leaves only one cycle for the client and quarter and shows a link to the existing cycle.
3. Before creation, the warning lists every earlier cycle for that client with unfinished work and the outstanding count for each. It omits resolved cycles, later cycles, and other clients. Continuing generates the new cycle without changing any prior cycle or carrying over its owners, dates, notes, or client-specific tasks.
4. If task generation fails, the user sees that creation did not succeed; no partial cycle or partial task set is left behind. If there are no active template tasks, show an explanation instead of creating an empty cycle (assumption; OQ-005).

### PRD-FR-004 — Maintain and Assign Tasks

- **Priority:** Must
- **Feature:** FEAT-002
- **Persona:** PERSONA-001, PERSONA-002, PERSONA-003

**Requirement**

The system shall track task name, client, delivery quarter and year, status, optional priority, owner, start date, due date, notes, created date, and last updated date. Administrators and Power Users shall be able to edit tasks and assign or reassign them to pilot users. Employees shall be able to update status, start and due dates, and notes on their own assigned tasks, including marking them Complete, but shall not set Not Applicable or change ownership, task name, or priority.

**Acceptance Criteria**

1. An Administrator or Power User assigns an unassigned task and then reassigns it to another pilot user. My Work reflects the new owner and the task retains its original created date.
2. An Employee changes dates, adds a note, and marks an assigned task Complete. The saved values persist on reopening and the last updated date reflects the edit.
3. An Employee cannot assign or reassign a task, change its name or priority, set Not Applicable, or update another user's task. Failed attempts do not alter stored data.

### PRD-FR-005 — Client-Specific Exceptions and Cycle Progress

- **Priority:** Must
- **Feature:** FEAT-002
- **Persona:** PERSONA-001, PERSONA-002, PERSONA-003

**Requirement**

The system shall let Administrators and Power Users add tasks to an individual cycle and mark its standard tasks Not Applicable. Cycle progress shall treat Complete and Not Applicable tasks as resolved and all other statuses as outstanding. A cycle shall show as complete when all its tasks are resolved; progress shall recalculate when work is added or reopened. Corrections are made at task level, with no cycle reset.

**Acceptance Criteria**

1. Adding a client-specific task and marking a standard task Not Applicable changes only the selected cycle; the master template, other cycles, and tasks generated for the next quarter are unchanged by those exceptions.
2. When the last outstanding task becomes Complete or Not Applicable, the cycle shows as complete. Adding an unfinished task or reopening one makes it incomplete again without a separate close or reopen action.
3. Employees cannot add client-specific tasks or mark tasks Not Applicable. No role is offered a cycle reset that replaces the task set.

### PRD-FR-006 — My Work and Client Delivery Detail

- **Priority:** Must
- **Feature:** FEAT-003
- **Persona:** PERSONA-001, PERSONA-002, PERSONA-003

**Requirement**

The system shall provide My Work for assigned tasks and a client delivery detail view showing task sequence, progress, ownership, and dates. An Employee opening a cycle containing an assigned task shall see the full sequence but only notes on their own assigned tasks. Administrators and Power Users shall see task notes across the pilot team.

**Acceptance Criteria**

1. A signed-in user filters My Work by client, status, due date, and delivery period and sees only their own matching assignments.
2. An Employee can open an assigned task's cycle and see the sequence and progress, including teammates' task status, ownership, and dates. Teammates' notes are absent from both the rendered view and responses returned to the Employee.
3. An Employee cannot open a cycle in which they have no assigned task (assumption; OQ-006).

### PRD-FR-007 — Team View and Operational Dashboard

- **Priority:** Must
- **Feature:** FEAT-003
- **Persona:** PERSONA-001, PERSONA-002

**Requirement**

The system shall provide a Team View filterable by client, owner, status, delivery period, and due date, plus a dashboard filterable by client, delivery period, and owner. The dashboard shall show active, completed, in-progress, blocked, and overdue task counts. Active means outstanding work for reporting (assumption; OQ-007). An outstanding task with a due date becomes overdue after that date ends in the shared pilot time zone.

**Acceptance Criteria**

1. Administrators and Power Users can filter Team View and dashboard results. Counts match the filtered test data; Complete counts only Complete, while Not Applicable is resolved but not counted as Complete. In Progress and Blocked can also count as active and overdue.
2. An unfinished task with today's due date is not overdue before local day-end in the pilot time zone and becomes overdue once the next day starts there, regardless of the viewer's location. Tasks with no due date, Complete tasks, and Not Applicable tasks are not overdue.
3. An Employee cannot access the team-wide view or dashboard (dashboard restriction is an assumption; OQ-006).

### PRD-FR-008 — Sign-In and Role Administration

- **Priority:** Must
- **Feature:** FEAT-004
- **Persona:** PERSONA-001, PERSONA-002, PERSONA-003

**Requirement**

The system shall require authentication and enforce Administrator, Power User, and Employee permissions on the server. Only Administrators shall manage pilot users and roles or access system administration. Sign-in technology remains open during development; customer approval and verification of all three roles are required before launch.

**Acceptance Criteria**

1. An unauthenticated request cannot read or change client, cycle, task, or user data.
2. An Administrator can manage pilot users and their role assignments. A Power User can create cycles and manage team work but cannot manage users, roles, the template, client records, or application administration.
3. For each role, tests exercise both permitted actions and denied actions through the UI and direct requests. Hidden controls are not treated as authorization; denied requests return no restricted data and make no changes.

## 9. Non-Functional Requirements

### PRD-NFR-001 — Pilot Responsiveness and Scale

- **Category:** Performance
- **Priority:** Must

**Requirement**

Typical list and task views shall load in approximately two to three seconds under representative usage by approximately eight pilot users. The design shall not impose an eight-user limit that prevents later expansion to approximately 53 users.

**Acceptance Criteria**

1. Measure typical list and task loads under the agreed pilot test profile and demonstrate load times within approximately three seconds. Record the measurement conditions and results. A 53-user load test is not a pilot acceptance requirement.

### PRD-NFR-002 — Secure Deployment

- **Category:** Security
- **Priority:** Must

**Requirement**

The pilot shall use HTTPS, authenticated access, and server-side authorization. Secrets shall not be stored in source code.

**Acceptance Criteria**

1. Verify HTTPS in the deployed environment, check that secrets are provided outside the repository, and pass role tests for all three roles using the customer-approved sign-in method before pilot launch.

### PRD-NFR-003 — Privacy-Aware Logging

- **Category:** Privacy
- **Priority:** Must

**Requirement**

The system shall provide basic operational logging without exposing sensitive payloads. A change to the pilot data classification shall trigger a customer security and privacy review before use with that data.

**Acceptance Criteria**

1. Inspect logs from representative sign-in, task updates, denied access, and generation failures. Logs are useful for troubleshooting and do not contain credentials, secrets, or task note contents.

### PRD-NFR-004 — Supported Browsers

- **Category:** Availability
- **Priority:** Must

**Requirement**

The pilot's core workflows shall be usable on current Microsoft Edge and Google Chrome, with primary actions available from the relevant task, client, cycle, or work view.

**Acceptance Criteria**

1. In each supported browser, testers can find assigned work, update status, create a cycle, add or reassign a task, and review progress without switching tools or using an administrative workaround.

## 10. User Journeys

### JOURNEY-001 — Start the Next Quarter

1. An Administrator configures the reusable template. An Administrator or Power User opens an active client and selects the next quarter, start date, and standard template.
2. If earlier quarters have outstanding tasks, the creator reviews the warning and continues. The application creates a fresh task set and leaves earlier cycles unchanged.
3. The creator assigns tasks and verifies the new cycle against the agreed timing script. Repeat the matched setup in the incumbent tool to establish the baseline. This is the primary pilot acceptance journey.

**Related Requirements:** PRD-FR-001, PRD-FR-002, PRD-FR-003, PRD-FR-004, PRD-NFR-004

### JOURNEY-002 — Run a Cycle and Handle Exceptions

1. An Employee finds assigned work in My Work, opens the cycle for context, updates dates and notes, and completes a task.
2. An Administrator or Power User reassigns work as needed, adds a client-specific task, and marks an unsuitable standard task Not Applicable without changing the template.
3. The team reviews ownership, overdue work, and cycle progress. Once all tasks are resolved, the cycle shows as complete; new unfinished work makes it incomplete again.

**Related Requirements:** PRD-FR-004, PRD-FR-005, PRD-FR-006, PRD-FR-007, PRD-NFR-001

### JOURNEY-003 — Onboard Pilot Users and Verify Access

1. The customer approves the sign-in method and provides the pilot roster. An Administrator configures role assignments.
2. Each role signs in and performs its permitted workflow. Testers confirm that restricted actions and data are unavailable, including teammate notes for Employees and role administration for Power Users.

**Related Requirements:** PRD-FR-006, PRD-FR-007, PRD-FR-008, PRD-NFR-002, PRD-NFR-003

## 11. Feature Breakdown

### FEAT-001 — Clients, Template, and Cycles

- **Summary:** Maintain client records and generate independent quarterly cycles from the reusable template.
- **Priority:** Must
- **Related Requirements:** PRD-FR-001, PRD-FR-002, PRD-FR-003, PRD-NFR-004
- **Expected Spec File:** `specs/FEAT-001-clients-template-cycles.spec.md`

### FEAT-002 — Task Execution and Exceptions

- **Summary:** Assign and update tasks, handle client-specific exceptions, and derive cycle completion.
- **Priority:** Must
- **Related Requirements:** PRD-FR-004, PRD-FR-005, PRD-NFR-004
- **Expected Spec File:** `specs/FEAT-002-task-execution-exceptions.spec.md`

### FEAT-003 — Work Views and Progress

- **Summary:** Provide My Work, cycle detail, Team View, and operational reporting.
- **Priority:** Must
- **Related Requirements:** PRD-FR-006, PRD-FR-007, PRD-NFR-001, PRD-NFR-004
- **Expected Spec File:** `specs/FEAT-003-work-views-progress.spec.md`

### FEAT-004 — Authentication and Permissions

- **Summary:** Protect pilot data and actions through authenticated, role-based access.
- **Priority:** Must
- **Related Requirements:** PRD-FR-008, PRD-NFR-002, PRD-NFR-003
- **Expected Spec File:** `specs/FEAT-004-authentication-permissions.spec.md`

## 12. Constraints

- CON-001 — Limit the pilot to the Australia/APAC Advisory team and the agreed recurring delivery workflow. Material expansion is a scope change or post-pilot enhancement.
- CON-002 — No integrations are required beyond what is needed for authentication and deployment. Document-platform feasibility cannot gate acceptance.
- CON-003 — The customer controls deployment or operation after handoff. Design and test in the agreed secure environment and transfer code only to a customer-approved destination.
- CON-004 — Keep highly sensitive, regulated, and private client data out of the pilot. A change in classification requires customer security and privacy review.

## 13. Risks

| ID | Risk | Impact | Likelihood | Mitigation |
|---|---|---|---|---|
| RISK-001 | Inconsistent timing endpoints produce a misleading comparison | High | Medium (assumption) | Agree one script and ready-to-start endpoint before measuring both tools; record elapsed time and manual steps. |
| RISK-002 | Different views or direct requests expose restricted notes or configuration | High | TBD (OQ-008) | Test allowed and denied access for all roles and verify restricted fields are not returned in responses. |
| RISK-003 | Identity or repository approval delays launch or handoff | High | TBD (OQ-008) | Confirm customer decisions at the relevant gates while keeping implementation and transfer mechanisms open during development. |
| RISK-004 | The pilot is judged against incumbent feature parity instead of the agreed workflow | Medium | TBD (OQ-008) | Use the agreed scenarios as acceptance evidence; keep migration and integrations outside the pilot gate. |

## 14. Open Questions

| ID | Question | Owner | Status | Decision/Due Date |
|---|---|---|---|---|
| OQ-001 | Which sign-in method and hosting environment will the customer approve, and who are the pilot users and their assigned roles? | Customer IT and APAC Advisory lead | Open | Before pilot launch |
| OQ-002 | What Git destination, transfer procedure, and customer deployment process will be used? | Customer IT | Open | Before handoff |
| OQ-003 | Which shared time zone governs overdue calculations? | APAC Advisory lead | Open | Before overdue acceptance testing |
| OQ-004 | What final client fields and field labels, initial template defaults, and task date validation rules should the pilot use? Status and priority values are already fixed. | APAC Advisory lead | Open | Before associated acceptance tests |
| OQ-005 | Confirm the proposed validation: should a template with no active definitions block generation? | APAC Advisory lead | Open | Before cycle acceptance testing |
| OQ-006 | Confirm the proposed access boundaries: should Employees have no access to cycles without a current assignment and no aggregate team dashboard access? | APAC Advisory lead | Open | Before role acceptance testing |
| OQ-007 | Confirm that dashboard active means outstanding work, including Blocked and excluding Complete and Not Applicable. | APAC Advisory lead | Open | Before dashboard acceptance testing |
| OQ-008 | What are the risk likelihood ratings, pilot launch date, available budget or resource limits, support arrangements, and any customer-required accessibility checks? | Customer product and deployment stakeholders | Open | Before pilot launch |
| OQ-009 | What exact setup steps and completion point will be timed, what test data will represent pilot usage, and how will acceptance evidence be recorded? | APAC Advisory lead | Open | Before timing and acceptance testing |
| OQ-010 | Will document-platform feasibility be assessed as a non-blocking stretch item? | APAC Advisory lead | Open | During pilot planning |

## 15. Release and Rollout Considerations

- **Target Release:** Contained six-week pilot; launch date to be confirmed in OQ-008.
- **Rollout Approach:** Start with approximately eight Australia/APAC Advisory users. Approve the environment and sign-in method, confirm the roster, and verify all roles before launch. At the end of the pilot, the designated customer APAC Advisory lead reviews the matched timing comparison, workflow tests, and defect log and makes a Go, Iterate, or Stop decision.
- **Migration Considerations:** Start without full historical migration or incumbent production cutover. Seed the reusable 12-task template and create pilot client records in the application.
- **Training/Support Considerations:** Use the pilot journeys to introduce each role to its workflow. Provide deployment instructions and transfer the application code to the customer-approved Git destination. Confirm pilot support arrangements before launch.

## 16. Definition of Product Success

The product is successful when:

- An Administrator or Power User creates the next quarterly cycle from the master template faster than the matched incumbent setup, with no manual board duplication or cleanup and no alteration of prior work.
- Pilot users execute the agreed workflow without the incumbent tool, handle client-specific exceptions without editing the master template, and identify assigned, completed, outstanding, overdue, and client-level work.
- All Must-priority requirements are accepted, and no Severity 1 defect remains in the agreed pilot workflows.
- Required quality, security, privacy, and role outcomes are evidenced, and the designated APAC Advisory lead has enough evidence to make the rollout decision.

## 17. Approval

| Role | Name | Decision | Date |
|---|---|---|---|
| Product Owner | TBD | Pending | TBD |
| Business Sponsor | TBD | Pending | TBD |
| Customer APAC Advisory Lead — Pilot Acceptance Owner | TBD | Pending | TBD |