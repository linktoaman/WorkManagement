Feature: FEAT-000 Pilot Foundation

  @FEAT-000 @FAC-001
  Scenario: The workspace and service health are available from one origin
    Given the pilot is running with a healthy database
    When a pilot user opens the workspace and checks service health from the same origin
    Then the workspace loads and the service reports that it is ready
    And neither check requires a different origin

  @FEAT-000 @FAC-001
  Scenario: Pilot users can operate the workspace without a mouse in Chrome and Edge
    Given the workspace is open in the current stable release of both Chrome and Edge
    When a pilot user tabs through the workspace and activates its controls using only the keyboard in each browser
    Then keyboard focus is visible and moves in a logical order in both browsers
    And the skip link moves focus to the main content
    And the pilot user can change the theme and activate the Workspace navigation link

  @FEAT-000 @FAC-002
  Scenario: Hosted test stays separate from live
    Given hosted test is provisioned with its own configuration and synthetic pilot data
    When an operator verifies the hosted test setup before a drill
    Then the test origin, database, identity registration, and secrets are separate from live
    And only synthetic pilot data is used in the drill

  @FEAT-000 @FAC-002
  Scenario: Rolling back to a compatible release preserves committed writes
    Given hosted test has a synthetic baseline marker and the previous release supports the current database schema
    And a synthetic marker has been committed while the candidate release is running
    When an operator rolls back to the previous release without restoring the database
    Then both committed markers remain readable and unchanged
    And the previous release can still write without downgrading the database schema

  @FEAT-000 @FAC-002
  Scenario: A separate point-in-time restore recovers only the expected markers
    Given the recovery objectives are approved and point-in-time recovery is enabled in hosted test
    And synthetic recovery markers were committed before and after a known recovery point
    When an operator rehearses recovery after a controlled data loss by restoring to the chosen point in an isolated database
    Then the earlier marker is present and the later marker is absent from the restored database
    And the running database is not replaced by the restore
    And the isolated workspace reports readiness and supports reads and writes
    And the operator records recovery time and data loss against the approved objectives separately from the release rollback

  @FEAT-000 @FAC-002
  Scenario: A controlled readiness failure alerts the approved responder without leaking private data
    Given hosted test has an approved alert rule and notification route for a database readiness failure
    When an operator makes the test database temporarily unreachable long enough to trigger the rule and checks service health
    Then the service safely reports temporary unavailability with a request reference
    And the approved monitoring route notifies the designated responder
    And the operator can match the request reference to the recorded failure without exposing credentials or private request data
    And service health returns to ready and the alert clears after database access is restored
