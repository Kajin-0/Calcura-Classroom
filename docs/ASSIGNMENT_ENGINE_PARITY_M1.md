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

## Implementation checkpoint — 2026-12-02

The working implementation now exposes 69 modern categories (32 Guided, 37 Free
Play), with 43 Guided difficulty profiles plus native Free Play `auto` profiles.
The original six V1 activities remain available. The retained `m1.1` resolver
replays the same production constructors; 160 complete models passed comparison
against actual personal pickers. No checker, generator, keyboard, audio, lockfile,
version or production deployment changes are authorized or intended. The sole
math-index edit exports the existing taxonomy normalizer without changing it.

V2 generation, explicit modes, mixed lifecycle, durable Free Play terminal results
and complete isolated previews are implemented. Basic preview does not require a
Pro overlay; customization remains capability protected. Compiled mobile checks
are in progress against the disposable `calcura-parity-m1` backend only. Initial
browser failures and their adjudication remain in external logs. The latest
checks exercise actual mobile editing and both portrait/landscape layouts.

A valid mixed implicit/explicit overlay after a downgraded teacher edits a block
was previously rejected. Loading now checks the exact server count, validates
every present complete overlay and permits genuinely unmaterialized blocks.
Truncated and malformed overlays still fail closed. The additive migration keeps
V2 publication disabled until a coordinated release verifies the student client.

Last completed local database checkpoint: 554 assertions, 13 files, passed; two
additional downgrade/partial-overlay assertions await the final reset/test. The
baseline student fixed-two-microtask assertion was a harness timing defect; its
original failure is retained and it now waits one event-loop turn while still
proving the independent requests start before either response resolves.

Delivery remains pending final browser, regression, source applicability, local
security checks and remote branch verification. No hosted CI success is claimed.

## Verified integration checkpoint

All 382 teacher unit/integration tests, both TypeScript checks, teacher lint and
formatting, the production teacher build, 160 deterministic full-model parity
checks, and 556 local database assertions (13 files) pass. The compiled cross-app
mobile run passed full Guided and Free Play previews, second-question navigation,
all four mode transitions, saved Free Play resume, accepted-answer restoration and
transient result delivery. Exactly six terminal rows were recorded: five correct,
one surrendered, with no duplicates or preview results. No browser errors occurred.

The unchanged Guided production-contract aggregate, keyboard/layout parity,
Mathfield parity, active-session/legacy migration, Classroom generation/worker
browser and result suites pass. Old recovery-copy and quota write-count assertions
also fail in the untouched baseline; their original logs remain preserved. The
historical improper-clarity source lock correctly rejects new assignment service
source. Its original baseline suite passes (869 tuples, 25 variants, 5,577 steps),
and byte-level protected-source comparison establishes applicability; that archive
and source lock have not been rewritten. These are not reported as new mathematics
failures or as passing current-source historical locks. Current-source canary and
final build/evidence packaging remain pending at this checkpoint.
