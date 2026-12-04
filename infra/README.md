# Hosted infrastructure baseline

`compose.yaml` is for local development only. No hosted provider, PostgreSQL
version, IaC tool or deployment has been approved or provisioned here. Customer
IT must resolve ARC-OQ-002 before hosted setup. See the
[pilot operations runbook](../docs/pilot-operations.md) for the remaining gates.

After approval, version-control the hosted IaC in this area and deliver it via
the approved customer Git destination. Review changes with Customer IT; keep the
tool's state and plans in approved restricted, encrypted storage, not Git. Do
not put identities' secrets, connection credentials, or key material in source
or state inputs that are written into Git. Document how each environment is
applied separately and how operational access is granted, reviewed and revoked.

## Required coverage

| Area | What to define and verify |
| --- | --- |
| Topology | Managed web container and immutable image input, one HTTPS origin with the approved ingress/certificate, private PostgreSQL and allowed network paths. |
| Isolation | Separate hosted-test and live databases, identity registrations, secret namespaces, access grants and deployment configuration; synthetic data only in test. |
| Data protection | Private DB transport with certificate/hostname verification, encryption at rest for data/logs/backups/restores, approved key access and least-privilege app, migration, deploy and recovery roles. |
| Monitoring | External web and database-readiness probes, latency/error metrics and safe correlated logs; approved thresholds, windows, Customer IT routing and restricted evidence retention. |
| Recovery | PITR settings, approved backup and restore expiry, an isolated restore target, and access to the previous compatible immutable web image. |

## Required handoff details

- Record platform, service and version choices, network and encryption review,
  IaC approver, tool version, source location, apply order and owner.
- Supply nonsecret configuration and secret reference names per environment;
  describe injection and rotation without exposing values. Document who owns
  the registry and how to access the previous image digest during an incident.
- Confirm hosted-test exercises and approvals before live launch. Record
  evidence references for image rollback, PITR and operational alerting
  separately; do not mark any as completed until exercised and reviewed.
