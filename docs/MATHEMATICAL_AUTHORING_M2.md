# Milestone 2 — mathematical authoring candidate

**Recommendation: NO-GO.** The five scoped capabilities are implemented and their
local authoring, persistence, security and compiled lifecycle checks pass. Two
independently valid mobile responses hit an unchanged host-grading defect. The
positive assertions remain failing; they are not credited as negative controls.
No release, production migration, readiness activation or Milestone 3 is authorized.

Both repositories use `feat/mathematical-authoring-m2-20261203`. Baselines:
Calcura `71ddd2f4259c71d5f6aba3fc2f16709c056dce94`; Classroom
`56a17d392635dc5e61b4832fc7d77d30ef724a4c`. Site remains inspection-only at
`521f2753ccc87f3fe73677ba52517d7a6283b1f1`. Source implementation commits are
recorded in `MATHEMATICAL_AUTHORING_M2_EVIDENCE.json`; subsequent delivery changes
are tests and documentation. Version 1.0.124/code 114 is unchanged.

## Capability and parameter inventory

| Capability                                                    | Before                         | Candidate                                               |
| ------------------------------------------------------------- | ------------------------------ | ------------------------------------------------------- |
| Guided/Free Play mixed assignments, basic interactive preview | Milestone 1                    | Preserved for Teacher Free and Pro                      |
| Mathematical parameter editor                                 | None                           | Pro; 20 structures, 12,562 configurations               |
| Exact individual configuration                                | Generated slots only           | Exact configured slot, unchanged neighboring generation |
| Complete solution regeneration                                | Random production constructors | Same constructors with validated deterministic inputs   |
| Direct worked answers                                         | Interactive preview only       | Pro read-only Guided sequence / Free Play final answer  |
| Reusable assignment templates                                 | None                           | Pro workspace save, list, rename, instantiate, delete   |

The machine-readable `mathematical-authoring-m2-inventory.json` covers all 69 M1
activity entries, editable bindings and concrete exclusions. There are 12 Guided
and two Free Play editable activity/profile bindings. Other activities preserve
M1 generation, regeneration, preview and slot management.

| Structure                  | Existing support exposed                                                                                                              |            Configurations |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------: |
| Polynomial substitution    | standard k=2; different coefficient k={1,3,4,5}; c=1..9; n=3..5                                                                       |                  27 + 108 |
| Elementary trig            | sin, cos, sec², csc²; coefficient {-3,-2,-1,1,2,3}                                                                                    |                        24 |
| Proper polynomial definite | monomial, linear, quadratic, constant; original ten bound pairs and reversed orientations; existing signed coefficients/result filter | 468 + 1,200 + 9,600 + 200 |
| Linear × exponential       | k={-3,-2,-1,1,2,3}; rate={1,2,3}; formula/DI and original coefficient-in-u choices                                                    |                   33 + 33 |
| Improper                   | all eight difficulty-exclusive families, all 25 existing structural variants                                                          |                       869 |

The JSON specifies every field, allowed value, tuple and supported binding.
Unknown fields, wrong types, null/unknown revisions, unsupported bounds and invalid
cross-field combinations are refused, never repaired. All 12,763 tuple/binding
combinations pass the authoritative database validator (some tuples have both
Guided and Free Play bindings). This is not 12,763 distinct mathematical problems.

Basic trig follows the actual registered modern assignment path: call its factory
without a difficulty argument, then apply the existing Beginner assignment
normalization while retaining source metadata. The unreachable fallback was not
used to invent parameter eligibility. An unshipped m2.1 prototype was retired to
the external evidence archive; the distinct candidate revision is m2.2.

## Construction, identity and persistence

Four production files extract shared deterministic constructors. Original random
selection, draw order, retries, whole solution bodies and normalization are
preserved. An untouched-baseline gzip proves 432 complete models **and** draw
counts identical; source proofs establish 373 protected files and 11 exact
extraction/identity boundaries. There is no second solver, answer-string editing,
random-stream steering, new curriculum or new dependency.

Contract details are in `ASSIGNMENT_MATHEMATICAL_AUTHORING_CONTRACT.md`.
Configured slots require m2.2/client 3 and retain exact parameters independently
of their block's individualized policy. Unconfigured neighbors still use original
m1.1 seeds and original resolver bytes. Templates preserve parameter/order/lock
intent, create fresh IDs/seeds, and exclude results, student identities and dates.
Published questions are immutable; downgrade preserves student completion.

Two real candidate defects were corrected: JSONB envelope ordering could change
a configured seed, and the old preparation RPC omitted configuration on reopening.
Canonical field order/UUID case now stabilize identity; a compatible wrapper
returns complete metadata without changing old RPC signatures. A third defect,
SQL null revision comparison, was repaired with explicit null-safe comparisons.
Timestamp conflicts, locks and invalid configurations fail explicitly.

m1.1 SHA-256 remains
`da6dc56e2d98c8fb6a825827b3e1f738723b9f708e39c6da261ce68e69d30955`.
m2.2 is 1,555,320 bytes, SHA-256
`939b5a84d9b2998aae1e8924b829efcd5088fcad4d70402c2b7e73652aaefddd`.
Parameter SHA-256:
`a6506369036ef22eb843e05e2a0ef8a03bd57ddee76c45992842b5775d4bd9fd`.
No retained production resolver was regenerated. m2.2 readiness defaults disabled;
only the local isolated backend has been used.

## Verification and limitations

- Exact independent mathematics: 12,562 proofs, including every improper tuple.
  Derivatives, exact rational endpoint arithmetic, real domains and independent
  convergence/comparison identities supplement source applicability.
- Guided structural/boundary replay: 1,015 grade calls / 574 unique
  `(candidate, canonical, policy)` triples. 723 accepted calls; 290 invalid controls
  refused (247 explicitly, 43 conservatively); **two supported positive refusals**.
- Free Play: eight boundary models, 48 calls / 36 unique triples; 24 accepted and
  24 explicitly rejected controls, including missing C, wrong derivative and
  source-domain holes. Zero observed false accepts in these scoped replays.
- 91 response roles constructed using production Mathfield commands and current
  keyboard capabilities; two actual serialized forms hit the defect below.
  No new keys or altered editing semantics. Do not claim universal successful
  mobile grading while those supported inputs fail.
- 48 retained-worker full-model matches, 48 repeatability checks, 48 invalid intent
  refusals; canonical JSON order, UUID case and reordering invariants checked.
- Fresh isolated migration chain: 614 assertions / 14 files, including exhaustive
  finite tuple validation and direct RPC/RLS controls for Free/Pro/expired,
  foreign/removed staff and students. No hosted schema or authorization claims.
- Teacher: 386 unit tests / 33 files pass; lint, formatting, type checks and build
  pass. Existing browser run passed 17/18; its obsolete preparation-RPC mock was
  corrected without removing assertions, and the remaining case passes on replay.
- Compiled real-backend run: 49 student/key previews cover every editor structure
  and improper branch across 360×740 and 844×390; invalid/cancel/save/reload,
  lock/reorder, template lifecycle, independent copy, published worked keys,
  configured Guided and Free Play delivery/resume and downgrade work. Exactly
  three terminal results (two correct, one surrendered); previews/keys produced
  no results or personal attempts. Both synthetic users were deleted.
- Real PWA service worker: offline m1.1 and m2.2 fetches match exact hashes; both
  actual Workers generate offline. Native web/PWA bundles include both resolvers;
  the PWA precaches both. Android web integrity: six assertions and Classroom-env
  regression pass. No APK was built or signed.
- Existing full Guided contracts, active sessions, Mathfield, keyboard, assignment
  parity/results, generation (six browser cases), and student browser regressions
  pass. Existing instructional assertions pass 1,800 questions / 10,711 wording
  checks / 2,200 grades before the historical improper source lock rejects newer
  assignment files. The old certification-hash bank lock also refuses current
  production identities; neither archive was rewritten. Existing hand/difficult
  banks retain their declared baseline debt, not a new zero-refusal certificate.
- The PWA aggregate expects default `dist` paths; this candidate deliberately
  builds externally. Its source-contract mode passes, and external artifact,
  precache, manifest and offline Worker checks cover the actual builds.
- Historical full V2 seals remain historical. Protected checker/host dependencies,
  exact extraction proof and complete affected-parameter evidence establish scoped
  applicability; no new 22,800-case full campaign is claimed. The final clean-source
  notation-v2 canary has its own identity under the external `canary-final-verified/` receipt.
- An initial final-canary invocation supplied an incorrect full commit SHA and
  failed identity preflight before grading. Its failed supervisor record is retained;
  the corrected invocation reads the exact SHA from Git.
- No physical Android, email/OTP, hosted database, production deployment or hosted
  CI success is claimed. Local authenticated browser tests use real local Auth
  sessions, not the email-delivery UI. Current hosted run status is delivery
  evidence, never inferred from local tests.

## Blocking valid-answer witnesses

The unchanged host adapter rejects
`\left(\frac{1}{2}\right)\int u^3du` and
`\left(\frac{5}{2}\right)\int u^5du` as `invalid-answer-shape`.
Their ungrouped canonical forms pass. Grouping an exact scalar changes neither
its value nor the integral's domain, variable or differential. These are real
supported-answer false rejections, not mathematical negative controls.

`tests/assignment-authoring-m2/grouped-integral-refusals.json` preserves both
witnesses. `npm run test:assignment-authoring` intentionally remains failing.
A minimal host normalization proposal is retained externally; applying a repair
to protected grading awaits the scope decision already requested. The portable
checker and host-grading source remain byte-exact to production. The candidate
must not be described as release-ready until the positive witnesses pass with
independent negative controls and applicable source verification.

## Resources and reproducibility

Lock SHA-256: student
`509fa0c125384fcae3683c32ab622a920042ca1b57fb9b3fbd201c67ff9d94cf`;
teacher `8f2429aa40d5d17f97e721ed270b6d68b6c3ca1fa2ceca44d4f574b02598ec16`.
Existing valid installations were reused. Node 22.22.2 student checks; Node
24.21.0 teacher/compiled driver. No dependency upgrade.

Proof run: 89.12 s, 409,156 KiB peak process RSS. Client validation p50/p95/p99
0.058/0.166/0.607 ms; generation 0.195/0.346/0.870 ms (max 43.11 ms). These are
configured construction timings, not claimed improvements over random practice.
Compiled run: 142.07 s, 420,868 KiB driver peak; 49 UI preview/key pairs p50/p95
1,207.8/1,280.4 ms, including the real bridge/browser waits. Local SQL template
instantiation 6.38 ms; key authorization 1.22 ms. The measured 120-case SQL
validation probe changed from p95 7.14 ms / max 291.83 ms to 3.92 / 5.86 ms by
comparing the same ordered tuple once, rather than rebuilding every candidate.

Web production build: 28.66 s, 1,888,316 KiB peak process RSS; native web:
27.67 s, 1,713,336 KiB. Candidate web 18,570,503 bytes versus observed released
16,813,356 bytes, +1,757,147 bytes. New retained resolver storage is 1,555,320
bytes; the remainder primarily schema/client code. Teacher JS is 836,629 bytes
(204,861 gzip); no unsupported same-machine teacher baseline speedup is claimed.

Initial disk 134 GiB free, final checks about 131 GiB; inodes remain ample.
One existing isolated backend, no extra worktree/dependency install. Unique logs,
original failures, prototype evidence and reports remain bounded under
`~/artifacts/Calcura/mathematical-authoring-m2-20261203`. Builds are regenerable;
no blanket cleanup, production reset or historical-certificate edit occurred.

Run the new checks with the existing installations:

```sh
npm run test:assignment-authoring
CLASSROOM_REPO=/path/to/Calcura-Classroom CALCURA_M2_EVIDENCE=/external/evidence \
  node tests/assignment-authoring-m2/offline-resolvers.mjs
# local-browser.mjs additionally requires the documented isolated Supabase workdir
# and CONFIRM_ISOLATED_SUPABASE=1; it refuses the teacher repository as backend.
```

## Deferred scope

Arbitrary integrals, other parameter families, individualized parameter ranges,
assessment restrictions, exports/printing, analytics, question banks, UI redesign,
billing, numerical integration and Milestone 3 remain excluded.
