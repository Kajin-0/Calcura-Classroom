# Milestone 4 implementation checkpoint

Status: implementation in progress; not approved for production.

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
