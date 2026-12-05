# Milestone 4 implementation checkpoint

Final correction: [result-delivery and remediation NULL validation](M4_RESULT_DELIVERY_CORRECTION.md)
supersedes the original blocked-diagnostic retention behavior below. Original
verification snapshots remain historical; final correction receipts have separate
source identities in the external evidence index.

Status: verified release candidate; orchestration review and coordinated production
release remain separate. No merge, deployment, hosted migration, version or runtime
readiness change was performed.

Baselines: Calcura `f1aeafab72fa713e079d9d9ae8f40619b12e37cc`; Classroom
`f436397fd65ba90e33f6efee0ffb0c2c66335b11`. Both fetched and clean before
creating `feat/instructional-analytics-m4-20261204`. Site is inspection only.
External evidence: `/home/User/artifacts/Calcura/instructional-analytics-m4-20261204.VYJyie`.
Resource preflight: 132 GiB disk free, 5% inodes used; reuse installed dependencies
and retained local Supabase fixture. Budget 4 GiB additional retained/build data.

## Baseline and boundaries

Terminal results contain aggregate submissions, surrenders, active time and
client-reported taxonomy. They contain no per-step dispositions. Legacy evidence
cannot establish historical step outcomes. Existing catalog covers 69 assignment
families / 80 mode-profile routes. The two retained resolvers and parameter catalog
remain immutable. No mathematical generation revision is introduced.

Production migration history was inspected read-only: latest dashboard migration
is `20261204153846`; Classroom owns the new additive migration. All implementation
and mutation testing uses the isolated local backend, never hosted production.

## Design decisions

- Bound advanced reads to an authorized active workspace/class, 366 days and a
  documented finite result limit; oversized scopes fail rather than truncate.
- Keep terminal observations distinct from assigned opportunities. Unknown taxonomy
  is shown as unavailable for skill aggregation, never silently reclassified.
- Compare only validated family/skill correspondences, same enrolled students,
  equal student weighting and at least five observations per mode for a signal.
- Capture optional assigned Guided dispositions on accepted Continue transitions,
  not effects or checker internals. Persist minimal optional session state. Legacy
  missing dispositions stay unavailable. No input expressions are collected.
- Deliver evidence with the terminal result through a versioned endpoint; preserve
  V1 and first-result semantics. Diagnostic absence cannot invalidate coursework.
- Advanced reads/export and remediation mutations independently enforce existing
  workspace capabilities on the server. Draft creation never publishes.

## Before / intended after

| Capability                    | Before                    | Intended candidate                              |
| ----------------------------- | ------------------------- | ----------------------------------------------- |
| Basic outcomes and completion | Available to Free         | Preserved                                       |
| Student-skill matrix          | Absent                    | Pro, observed evidence and explicit samples     |
| Matched modes                 | Absent                    | Proven correspondence, equal-student comparison |
| Guided step outcomes          | Aggregate only            | Optional minimal assigned-work evidence         |
| Remediation                   | Manual ordinary authoring | Explicit review → editable class draft          |
| CSV                           | Capability reserved       | Bounded authorized sanitized gradebook          |

All five candidate capabilities are implemented. The table's candidate column
describes delivered behavior. Teacher Free basic operations remain available.

## Final verification

Frozen student runtime: `81e4d91856481da10c2802b2d0e6aa15187c8275`.
Frozen Classroom application: `3d98c64e5c1e516edb05d3a22268c364c0bc1b6f`;
subsequent commits contain tests, documentation and an erased generated-type projection correction (all application build bytes identical). Final branch heads and
hosted CI receipts are recorded in the external final evidence index.

- Fresh final-source V2 canary: 76 grading + 76 Mathfield passes, zero false accepts,
  false rejects, uncertainty or timeouts. The initial canary at 3a298287 is kept
  separately. No full mathematical grading campaign was repeated.
- Original full seal at `0e660bf4dc20769c1f6ab21949684d8b2ad6cb5d` was independently
  verified without relabeling its source or re-executing grading. The 400-file
  guard closes 398 identical paths and the two documented diagnostic-only paths;
  grading and ordinary recording/completion slices are identical.
- Classroom: 397 unit/integration tests; TypeScript, lint, production build and
  19 existing browser tests pass. The strict final correspondence/alignment cases
  also pass in the focused five-test metric suite.
- Database: 688 assertions in the integrated local campaign; 30 final focused
  contract assertions and 16 additional independent date/population/CSV fixtures
  pass. The Auth/Data API campaign passes 63 capability, tenant, legacy, duplicate,
  optional-evidence and downgrade checks. Local security advisors report no issues.
- Evidence models: all 869 existing improper tuples, 14,267 assertions. Three
  correspondence inventories exercised through 192 production-generated models.
  Legacy/blocked-diagnostic outbox tests pass. Existing session, assignment result,
  keyboard and Mathfield regressions pass (128 serialization assertions).
  Incremental progress sync passes 72 assertions and IndexedDB batching passes
  17 real Chromium assertions. The separate progress-integrity quota assertion
  reproduces the documented baseline failure (five writes versus two expected)
  at line 342; the test, progress sources and dependencies are unchanged. Its M3
  receipt `student-progress-sync.log` records the same failure. It is not a pass
  and was not changed or hidden by this milestone.
- Compiled workflows: 9 integrated + 6 diagnostic-lifecycle + 3 final control
  checkpoints. Six assigned terminal results were produced through real mobile
  controls (five Guided, one Free Play), plus a separate personal Guided completion.
  Synthetic seeded benchmark outcomes are explicitly distinguished from UI work.
  Technical retry, final surrender, legacy restoration, account switching, offline
  replay, duplicate immutability, trusted roles and absence of preview/personal
  diagnostic writes were verified. No keyboard keys or grader changes.
- Layout evidence: 360×740, 844×390, 768×1024 and 1440×900. Bounded matrix pages,
  accessible scrolling, class/student filters, draft focus/cancel restoration and
  recoverable invalid-date state were exercised.

See [step evidence](ASSIGNMENT_STEP_EVIDENCE_M4.md) and
[metric dictionary / correspondence / CSV schema](INSTRUCTIONAL_ANALYTICS_METRICS_M4.md).
The machine-readable companion is `INSTRUCTIONAL_ANALYTICS_M4_EVIDENCE.json`.

## Resource and performance scope

The 200-learner / 4,000-result fixture returned 2,720,144 bytes: five local API
samples p50 509 ms, p95/max 542 ms. One complete initial matrix render took 922 ms.
Matrix rendering is bounded to 25 rows × six columns; diagnostic groups are paged.
This does not establish large-cohort production capacity.

Ten paired local terminal-delivery samples: baseline p50/p95 4.37/7.83 ms;
with diagnostics 4.89/9.47 ms. Actual five-step diagnostic payloads were 781 bytes;
the four-step improper payload was 673 bytes (16 KiB/64-step server limits).
Five small two-enrollee exports measured p50/p95 5.27/9.94 ms. These are small
local samples, not measured network/device guarantees.

Student web/native-web builds grew 3,466 bytes each (about 1.2 KiB compressed JS/CSS).
Classroom grew 107,050 bytes / 14,459 compressed JS/CSS bytes versus retained M3
artifacts. Student build peak RSS: web 1,889,004 KiB, native-web 1,604,908 KiB.
Both production targets include exact retained workers, Classroom enabled, and
the existing Blob-worker policy; no retired m2.1 worker is packaged.

Initial free disk 132 GiB; final pre-cleanup 131 GiB, inodes 5% used. Dependencies
and the existing local backend were reused. Evidence remains bounded under the
documented external task directory. All synthetic fixture users, workspaces,
results and diagnostics were removed or transactionally rolled back.

## Applicability, limitations and recommendation

GO for orchestration review of this release candidate. Production activation is
not authorized. Classroom exclusively owns additive migration
`20261204190408_instructional_analytics_m4.sql`; it was tested locally, not applied
to hosted production. Existing production m1.1/m2.2 remained active and byte-exact.

Compiled authenticated testing used the existing loopback-CSP build configuration
and isolated backend, with production/minified application code. Production web
and native-web builds were verified separately. Physical Android, production
authenticated execution, larger-than-200-learner rendering and actual deployment
are unverified. Correspondences are family/declared-skill comparisons, not exact
question matching or causal evidence. V1 activity/profile contexts are excluded
from matched comparisons unless explicitly declared; basic/matrix results remain
available. Unaligned steps retain result-specific identity, not invented roles.

Historical student hosted CI source-lock failures, room-night copy assertion and
the two unchanged exact-proof-inconclusive canonical-source witnesses remain
documented limitations, not new passes. No old certification receipt was modified.
Actual final hosted CI status is retained externally; local passes are not reported
as hosted success. Initial selector, iframe setup, loopback CSP, AC hold and stale
pending-cursor harness failures remain preserved with their subsequent corrections.

## Verification ledger

Checkpoint 1: 869 parameter-model evidence checks (14,267 assertions), existing
assignment-result and active-session regressions pass. Classroom 397 tests pass.
The first local database campaign passed 63 checks with synthetic cleanup, covering
malformed optional evidence, first-result immutability, legacy recording, capability
and tenant refusal, CSV escaping, draft-only remediation and downgrade behavior.
These are local fixtures, not production or genuine UI completions.

The 400-file guard reports 398 identical files. Intentional diagnostic-only
exceptions are `services/activeSession.ts` and `services/classroom/assignmentResults.ts`.
The hook's grading, personal recording and completion attempt/grade slices remain
byte-identical after removing only diagnostic capture/transport metadata.
Both retained resolvers and parameter catalog match their approved seals.

Compiled UI verification is in progress; two initial harness selector failures are
preserved (duplicate Preview buttons and the existing Publish assignment label).
No application defect or fix is attributed to those failures. Historical full
certification remains attached to its original source; a clean final-source
76 grading / 76 Mathfield canary remains required before candidate delivery.

## Deferred

Predictive models, raw-answer analysis, subgroups, automatic publication, new math,
new telemetry, PDF/LMS exports and Milestone 5 are excluded.

## Hosted type projection correction

Initial hosted run 47433781619 passed foundation, browser and all 704 database assertions, then caught unused student-owned table/RPC types copied from the shared local fixture. The corrected file is the exact clean-Classroom generated output (Git blob `c38804c65b3c0a2bea724ed4509df8f03768b9b3`). TypeScript and production build pass; all 13 application artifact hashes remain identical. No schema, authorization, analytics or mathematical behavior changed. The initial failed gate is preserved; final hosted status is recorded in external closure receipts.
