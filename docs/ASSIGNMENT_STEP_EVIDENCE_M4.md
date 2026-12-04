# Assigned Guided step evidence v1

This evidence schema is independent of assignment client contract 3 and mathematical
resolver revisions m1.1/m2.2. It changes no problem or grading semantics.

## Wire and provenance

An optional `stepEvidence` accompanies the existing schema-1 terminal result.
`record_assignment_problem_result_v2` takes the unchanged V1 arguments plus
`p_step_evidence`. The V1 RPC and old outbox rows remain supported.

The evidence object has exactly: `schemaVersion:1`, `availability`, `problemId`,
`stepCount`, `generatorId`, `variationId`, `flowRevision`, and `steps`.
Availability is `complete` or `legacy_unavailable`. Each complete step has exactly
`ordinal` (1-based contiguous), `submissions` (1–3), `disposition` (correct or
surrendered), `role` and `contract` (nullable authored IDs). A surrender has three
counted submissions under the unchanged controller. Maximum 64 steps and 16 KiB.
Complete step totals must equal the terminal result's submissions and surrenders.

The result's existing authenticated student, assignment-item and ordinal bind the
evidence to coursework. Generator/variation/flow identify its instructional model.
`problemId` is a deterministic non-secret correlation token over the generated
source and step model. It is not a cryptographic signature, globally collision-free
identity or proof of student behavior. Published identity remains the existing
immutable assignment intent and retained resolver; this token never selects math.

## Capture and compatibility

Only accepted assigned Guided Continue transitions record dispositions. No checker
decision, attempt increment or reward changes. Technical failures, personal practice,
preview and exits before completion produce no terminal diagnostics. The optional
saved-session array contains only ordinal/submissions/disposition; invalid optional
state is discarded without invalidating educational work. A legacy session missing
earlier dispositions remains explicitly unavailable, even after later successes.

Delivery is atomic with the terminal result. A malformed optional payload records
the valid educational result and returns `diagnostics_unavailable`. The client keeps
the diagnostic delivery blocked and durable with that explicit reason; it does not
mark diagnostics successful or block subsequent coursework. A complete accepted
payload and first result are immutable. Duplicates cannot enrich or replace missing
historical evidence. Ordinary old-client results remain valid without diagnostics.

## Alignment, privacy and retention

Calcura owns `instructionalAnalyticsCatalog.json`; its synchronized Classroom and
database projections are verified by `scripts/sync-instructional-analytics.cjs --check`.
The initial common-role mapping contains 154 revision-2 improper instructional
positions, derived over all 869 tuples. Alignment includes trusted taxonomy, family, variant, source difficulty, generator,
variation, flow revision, ordinal, role and contract. Other steps retain result-local
ordinal identity and are not represented as a common instructional role. Labels
come from this catalog, never student text. Legacy missing evidence is reported.

Only terminal assigned Guided outcomes are stored. No raw responses, LaTeX histories,
scratchwork, keystrokes, device IDs, timelines, preview or personal-practice evidence
is collected. The student assignment panel explains this reporting. A diagnostic
row references its result with ON DELETE CASCADE and has no direct browser grants.
Active staff plus `advanced_analytics` are required by the authorized read RPC.
Student completion is independent of payment. These are client-reported educational
observations, not examination security or cryptographically verified behavior.

No hosted schema/readiness changes or new mathematical runtime are part of this
candidate. Classroom exclusively owns the additive M4 migration.
