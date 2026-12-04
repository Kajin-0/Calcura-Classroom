# Milestone 3 — Dashboard refinement candidate

Status: implementation complete; orchestration review required. No merge, deployment, production mutation, version increment or APK build is authorized or performed.

Branch in both repositories: `feat/dashboard-refinement-m3-20261204`.

| Repository                     | Baseline                                   |
| ------------------------------ | ------------------------------------------ |
| Calcura                        | `7876a6133681f3a7e3f3121d0ac79f989bd53907` |
| Calcura-Classroom              | `4fa297077a3c2d1637ee26bc2eae04dd241b7ace` |
| Calcura-Site (inspection only) | `7e8fd0ed980b1397c75626a8feec773a0726a748` |

The final candidate identity is the Git commit containing this document. Exact verification/build identities and post-freeze receipts are retained under `/home/User/artifacts/Calcura/dashboard-m3-20261204.8HUo9Q` and summarized in `DASHBOARD_REFINEMENT_M3_EVIDENCE.json`. Source-bound seals keep their original identities; no recursive self-identifying certificate is fabricated.

## Delivered journeys

| Journey            | Before                                                  | Candidate                                                                                                        |
| ------------------ | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Workspace          | assignment-list-only local filter                       | URL-backed class filter scopes counts, lists and attention through one aggregate RPC                             |
| Teaching attention | published performance overview                          | overdue/upcoming/no-date incomplete coursework and drafts link to existing workflows                             |
| Outcomes           | blended attempts in summary views                       | terminal counts with explicit denominators; submission averages separated by mode/context                        |
| Class              | enrollment count and assignments                        | searchable/sortable roster, class-scoped learner coursework and result drill-down                                |
| Pro workflow       | authoring available within assignments                  | contextual links to existing templates and assignment operations; no new capabilities or entitlement rules       |
| My Calcura         | long performance report                                 | Coursework, Progress, Practice and Curriculum areas in the existing profile dialog                               |
| Recommendations    | all buckets with 3 episodes, including fully successful | requires observable completion/reveal gap; retains sample count and practice context; family practice actions    |
| Curriculum         | broad random launch                                     | 69 family targets across 80 supported routes; persistent family selection on reroll/resume                       |
| Synchronization    | implicit state                                          | local availability, pending work, offline, observed confirmation or recoverable failure; no fabricated timestamp |

Additional class/technique charts remain available through disclosure rather than duplicating the primary overview. The workspace technique chart appears only in the all-classes view; scoped class and assignment results never imply that filtered-out technique data means no work exists. The [metric dictionary](DASHBOARD_METRIC_DICTIONARY.md) defines every displayed population and denominator. [The target inventory](https://github.com/Kajin-0/Calcura/blob/feat/dashboard-refinement-m3-20261204/docs/DASHBOARD_PRACTICE_TARGETS_M3.json) lists all 32 Guided and 37 Free Play families. It promises family-level targeting, never arbitrary individual-variant selection. Free Play retains native difficulty variation; emergency and non-production routes are not offered.

## Implementation and compatibility

Personal routing calls existing current-production constructors and normalization through `generateAssignmentV2Model`, without seeding or steering production RNG. It shares existing bounded recent-repeat handling and never falls back to an unrelated family. The optional `personalPracticeTarget` stays inside the existing persisted problem object, preserving the active-session schema and historical session contracts. Assignment launch/resume continues through the existing controller and full revision validation. The new overview is read-only; it is not a second assignment controller.

All mathematical generators, picker tables, instructions, grading/answer policies, portable checker, keyboard, Mathfield, audio, saved-session implementation, assignment contracts and immutable mathematical runtimes remain byte-identical to the production baseline. A 400-file protected-source inventory and unchanged controller grading/recording slices establish applicability of existing mathematical proofs. Both retained resolvers are verified, not regenerated:

- m1.1: 1,507,438 bytes; `da6dc56e2d98c8fb6a825827b3e1f738723b9f708e39c6da261ce68e69d30955`.
- m2.2: 1,555,320 bytes; `939b5a84d9b2998aae1e8924b829efcd5088fcad4d70402c2b7e73652aaefddd`.
- Parameter catalog: `a6506369036ef22eb843e05e2a0ef8a03bd57ddee76c45992842b5775d4bd9fd`.

Historical full notation certification remains at `0e660bf4dc20769c1f6ab21949684d8b2ad6cb5d` (22,800 grading cases, 912 Mathfield checks). It was not relabeled or repeated. The initial M3 runtime canary at `7a613632511a7d60bde0e88a3937ba3f22621d30` passed 76 grading cases and 76 Mathfield checks, with zero false accepts/rejects, uncertainty or timeouts. A final clean-source canary and seal are emitted after the final candidate freeze to `final-source-canary/graded` in the evidence root; inspect its immutable `summary.json` and `identity.json` for the exact final identity and result.

No new mathematical runtime revision is required. Source/dependency locks, historical certificates and the production version 1.0.125/code 115 remain unchanged.

## Additive read migration and privacy

Classroom exclusively owns `supabase/migrations/20261204025404_dashboard_refinement_m3.sql`. It introduces no tables, telemetry, write paths, publication changes or entitlement changes:

- `get_workspace_dashboard_v2(workspace_id, class_id?)`: membership-authorized aggregate with consistent class scoping, draft attention and mode outcomes; preserves the legacy RPC.
- `get_class_coursework(class_id)`: membership-authorized roster and assigned-work aggregate; display names only, no new email exposure or private-practice joins.
- `get_my_coursework_overview()`: invoker-security own-coursework read under existing RLS; no caller-supplied user identity, one request regardless of roster/assignment count.

The two definer reads have fixed empty search paths, derive authorization from `auth.uid()` and existing live membership predicates, and expose minimal read shapes. Anonymous execution is revoked. The invoker read preserves all existing enrollment, assignment and own-result RLS. No instructor service reads personal practice. Unknown/stale responses fail safely; account/workspace keys and effect cancellation prevent stale publication to a new view.

A bounded regression exposed that the existing workspace provider cached its first identity until unmount. `RequireSession` now keys its outlet by Auth user ID, so authenticated A→B clears private caches before fresh reads. Same-user token refresh keeps draft state. The original failing test, corrected tests and actual SDK broadcast/browser witness are retained. This changes cache ownership, not authentication or authorization policy.

All migration development and Auth/PostgREST checks used the existing isolated local backend at `127.0.0.1:55421`. Its missing student baseline tables were bootstrapped from unchanged Calcura-owned schema/migration bytes solely to exercise actual progress synchronization and private-practice isolation. No hosted schema, runtime readiness, billing or customer records were changed. Coordinated release must review/apply this additive read migration before relying on the new dashboard RPCs; an unavailable read yields a recoverable dashboard state and does not block personal practice.

## Verification

- 663 targeted-routing/metric assertions: every one of the 80 routes compared at two matched seeds against the existing complete mathematical model (instance timestamps excluded); exact difficulty/mode, unknown-route rejection, target persistence, recommendation thresholds, synchronization generations, unequal-weight metrics and duplicate coursework deliveries verified.
- Classroom local CI: 392 tests in 35 files; formatting, lint, TypeScript, billing-edge typecheck and production build pass.
- Classroom browser: all 19 existing application cases pass, including assignment authoring, slot operations, dashboard/a11y/filter/reduced-motion and authenticated identity transition.
- My Calcura browser: all 34 profile, geometry, range, local/offline, account, name, privacy, focus and navigation cases pass at the established viewport sizes.
- Compiled actual applications with isolated local Auth/PostgREST: 11 checks pass, including correct Guided grading through mobile keys, assignment launch/reload restoration, both targeted modes reroll/resume, loaded-family offline use, real private progress isolation and instructor-visible results. Twelve screenshots cover Teacher Free, Teacher Pro and student views at 360×740, 844×390, 768×1024 and 1440×900.
- New database matrix: 44 assertions pass, including unique students versus enrollments, weighted opportunity counts, correct/surrendered results, separate attempt units, active/archived/draft boundaries, own coursework, foreign/student/removed staff denial and expired-Pro basic access. Local security advisors report no issues.
- Active-session, Classroom assignment/result, Mathfield, keyboard layout and keyboard suites pass. Core progress-sync, real IndexedDB batching (17 browser assertions) and incremental-sync suites pass. Instructional clarity and Free Play registry checks are retained as separate receipts.
- Web/PWA and native-web builds pass with Classroom enabled. Both resolvers, parameter catalog, native Blob-worker CSP and PWA precache are checked. No APK is built or signed.

Known baseline debt remains explicit: `test:progress-sync` stops at the unchanged local-store quota write-count assertion (5 versus 2); running its remaining sync/IndexedDB/incremental scripts individually passes. The old responsive-layout source-string assertion expects an `invisible` string absent even in the reviewed production baseline; its failure is retained, not reclassified as a dashboard regression. Existing source-lock/release-approval boundaries and historical failures are not weakened. Hosted CI status must be read from the final remote snapshot; local success is not called hosted success. The initial finalization run at `170f23d` passed foundation and all database assertions but exposed a generated-type ordering/optional-argument mismatch and one legacy assignment-builder fixture still mocking the old dashboard read. The projection now matches actual Supabase output exactly, omitted class selection uses the RPC default, and the fixture supplies the V2 read shape. Both original hosted logs are preserved; these were integration failures, not runner infrastructure failures.

Initial harness failures are preserved: stale mocks/labels, attempting to resolve summary-only assignment rows, a malformed fractional-exponent entry sequence, and waiting indefinitely on paused animations. The overview now uses its dedicated read; test entry uses existing structured fraction controls; screenshot waits and campaigns are bounded. No keyboard/checker change was made to accommodate a malformed test input.

## Resources and measurements

Existing dependencies were reused. Lock SHA-256: student `509fa0c125384fcae3683c32ab622a920042ca1b57fb9b3fbd201c67ff9d94cf`; teacher `8f2429aa40d5d17f97e721ed270b6d68b6c3ca1fa2ceca44d4f574b02598ec16`. Student installed dependency content identity is `b697ac2c0f7b7a8c5bd82249bddbfcde57cf841b4194724f7e8e93c0a70d2709` (18,255 files). No dependency upgrades or paid services.

On a rollback-only workspace with 8 classes, 200 unique learners, 1,600 enrollments, 80 assignments and 16,000 student-assignment opportunities: legacy dashboard median 20.728 ms, M3 median 27.605 ms, class coursework median 45.511 ms. Maxima across three samples: 33.513 / 31.263 / 51.376 ms. The class response includes all 2,000 learner/assignment rows (596,245 bytes), not a silently truncated first page. These are small measured samples, not scalability guarantees. Fresh uncommitted fixtures cannot be auto-analyzed: initial un-analyzed probes hit their bounds; after explicit fixture ANALYZE both implementations are compared under the same planner conditions. Original timeout receipts remain preserved.

The 160-route matched generation benchmark records both underlying and targeted timings in `targeted-practice.json`. The cold Node dynamic-import maximum is reported separately from warm percentile behavior; it is not a physical-phone latency claim. Instructor dashboard requests are bounded (one aggregate, existing workspace/entitlement reads); class detail adds class validation plus one coursework aggregate, not per-student calls. Student coursework uses one invoker RPC, with existing full-assignment retrieval only on launch.

Initial free disk 136 GiB; observed low approximately 133 GiB, including local database image/cache growth. Build RSS/times and exact baseline/candidate asset totals are retained in the evidence JSON and build logs. No continuous peak-disk or physical-device benchmark is claimed.

## Limits and release recommendation

GO for orchestration review within the declared evidence scope, provided the final commit-bound canary and artifact checks pass. No known new mathematical or authorization defect remains. Production deployment/activation is not performed. Physical Android execution, production authentication smoke and large-cohort browser rendering remain unperformed. Signed-out profile states are exercised in the existing component host; the production AuthGate sign-in policy is unchanged. No assertion that older installed clients acquire the new dashboard automatically.

All synthetic local accounts/workspaces from completed campaigns were removed; rollback-only fixtures leave no records. Original failures, unique certification receipts and initial source identities are retained. Final cleanup and remote identities are recorded externally after freeze.

Deferred: notifications, exports, advanced skill matrices, remediation automation, telemetry, institutional workflows, billing, new curriculum, arbitrary parameter editing, M4 and M5.
