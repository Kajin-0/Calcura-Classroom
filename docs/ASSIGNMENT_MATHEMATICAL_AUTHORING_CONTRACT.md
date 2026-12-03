# Configured assignment intent and templates — Milestone 2

Candidate only. No production migration, activation or deployment is authorized.
V1 and V2/m1.1 keep their existing semantics and retained bytes.

## Finite mathematical intent

Calcura owns `services/classroom/assignmentParameterSchemaSource.ts` and its
generated `assignmentParameterCatalog.json`. There are 20 editor structures,
12,562 valid configurations and 14 eligible activity/profile bindings. The
complete support and exclusions are in `mathematical-authoring-m2-inventory.json`.
All 869 improper tuples / 25 variants remain unchanged. Standard/different-scale
polynomial substitution, four elementary trig forms, four proper polynomial FTC
structures and the linear exponential formula/DI by-parts subset use shared
production constructors. They do not steer random generators or edit solutions
by string replacement. Ordinary random selection and retries are unchanged.

Basic trig deliberately follows the actual modern assignment route: the factory
is called without a difficulty argument and then receives the existing assignment
profile normalization. Its four reachable functions and source metadata are
preserved; the unreachable fallback is not treated as its parameter definition.

Configured slot JSON has exactly these fields:

```json
{
  "schemaVersion": 1,
  "constructorRevision": "m2.2",
  "variant": "polynomial-u-sub.standard",
  "parameters": { "k": 2, "c": 2, "n": 4 }
}
```

Values must match one complete allowed tuple for the selected activity/profile.
Unknown keys, wrong primitive types, unsupported bounds and incompatible values
are refused. No clamping or fallback is permitted. The teacher projection and
database data are generated from this same catalog, not separate math validators.
Run `node scripts/sync-assignment-parameters.cjs` to verify synchronization.

## Published identity and compatibility

The practice-block contract remains version 2, with generation spec 2. Any block
containing configured content requires resolver revision **m2.2** and client
contract **3**. Older clients therefore refuse it with existing update guidance
before generating a different question. Configuration is carried by the existing
stable slot identity; source ordinal, lock and display order retain their meaning.

Each configured slot is same-for-all independently of its block variant policy.
Unconfigured slots retain the original m1.1 seed domain and execute the original
m1.1 worker, even in an m2.2 block. Editing one slot never changes its neighbors'
generation. Explicit replacement clears parameters and creates a new regeneration
seed. Ordinary regeneration refuses configured slots; bulk regeneration skips
them. Lock and reorder retain parameters. A block's generation options cannot
silently clear configured content: replace it explicitly before changing them.

Configured seeds bind the block/slot UUIDs, generation seed, activity/profile,
revision and canonical parameters. UUID case, JSON field order, student identity
and display position cannot change that seed. Both envelope and parameter keys
are canonicalized before hashing. Preview and student delivery use the same
retained constructor worker and exact seed. New identities from template copies
have fresh generated seeds but retain the saved mathematical parameters.

`public/assignment-resolvers/m2.2.js` has its own manifest and schema fingerprint.
Normal builds only validate it. Its retained byte hash is
`939b5a84d9b2998aae1e8924b829efcd5088fcad4d70402c2b7e73652aaefddd`.
The parameter catalog SHA-256 is
`a6506369036ef22eb843e05e2a0ef8a03bd57ddee76c45992842b5775d4bd9fd`.
The original m1.1 hash remains
`da6dc56e2d98c8fb6a825827b3e1f738723b9f708e39c6da261ce68e69d30955`.
The retired, unshipped m2.1 development prototype is preserved externally as
evidence; it is not an application asset or production revision.

## Authoring, preview and worked answers

The existing Pro slot editor owns save/cancel/reset, explicit replacement and
parameter controls. Invalid drafts cannot be saved or previewed as valid content.
Every model is constructed anew: steps, hints, answers, classifications, policies,
domains, variable context and taxonomy remain production-owned. Cancel never
persists mathematical changes. Optimistic timestamps refuse stale saves.

Preview protocol 3 adds an explicit `student` or `answer-key` view and pins the
new resolver and parameter identities. Exact origin, parent/frame window, request
shape and active request ID checks remain. Protocols 1 and 2 are preserved.
Interactive preview still runs Calcura's real gameplay. The read-only answer-key
view displays existing worked solutions (only the final canonical answer for
Free Play). It performs no grading or persistence. Individualized keys are labeled
representative; configured keys are exact. The instructor application never
stores generated solutions. Pro authorization is checked by a staff-authorized
RPC; local browser mathematics is not a secure examination-answer secrecy system.
Teacher Free retains complete basic student-view previews and feedback.

The additive `prepare_assignment_authoring_slots` RPC delegates all existing
slot authorization, entitlement and draft checks, then returns complete intent.
This avoids losing configuration on reopen while preserving the original RPC's
return signature for old clients. No existing RPC loses compatibility.

## Templates and authorization

Only Calcura-Classroom owns
`20261203135005_mathematical_authoring_m2.sql`. Test it exclusively against an
isolated local migration chain. It is not approved for hosted application.

Templates are workspace-scoped bounded snapshots of title, ordered practice
blocks, revision requirements and compatible slot order/lock/configuration.
They contain no learner identities, results, due dates, generated answers or
published IDs. Instantiation creates an independent draft with fresh IDs/seeds.
Deleting a template cannot change an assignment: drafts never depend on a live
template row. Rename and delete use optimistic timestamps. Copying across
workspaces is refused.

All mutations are RPC-only and enforce the existing server-owned
`advanced_assignment_editing` capability and active staff membership. Template
reads use workspace RLS. Students never become administrative workspace members.
The new runtime-readiness row is private, starts disabled and cannot be enabled
by ordinary clients. Publication validates parameters and compatibility atomically.
Published parameters remain immutable. Expiry denies new Pro operations while
preserving assigned work, result access and student completion.

No pricing, billing registry, student access, personal practice, keyboard, audio,
portable checker or advanced assessment policy is changed. Production release
requires separate coordinated review and deployment authorization.
