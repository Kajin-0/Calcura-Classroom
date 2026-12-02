# Assignment contract V2 — Milestone 1

Calcura owns mathematics. Classroom stores validated intent, not problem/answer
snapshots. The canonical data catalog is
`services/classroom/assignmentCurriculumCatalog.ts`. Its teacher projection is
checked by `node scripts/sync-assignment-catalog.cjs <Classroom checkout>`.

## Eligible content

The catalog has 32 Guided activity categories covering the 20 primary legacy
routes, the seven earlier conceptual families and eight improper families, at
43 supported source-difficulty profiles. All 37 ordinary Free Play picker
constructors are eligible, covering their existing 198 leaves. Free Play keeps
its native generated taxonomy/source difficulty: `auto` means no new difficulty
filter. The 22 emergency slots remain personal-practice recovery, not selectable
assignment activities. Zero-weight conceptual difficulty profiles are excluded;
the ordinary picker never reaches them. All variants within an exposed native
constructor remain available; this milestone adds no parameter or variant editor.
Unseeded legacy activities remain V1, not silently remapped to modern categories.

Assignment generation calls the production constructors and the same taxonomy,
answer-policy, variable and display normalization. It bypasses only session-wide
repeat suppression, which cannot determine immutable assigned content. Failed
selection never silently changes to another activity. Personal practice is not
routed through the assignment catalog or resolver.

## Wire fields

V1 fields and keys retain their existing meanings. A V2 block adds:

- `activity_contract_version: 2` and a catalog `.v2` activity key.
- `practice_mode: guided | freeplay` matching that key.
- `generation_spec_version: 2`.
- A catalog-supported `difficulty_profile`; Free Play accepts only `auto`.
- `variant_policy: same_for_all | individualized`.
- Database-generated immutable UUID `generation_seed` and block identity.
- `generation_revision: m1.1`, `required_client_contract: 2`.

The existing optional Pro slot overlay retains its UUID, original source ordinal,
regeneration seed, lock and display position. Unregenerated slots use their source
ordinal; reordered display position never affects generation. The V2 seed domain
also binds activity, mode, profile and resolver revision. Same-for-all omits
student identity. Individualized includes the stable authenticated identity;
finite parameter spaces may legitimately collide. Duplication keeps mode/revision
and structural locks/order, creates new identities, and clears regeneration seeds.

## Published-question stability

`public/assignment-resolvers/m1.1.js` is a self-contained retained worker compiled
from the production mathematical source. Its manifest includes actual bytes,
SHA-256, source input inventory and catalog identity. The client verifies bytes
before executing it as a Blob worker. The native/base CSP explicitly permits
`worker-src self blob:`, matching the existing web/PWA policy; script and network
permissions are unchanged. Normal builds validate this artifact, never regenerate it.
`scripts/retain-assignment-resolver.cjs --create` refuses existing artifacts.
The uncommitted development artifact was retained separately before its final
provenance-equipped build; it was never a published assignment revision.

Future mathematical generator changes must leave published resolver bytes and
catalog identities intact. Add a new revision/key and retain the old resolver
and compatible dispatch. Never rebuild `m1.1` with newer mathematics. Unsupported
keys/revisions fail explicitly; students are asked to update, not given a changed
question. The same pinned question is available offline after the application has
cached its resolver. Active account-authorized runs retain existing offline outbox
behavior. A reload/resume still follows the existing authorization refresh model;
network failure retains saved work rather than inventing authorization.

This is stronger than historical V1's current-generator seeded determinism. No
historical V1 assignment is claimed to have an immutable retained resolver.

## Completion and preview

The existing terminal result schema/RPC records correct or surrendered Free Play
as well as Guided, without mathematics or new telemetry. Guided attempts count
step submissions; Free Play attempts count complete answers. These measurements
are not presented as directly comparable step counts. Technical failures remain
uncharged. Assigned reroll is unavailable. Exit preserves the question, workspace,
attempts and cursor; correct-result storage failure leaves Continue retryable.

Preview protocol 2 uses the established allowlisted origin and parent-window
checks, rejects extra fields and stale requests, and carries only assignment
intent. Protocol 1 remains accepted for compatibility. The existing Calcura App,
controller, Guided and Free Play screens, editors and graders execute the preview.
Controller persistence, grades and personal/result recording are disabled there.
Basic preview uses source ordinals without materializing a Pro overlay. Existing
overlays are read and respected after a downgrade. Individualized preview is
representative; same-for-all versioned preview is exact.

## Database ownership and coordinated release

Only Calcura-Classroom owns the additive
`20261202173815_assignment_engine_parity_v2.sql` migration. Shared production
history was inspected read-only: it already includes the student-owned
`20261002023140_commit_safe_progress_sync` migration and the existing Classroom
migrations. Do not replay either repository's whole directory against production.
The new migration preserves RLS, membership, enrollment, draft-only mutation,
published immutability, Pro capability checks and idempotent result submission.

The private runtime-revision readiness flag starts **disabled**. Release review
must authorize the migration, deploy and verify compatible student assets/resolver
and preview, then enable this revision through an authorized operator procedure.
Teachers cannot enable it. V2 publication is blocked until readiness is verified;
existing V1 publication is unaffected. Old clients reject unsupported activities
and direct students to update. This implementation applies no production schema,
readiness, billing or deployment changes.

See `ASSIGNMENT_ENGINE_PARITY_M1.md` for current verification and deferred scope.
