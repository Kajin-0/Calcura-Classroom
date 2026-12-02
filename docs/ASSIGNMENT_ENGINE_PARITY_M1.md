# Assignment engine parity — Milestone 1

Status: implementation in progress; not release approved. Coordinated branch:
`feat/assignment-engine-parity-m1-20261202` in Calcura and Calcura-Classroom.
Student baseline: `a84d6ee7b1e63c49a886a9e5bdf721615de15dde` (1.0.122).
Teacher baseline: `5dbc75fa73500b0fbc3ab3e743b180cfc4b26f59`.
Site is inspection-only at `a855ad21658529419dbdc1e2198a8b587d8258f7`.

## Recovery checkpoint

The resource preflight found 140 GiB free and 95% free inodes. Budget 8 GiB of
temporary storage, reuse the locked installations, bound database/browser jobs.
Retained logs and lock fingerprints are under
`~/artifacts/Calcura/assignment-engine-parity-m1-20261202`.
Baseline teacher unit suite: 377/377 passed (31 files). Baseline student assignment
regression fails with `ClassroomAssignmentError: network` in its service fixture;
the original log is retained and must be adjudicated separately from new changes.
No production database, deployment, billing, version or mathematical source change
has been made. Both checkouts are on clean coordinated feature branches.

## Contract design

Keep all V1 activity/generation semantics intact. Add explicit V2 activity keys,
practice mode, compatible difficulty, resolver revision and required client
contract. Calcura owns the catalog and generator dispatch. Classroom and database
consume validated catalog projections, never mathematical implementations.

V2 published identities pin an immutable, retained Calcura worker resolver built
from the production constructors. The revision binds its actual bundle hash and
source inventory. Seeds bind item/slot identity and variant policy; display order
does not enter the seed. Retain each published resolver revision across updates;
never rebuild an old revision with new mathematical source. Unsupported revisions
fail explicitly with an update message. No answer keys or student work are stored
in Classroom. Legacy V1 determinism is not retroactively described as immutable.

Basic modern generation and full preview belong to Teacher Free and Pro. Existing
workspace capability checks continue to protect slot regeneration, locking and
reordering. Preview must execute existing Calcura gameplay with persistence and
personal/result recording disabled, origin-checked messages and stale requests
discarded. No new result telemetry or personal-practice reads are authorized.

## Verification plan

Catalog/dispatch completeness; same-constructor model parity; deterministic and
unsupported-revision tests; mixed-mode terminal/outbox/resume tests; full preview
isolation; local RPC/RLS/entitlement adversarial tests; compiled cross-app mobile
flows; TypeScript, builds and applicable unchanged-math canary. Record actual
results and limitations here before delivery. No merge, deployment or APK build.

## Deferred items

Parameter editing, custom mathematics, assessment restrictions, templates/question
banks, new analytics, dashboard redesign, billing changes, institutional/LMS work
and numerical integration remain outside Milestone 1.
