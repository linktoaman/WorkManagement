import { expect, test } from '@playwright/test';
import { readFoundationSeed } from '../../support/foundation-seed';
import { readHostedEvidence } from '../../support/hosted-evidence';

const seed = readFoundationSeed('FAC-002');
const tags = { tag: ['@FEAT-000', '@FAC-002'] };

type Marker = { label: string; committedAt: string };
type Markers = Record<string, Marker>;
type Health = { status: number; body: Record<string, string> };
type Readback = { written: string; read: string };

test('Hosted test stays separate from live', tags, async () => {
  const drill = 'hosted-test-isolation';
  const expected = seed.pick('operationalOutcomes', drill);
  let observed: {
    test: Record<string, string>; live: Record<string, string>; drillDataTypes: string[];
  };

  await test.step('Given hosted test is provisioned with its own configuration and synthetic pilot data', async () => {
    observed = readHostedEvidence(drill);
  });
  await test.step('When an operator verifies the hosted test setup before a drill', async () => {
    expect(observed.test).toBeDefined();
    expect(observed.live).toBeDefined();
  });
  await test.step('Then the test origin, database, identity registration, and secrets are separate from live', async () => {
    for (const item of expected.separateFromLive) {
      expect(observed.test[item], `hosted-test ${item}`).toMatch(/\S/);
      expect(observed.live[item], `live ${item}`).toMatch(/\S/);
      if (item === 'origin') {
        expect(new URL(observed.test[item]).origin).not.toBe(new URL(observed.live[item]).origin);
      } else {
        expect(observed.test[item].trim()).not.toBe(observed.live[item].trim());
      }
    }
  });
  await test.step('And only synthetic pilot data is used in the drill', async () => {
    expect(observed.drillDataTypes.length).toBeGreaterThan(0);
    expect(observed.drillDataTypes.every((type) => type === 'synthetic')).toBe(expected.syntheticDataOnly && seed.synthetic);
  });
});

test('Rolling back to a compatible release preserves committed writes', tags, async () => {
  const drill = 'compatible-release-rollback';
  const expected = seed.pick('operationalOutcomes', drill);
  const [baseline, candidate] = expected.unchangedMarkers as string[];
  let observed: {
    before: { image: string; database: string; schema: string; markers: Markers };
    previousImage: string;
    databaseRestored: boolean;
    after: { image: string; database: string; schema: string; markers: Markers; readback: Readback };
  };

  await test.step('Given hosted test has a synthetic baseline marker and the previous release supports the current database schema', async () => {
    observed = readHostedEvidence(drill);
    expectMarker(observed.before.markers, baseline);
    expect(observed.before.schema).toMatch(/\S/);
    expect(observed.previousImage).toMatch(/\S/);
  });
  await test.step('And a synthetic marker has been committed while the candidate release is running', async () => {
    expect(observed.before.image).toMatch(/\S/);
    expect(observed.before.image).not.toBe(observed.previousImage);
    expectMarker(observed.before.markers, candidate);
    expect(Date.parse(observed.before.markers[candidate].committedAt)).toBeGreaterThan(Date.parse(observed.before.markers[baseline].committedAt));
  });
  await test.step('When an operator rolls back to the previous release without restoring the database', async () => {
    expect(observed.after.image).toBe(observed.previousImage);
    expect(observed.before.database).toMatch(/\S/);
    expect(observed.after.database).toBe(observed.before.database);
    expect(observed.databaseRestored).toBe(expected.databaseRestored);
  });
  await test.step('Then both committed markers remain readable and unchanged', async () => {
    for (const id of expected.unchangedMarkers) expect(observed.after.markers[id]).toEqual(observed.before.markers[id]);
  });
  await test.step('And the previous release can still write without downgrading the database schema', async () => {
    expect(observed.after.schema !== observed.before.schema).toBe(expected.schemaDowngraded);
    expectReadback(observed.after.readback, expected.previousReleaseCanWrite);
  });
});

test('A separate point-in-time restore recovers only the expected markers', tags, async () => {
  const drill = 'isolated-point-in-time-restore';
  const expected = seed.pick('operationalOutcomes', drill);
  let observed: {
    approval: string; pitrEnabled: boolean; beforeLoss: Markers; targetAt: string;
    incidentAt: string; recoveredPointAt: string; verifiedAt: string;
    runningBefore: string; runningAfter: string; restoredDatabase: string; restoredMarkers: Markers;
    health: Health; readback: Readback;
    objectives: { rtoMs: number; rpoMs: number };
    report: { id: string; rollbackId: string; recoveryTimeMs: number; dataLossMs: number; metRto: boolean; metRpo: boolean };
  };

  await test.step('Given the recovery objectives are approved and point-in-time recovery is enabled in hosted test', async () => {
    observed = readHostedEvidence(drill);
    expect(observed.approval).toMatch(/\S/);
    expect(observed.pitrEnabled).toBe(true);
    expect(observed.objectives.rtoMs).toBeGreaterThan(0);
    expect(observed.objectives.rpoMs).toBeGreaterThanOrEqual(0);
  });
  await test.step('And synthetic recovery markers were committed before and after a known recovery point', async () => {
    const target = Date.parse(observed.targetAt);
    const seedTarget = Date.parse(expected.restoreTargetAt);
    for (const id of expected.presentMarkers) {
      expectMarker(observed.beforeLoss, id);
      expect(Date.parse(seed.pick('databaseMarkers', id).committedAt)).toBeLessThan(seedTarget);
      expect(Date.parse(observed.beforeLoss[id].committedAt)).toBeLessThan(target);
    }
    for (const id of expected.absentMarkers) {
      expectMarker(observed.beforeLoss, id);
      expect(Date.parse(seed.pick('databaseMarkers', id).committedAt)).toBeGreaterThan(seedTarget);
      expect(Date.parse(observed.beforeLoss[id].committedAt)).toBeGreaterThan(target);
    }
  });
  await test.step('When an operator rehearses recovery after a controlled data loss by restoring to the chosen point in an isolated database', async () => {
    expect(Date.parse(observed.targetAt)).toBeLessThan(Date.parse(observed.incidentAt));
    expect(Date.parse(observed.recoveredPointAt)).toBeLessThanOrEqual(Date.parse(observed.targetAt));
    expect(Date.parse(observed.verifiedAt)).toBeGreaterThanOrEqual(Date.parse(observed.incidentAt));
    expect(observed.restoredDatabase).toMatch(/\S/);
    expect(observed.restoredDatabase).not.toBe(observed.runningBefore);
  });
  await test.step('Then the earlier marker is present and the later marker is absent from the restored database', async () => {
    for (const id of expected.presentMarkers) expect(observed.restoredMarkers[id]).toEqual(observed.beforeLoss[id]);
    for (const id of expected.absentMarkers) expect(observed.restoredMarkers).not.toHaveProperty(id);
  });
  await test.step('And the running database is not replaced by the restore', async () => {
    expect(observed.runningBefore).toMatch(/\S/);
    expect(observed.runningAfter !== observed.runningBefore).toBe(expected.runningDatabaseReplaced);
  });
  await test.step('And the isolated workspace reports readiness and supports reads and writes', async () => {
    const expectedHealth = seed.pick('healthResponses', expected.isolatedHealthResponse);
    expect(observed.health.status).toBe(expectedHealth.status);
    expect(observed.health.body).toEqual(expectedHealth.body);
    expectReadback(observed.readback, expected.isolatedReadsAndWritesSucceed);
  });
  await test.step('And the operator records recovery time and data loss against the approved objectives separately from the release rollback', async () => {
    const recoveryTime = Date.parse(observed.verifiedAt) - Date.parse(observed.incidentAt);
    const dataLoss = Date.parse(observed.incidentAt) - Date.parse(observed.recoveredPointAt);
    expect(dataLoss).toBeGreaterThanOrEqual(0);
    expect(observed.report.id).toMatch(/\S/);
    expect(observed.report.rollbackId).toMatch(/\S/);
    expect(observed.report.id !== observed.report.rollbackId).toBe(expected.evidenceRecordedSeparatelyFromRollback);
    expect(observed.report.recoveryTimeMs).toBe(recoveryTime);
    expect(observed.report.dataLossMs).toBe(dataLoss);
    expect(observed.report.metRto).toBe(recoveryTime <= observed.objectives.rtoMs);
    expect(observed.report.metRpo).toBe(dataLoss <= observed.objectives.rpoMs);
  });
});

test('A controlled readiness failure alerts the approved responder without leaking private data', tags, async () => {
  const drill = 'readiness-failure-alert';
  const expected = seed.pick('operationalOutcomes', drill);
  let observed: {
    approval: string; route: string; responder: string; thresholdMs: number;
    outageStartedAt: string; restoredAt: string; requestAt: string; responseAt: string;
    failure: Health & { requestIdHeader: string };
    notification: { route: string; responder: string; receivedAt: string };
    event: { event: string; requestId: string; timestamp: string; status: number; code: string };
    leakCounts: Record<string, number>; recovery: Health; clearedAt: string;
  };

  await test.step('Given hosted test has an approved alert rule and notification route for a database readiness failure', async () => {
    observed = readHostedEvidence(drill);
    for (const value of [observed.approval, observed.route, observed.responder]) expect(value).toMatch(/\S/);
    expect(observed.thresholdMs).toBeGreaterThan(0);
  });
  await test.step('When an operator makes the test database temporarily unreachable long enough to trigger the rule and checks service health', async () => {
    expect(Date.parse(observed.restoredAt) - Date.parse(observed.outageStartedAt)).toBeGreaterThanOrEqual(observed.thresholdMs);
    expect(Date.parse(observed.requestAt)).toBeGreaterThanOrEqual(Date.parse(observed.outageStartedAt));
    expect(Date.parse(observed.responseAt)).toBeLessThanOrEqual(Date.parse(observed.restoredAt));
  });
  await test.step('Then the service safely reports temporary unavailability with a request reference', async () => {
    const expectedHealth = seed.pick('healthResponses', expected.failureResponse);
    expect(observed.failure.status).toBe(expectedHealth.status);
    expect(observed.failure.requestIdHeader).toMatch(/\S/);
    expect(observed.failure.body).toEqual({ ...expectedHealth.body, requestId: observed.failure.requestIdHeader });
  });
  await test.step('And the approved monitoring route notifies the designated responder', async () => {
    expect(observed.notification.route === observed.route && observed.notification.responder === observed.responder)
      .toBe(expected.approvedMonitoringNotifiesDesignatedResponder);
    expect(Date.parse(observed.notification.receivedAt)).toBeGreaterThanOrEqual(Date.parse(observed.outageStartedAt));
  });
  await test.step('And the operator can match the request reference to the recorded failure without exposing credentials or private request data', async () => {
    const { event, status, code } = expected.expectedSafeEvent;
    expect(observed.event).toMatchObject({ event, status, code, requestId: observed.failure.requestIdHeader });
    expect(Date.parse(observed.event.timestamp)).toBeGreaterThanOrEqual(Date.parse(observed.requestAt));
    expect(Date.parse(observed.event.timestamp)).toBeLessThanOrEqual(Date.parse(observed.responseAt));
    for (const field of expected.logsDoNotContain) expect(observed.leakCounts[field], field).toBe(0);
  });
  await test.step('And service health returns to ready and the alert clears after database access is restored', async () => {
    const healthy = seed.pick('healthResponses', expected.recoveredResponse);
    expect(observed.recovery.status).toBe(healthy.status);
    expect(observed.recovery.body).toEqual(healthy.body);
    expect(Date.parse(observed.clearedAt) >= Date.parse(observed.restoredAt)).toBe(expected.alertClearsOnRecovery);
    expect(Date.parse(observed.clearedAt)).toBeGreaterThanOrEqual(Date.parse(observed.notification.receivedAt));
  });
});

function expectReadback(readback: Readback, expectedSuccess: boolean) {
  expect(readback.written).toMatch(/\S/);
  expect(readback.read === readback.written).toBe(expectedSuccess);
}

function expectMarker(markers: Markers, id: string) {
  expect(markers[id]).toMatchObject({ label: seed.pick('databaseMarkers', id).label });
  expect(Number.isFinite(Date.parse(markers[id].committedAt))).toBe(true);
}
