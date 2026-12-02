# Assignment engine parity — Milestone 1

**GO for orchestration review. Production remains NO-GO pending a coordinated
release.** No merge, deployment, production migration, version, billing or APK
operation was performed. Milestone 2 is deferred.

Coordinated branch: `feat/assignment-engine-parity-m1-20261202` in both repositories.

| Repository        | Baseline                                   | Tested implementation                      |
| ----------------- | ------------------------------------------ | ------------------------------------------ |
| Calcura           | `a84d6ee7b1e63c49a886a9e5bdf721615de15dde` | `ed481fb612503d38aba0686935dc90c73d146c4d` |
| Calcura-Classroom | `5dbc75fa73500b0fbc3ab3e743b180cfc4b26f59` | `927ee9c6ef973a47a2393281bb6e573774dd44fa` |

Final branch tips add documentation, evidence and teacher browser-fixture updates only. Calcura-Site remains
inspection-only at `a855ad21658529419dbdc1e2198a8b587d8258f7`; production stays
1.0.122 / Android code 112. The remote tips are recorded in the delivery report.

## Capability census

| Capability            | Before                               | Milestone 1                                                                                         |
| --------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------- |
| Assignment activities | Six V1 activities / 14 profiles      | Original six plus 32 Guided and 37 Free Play categories                                             |
| Modern Guided         | Limited V1 mappings                  | 43 difficulty profiles spanning all 20 primary routes, seven conceptual and eight improper families |
| Free Play             | Personal practice                    | 37 existing constructors / 198 leaves assignable with native source difficulty                      |
| Practice blocks       | Guided                               | Explicit Guided or Free Play, in any valid order                                                    |
| Preview               | Starting expression via slot overlay | Actual student gameplay, full question, basic access for Free and Pro                               |
| Published identity    | Current-generator seeded V1          | Retained, hash-verified V2 resolver and versioned intent                                            |
| Pro customization     | Existing slot overlay                | Same regeneration, locks, reordering and duplication for both modes                                 |

The machine-readable before/after matrix is `assignment-curriculum-m1.json` in
Calcura. It separates registry, reachable profiles, assignment eligibility,
variants, native picker weights, step roles and exclusions. The 22 emergency
slots are personal recovery, not selectable assignment activities. Zero-weight
conceptual difficulty paths are excluded. Unsupported selections fail explicitly;
assignment generation never substitutes an unrelated activity. Free Play exposes
`auto` only, preserving its generated source taxonomy without invented difficulty
filters. No personal picker or mathematical parameter distribution changed.

## Implementation and identity

See `ASSIGNMENT_CONTRACT_V2.md` for wire fields, seed domains, retained resolver,
compatibility and coordinated deployment. Calcura owns the mathematical catalog
and constructors. Classroom consumes a byte-checked data projection. The sync
check also validates all database catalog profiles and readiness fingerprints.

Resolver `m1.1` contains the original production constructors and normalization,
not a second handwritten mathematics implementation. It is 1,507,438 bytes
(403,038 gzip bytes), SHA-256
`da6dc56e2d98c8fb6a825827b3e1f738723b9f708e39c6da261ce68e69d30955`.
The manifest retains its source inventory. Do not regenerate a published revision;
add and retain a new revision for future generator changes. Existing V1 behavior
is preserved and is not retroactively claimed to have immutable mathematics.

Preview protocol 2 validates origin, parent window, request shape, client contract,
catalog and resolver hashes; stale requests cannot replace a newer preview. It
runs the existing App, controller, Guided/Free Play screens, editors and grading.
Preview disables session, grade, personal attempt and assignment-result recording.
Same-for-all versioned previews are exact; individualized previews are labeled
representative. Teacher Free previews source ordinals without materializing Pro
slots. Existing overlays remain readable after downgrade.

The private publication-readiness flag starts disabled. The migration is owned
only by Classroom. Release orchestration must reconcile the actual hosted history,
authorize this additive migration, deploy compatible student/resolver assets,
verify them, then enable the matching revision before publishing V2 assignments.
Browser clients cannot enable it. Old clients refuse unsupported content and keep
existing V1 work. Production migration directories were not replayed.

## Verified workflows and corrections

Teacher Free authored mixed blocks and worked through full Guided and Free Play
previews using the actual mobile keyboard. Second-question preview navigation was
verified without a paid overlay. The published assignment exercised all four
mode transitions, five correct completions and one surrender. Exit/reload resumed
the same Free Play question and accepted response. An interrupted result request
recovered without duplicates. The last question completed offline and synchronized
its durable result after reconnect. Exactly six terminal rows were recorded;
previews created none. Pro duplication, locking, regeneration of unlocked slots
and reordering were exercised in the compiled teacher application.

Corrections established during implementation:

- Base/native CSP now explicitly permits the same Blob worker behavior already
  allowed by web/PWA; script and network permissions are unchanged.
- The full preview uses an accessible student-view dialog; expression-card styles
  no longer override the embedded student UI or clip its keyboard.
- Valid mixed implicit/explicit overlays after a downgraded teacher edits one
  block are accepted. Exact server counts and complete per-item groups reject
  truncated or malformed responses.
- Assigned Free Play persists terminal acceptance and restores Continue.
- Exit clears the live assignment cursor together with the home-screen transition.
  Previously, immediate reload during the transition could overwrite the saved
  assignment context as personal Free Play. The failing witness and fixed compiled
  replay are retained. Grading, attempt rules and animation timing are unchanged.

## Verification

| Check                                                 | Result                                                                                                                            |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Teacher unit/integration                              | 382/382, 32 files                                                                                                                 |
| Local database                                        | 556/556 assertions, 13 files                                                                                                      |
| Local database security advisor                       | No issues                                                                                                                         |
| Full model parity                                     | 160/160 across all 80 modern mode/activity/profile combinations, compared with actual personal pickers and retained-worker replay |
| Current-source V2 notation canary                     | 76/76 plus 76 Mathfield checks; zero false accepts, false rejects, uncertainty or timeouts                                        |
| Compiled cross-app browser                            | Eight recorded workflow observations, zero browser errors, six unique terminal rows                                               |
| Student and teacher TypeScript                        | Pass                                                                                                                              |
| Teacher lint, formatting, edge TypeScript             | Pass                                                                                                                              |
| Web/PWA, native web bundle, teacher production builds | Pass; no APK built                                                                                                                |
| PWA retained resolver                                 | Correct bytes included and precached                                                                                              |
| Integrity                                             | Altered resolver and overwrite rejected; V2 oracle, dependency/source and missing-outcome tamper preflight passed                 |

The unchanged Guided production-contract aggregate, Classroom generation worker
and browser checks, assignment/results tests, active-session legacy migrations,
keyboard and layout parity, Mathfield parity, Free Play UI contracts, account
sync, IndexedDB batching and incremental progress checks pass. Independent source
comparison verifies 374 protected files and both grading/technical-retry regions.
The only math-index change exports the existing taxonomy function unchanged.
No portable checker, generator, keyboard, feedback or dependency bytes changed.
The new caller uses the same constructors for every parameter, so established
mathematical and mobile-input evidence applies at that boundary; finite model
samples alone are not the proof of universal parameter coverage.

The historical 22,800-case / 912-round-trip certification remains historical. It
was not rerun or relabeled. The final canary was independently reverified at the
exact tested implementation with locked installed dependencies. Its complete
source, dependency, oracle, corpus, outcome and seal identities are retained.

Known baseline and provenance distinctions:

- The old recovery-copy assertion and quota fallback write-count assertion also
  fail in the untouched baseline. Original failures are retained; unrelated
  production behavior was not changed to satisfy stale expectations.
- The historical improper-clarity source lock correctly rejects new assignment
  services. Its clean-baseline run passes all 869 tuples / 25 variants / 5,577
  steps and 222 comparison grades. Protected-source evidence establishes reuse;
  the historical lock was not weakened.
- The old two-microtask service fixture was made deterministic with one event-loop
  turn while preserving its concurrent-request assertions. An auth source matcher
  now permits existing additional destructured fields while checking the same
  authenticated identity and UI gate.
- An initial canary invocation omitted the required `--notation-v2`. Its compact
  log-power mismatch belongs to the historical syntax contract. The pre-existing
  revised oracle proves the current binding; both original failure and current
  passing seals remain preserved. No grading semantics were adjusted here.
- Hosted run `46982721979` executed on real runners: foundation and database
  security passed; browser smoke passed 16 tests and found two obsolete fixtures.
  The legacy authoring test now selects its V1 activity explicitly. The preview
  fixture supplies exact server counts, the protocol-2 identity and modal controls.
  All publication, focus, lock, regeneration, reorder and reduced-motion assertions
  remain. Both focused cases and all 18 browser tests pass locally. The original
  hosted log and passing local replays are retained in a separate hashed follow-up
  archive; the original 41-member packet is unchanged. The delivery report records
  the latest hosted result without relabeling the initial failure.

## Resources and evidence

Initial capacity: 140 GiB free and 95% free inodes. Locked installations were
reused; no dependencies were upgraded. Retained evidence is approximately 30 MiB.
Final capacity was approximately 133 GiB free before owned temporary cleanup.

Same-machine paired generation: personal constructor p50/p95 2.07/7.46 ms; retained
worker p50/p95 1.33/2.88 ms. First worker startup was 326 ms. These samples do not
establish a universal performance improvement. The complete compiled run took
71.18 seconds, with maximum individual-process RSS 1,822,748 KiB including its
build. Final canary took 4.89 seconds; detailed grading latency and concurrent RSS
are in its sealed summary. The resolver accounts for most of the web-artifact
increase from the observed published baseline. No new main-thread symbolic work
or database per-problem query loop was introduced.

`ASSIGNMENT_ENGINE_PARITY_M1_EVIDENCE.json` pins the tested identities and the
compressed 41-member receipt archive in Calcura at
`tests/classroom-assignment-parity-m1/evidence-v1.json.gz`. It includes the final
canary seals, models, database and browser observations, builds, protected-source
comparison, baseline failures and performance records. Full initial logs and
screenshots remain under
`~/artifacts/Calcura/assignment-engine-parity-m1-20261202`.

Reproduce against both coordinated checkouts:

```bash
# Calcura
npm run test:assignment-parity
node tests/assignment-protected-source-m1.cjs
npm run test:classroom-assignments
npm run test:classroom-generation
npm run test:classroom-results

# Calcura-Classroom, Node 24
npm run typecheck
npm run lint
npm test
npm run build
```

The compiled local-backend smoke requires a separate disposable Supabase project
on loopback port 55421, `SUPABASE_WORKDIR`, `CONFIRM_ISOLATED_SUPABASE=1` and an
external `CALCURA_M1_EVIDENCE` directory. Its checked-in driver builds both apps,
uses real local Auth/PostgREST and mobile keyboard commands, records results, and
cleans synthetic accounts. It never targets hosted Supabase. Database tests use
only that disposable migration chain. Orchestration is responsible for coordinated
release approval; no manual development or intermediate audition is requested.

## Deferred scope

Parameter/custom-integral editing, assessment controls, templates/question banks,
new analytics, exports, dashboard redesign, billing changes, institutional/LMS
features and numerical integration remain deferred. No new Classroom mathematics
engine, keyboard, curriculum family or student paid tier was introduced. The
implementation stops at Milestone 1.
