# Milestone 4 final result-delivery and validation correction

This supersedes only the diagnostic-retention and remediation-validation statements
in the original M4 checkpoint. All other accepted functionality and historical
receipts retain their original source identities.

Approved starting points: Calcura `b93928089c12f7f91503e0151d6aa1eed246f0db`;
Classroom `3e604affeb1c2e2f01f4901b1bc4eba12c5bf2de`.
Branch: `feat/instructional-analytics-m4-20261204`.
Retained evidence:
`/home/User/artifacts/Calcura/m4-final-correction-20261205.9IvIzC`.
The final external `FINAL_CANDIDATE.json` records exact corrected source, canary,
build and hosted CI identities; the companion file index hashes retained evidence.

## Reproduced defects

- 1,000 legacy diagnostic-only blocked records prevented enqueueing a new valid
  educational result. A malformed optional payload also caused restoration to
  omit otherwise valid educational work.
- An authenticated local RPC with SQL NULL blocks created a zero-block draft.
  The baseline reproduction verified persistence, then removed its synthetic
  workspace. Original failure receipts remain separate from corrected results.

## Minimal correction

Calcura separates educational validation from optional evidence validation.
Malformed optional evidence is omitted and explicitly marked unavailable; it
cannot invalidate a valid educational result during construction, enqueue, restore
or replay. Invalid educational fields are still refused without deleting work.

An authoritative `recorded`, `duplicate` or `diagnostics_unavailable`
acknowledgement permits removal of the educational queue row. The last response
means the educational result was accepted, **not** that diagnostics were recorded.
First accepted results cannot be enriched or replaced. Transient failures and
ordinary educational rejections retain their existing retry/block behavior.

Unavailable diagnostics use a separate account-scoped status key, retaining at
most 32 result IDs, under 5,000 ASCII bytes, without any step payloads or new
telemetry. Legacy diagnostic-only blocked rows already represent authoritative
acknowledgements and are compacted on read. They no longer consume the 1,000-row
educational queue limit; 1,000 genuinely pending rows remain protected.

The status write precedes removal and is retried after accepted payload removal
frees quota. If persistent writes remain impossible, status is explicitly
`memory_only`, bounded to 32 accounts × 32 IDs. Such status cannot survive a full
process restart; educational acceptance remains authoritative at the server.
If deletion itself is prohibited, acknowledged legacy keys remain physically
present until storage permits cleanup, but do not consume delivery queue capacity.
No client can guarantee persistence when browser storage is wholly unavailable.

The invalid-evidence marker is outside the persisted educational `record`,
so old outbox readers can still replay newly written ordinary V1 records. It is
never sent as an RPC field. Old V1 and valid evidence records remain supported.
Account-generation guards prevent stale acknowledgements from deleting another
session's results.

Classroom changes only `create_remediation_draft` in the unapplied candidate
migration `20261204190408_instructional_analytics_m4.sql`: reject SQL NULL
and non-array blocks before array operations; reject non-object array members
before field checks. Existing one/two-block bounds, supported combinations,
entitlements, fixed search path, grants and transactional draft insertion remain.
An invalid later block rolls back the entire RPC. No signature or generated type
projection changes are necessary. No new migration is introduced.

## Focused verification

- Outbox correction: 1,190 assertions, including 1,000-row saturation,
  1,100 unavailable acknowledgements, malformed optional restoration, offline
  retry, duplicate acknowledgement, account switches and storage-write failures.
- Existing M4 outbox: 10 assertions; existing result/progress transport regressions
  and active-session compatibility pass.
- Authenticated local remediation campaign: 54 validation, atomicity, capability
  and membership assertions. Invalid requests leave zero drafts; valid one/two
  blocks remain drafts. Synthetic accounts and workspaces are removed.
- Local pgTAP: 49 assertions across new remediation and existing M4 contract tests.
- Existing diagnostic model evidence: 869 unchanged tuples / 14,267 assertions.
  This tests evidence construction, not a repeated mathematical proof campaign.
- Both TypeScript checks, Classroom lint and focused formatting pass.
- Frozen-source 76 grading / 76 Mathfield canary, production web/native-web
  integrity and final Classroom hosted CI have independently identified receipts
  in the final external index. Historical failures and initial lint failure are
  retained separately; local success is not substituted for hosted success.

## Protected applicability and boundaries

The 400-file M3 guard still closes 398 identical files and its two pre-existing
diagnostic-only exceptions. This correction changes result transport only; the
controller/session source is identical to the approved M4 candidate. Mathematical
constructors, answer policies, grading dependencies, portable checker, keyboard,
Mathfield, mappings, metrics, CSV and lockfiles are unchanged.

The original full 22,800 grading / 912 Mathfield seal remains attached to
`0e660bf4dc20769c1f6ab21949684d8b2ad6cb5d`. No full campaign is repeated
or relabeled. A fresh canary binds the corrected runtime source and installed
dependency inventory. Original M4 compiled workflows remain scoped evidence;
they are not claimed as newly executed.

Both retained resolvers and parameter catalog remain byte-exact:
m1.1 `da6dc56e2d98c8fb6a825827b3e1f738723b9f708e39c6da261ce68e69d30955`;
m2.2 `939b5a84d9b2998aae1e8924b829efcd5088fcad4d70402c2b7e73652aaefddd`;
catalog `a6506369036ef22eb843e05e2a0ef8a03bd57ddee76c45992842b5775d4bd9fd`.
No resolver is regenerated; no m2.1 prototype is packaged.

Resource preflight: 131 GiB free, 5% inodes used. Existing dependencies and local
backend reused; no new worktrees. External evidence and unique original failures
are retained. No production mutation, merge, deployment, runtime activation,
version increment or APK build is performed.

Physical Android, authenticated production execution and larger-cohort capacity
remain outside this correction. Historical progress-integrity quota, source-lock,
room-night and exact-proof-inconclusive witnesses remain baseline limitations.
