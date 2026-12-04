# Milestone 3 dashboard refinement checkpoint

Status: implementation in progress; no production changes authorized.

Baselines: Calcura 7876a6133681f3a7e3f3121d0ac79f989bd53907; Classroom 4fa297077a3c2d1637ee26bc2eae04dd241b7ace; Site (read only) 7e8fd0ed980b1397c75626a8feec773a0726a748.
Branch: feat/dashboard-refinement-m3-20261204 in both implementation repositories.
Evidence: /home/User/artifacts/Calcura/dashboard-m3-20261204.8HUo9Q.
Resources: 136 GiB free, 5% inodes used. Existing dependencies reused. Budget: 4 GiB temporary builds/local DB plus bounded browser receipts; no new installations planned.
Lockfiles: Calcura 509fa0c125384fcae3683c32ab622a920042ca1b57fb9b3fbd201c67ff9d94cf; Classroom 8f2429aa40d5d17f97e721ed270b6d68b6c3ca1fa2ceca44d4f574b02598ec16.

## Before / intended after

| Journey    | Baseline                                              | Milestone 3                                                     |
| ---------- | ----------------------------------------------------- | --------------------------------------------------------------- |
| Workspace  | one aggregate, assignment-list-only class filter      | consistent URL class filter, weighted overview, attention links |
| Class      | count, join code, assignments                         | searchable/sortable roster and coursework-only learner detail   |
| Pro        | templates and problem operations within assignments   | contextual links to those existing tools                        |
| My Calcura | scrollable performance report and account actions     | Progress, Coursework, Practice, Curriculum areas                |
| Focus      | any skill with 3 episodes, including fully successful | observable review need, sample sizes, honest family launch      |
| Curriculum | broad random launch                                   | reachable registered families, persistent explicit target       |
| Sync       | implicit                                              | local/pending/offline status based on available evidence        |

## Decisions and protected boundaries

- New teacher read RPCs require active workspace staff membership; no personal-practice joins, tables or telemetry. No production migration applied.
- Due timestamps are instants, displayed in device timezone; overdue means due strictly before now and incomplete. No results does not prove no attempt.
- Retain legacy dashboard RPC and immutable assignment resolvers. New metrics use summed numerators/denominators; suppress mixed-mode attempt averages.
- Targeted personal routing will reuse existing production constructors and normalization outside immutable workers. No RNG seeding/steering, no unrelated fallback. Broader family labels remain explicit.
- Preserve all existing mathematics, parameter grids, instructions, grading, audio, keyboard, entitlements, version and historical receipts.

## Verification

Pending implementation. Baseline TypeScript/unit/build measurements to be recorded before changed verification. Historical baseline failures remain separately documented in existing release evidence.

## Deferred

Notifications, risk scores, exports, advanced skill matrices, new telemetry, curriculum expansion, billing, M4/M5.
