# Calcura Classroom engineering rules

This repository is the teacher and institutional control plane. Read `README.md`, then the relevant contract below before changing architecture or auth.

## Source of truth

- Auth behavior and session lifecycle: `src/features/auth/`.
- Supabase environment parsing and browser client: `src/lib/supabase/`.
- Domain contracts: `src/types/domain.ts`, `src/contracts/assignmentActivities.ts`, and `docs/DATA_MODEL.md`.
- Database configuration and migrations: `supabase/config.toml` and `supabase/migrations/`.
- Database policy/RPC security boundary: `docs/RLS_SECURITY_MODEL.md` and `supabase/tests/database/`.
- Typed database-facing behavior: `src/features/workspaces/`, `src/features/classes/`, `src/features/assignments/`, and generated `src/types/database.generated.ts`.
- Authenticated teacher shell and class routes: `src/app/TeacherLayout.tsx`, `src/app/routes.tsx`, and feature-scoped class/workspace pages and hooks.
- Unit, integration, and browser checks: `tests/`.
- Architecture decisions and cross-repository contracts: `docs/`.

## Critical invariants

- Calcura (`Kajin-0/Calcura`) remains the only mathematics engine. Do not duplicate solver, grading, equivalence, generation, or student mathematical correctness logic here.
- Use the same Supabase project and Auth users as Calcura. Browser code may use only the URL and publishable key. Never put service-role, secret, SMTP, or Stripe credentials in Vite code, public files, or client-readable environment variables.
- Never authorize from `user_metadata` or another user-editable claim. Authorization is workspace-scoped and must be derived from immutable server-side membership and database policy predicates.
- Phase 1 authorizes local Supabase development only. Never run linked/remote migration, reset, repair, or schema mutation commands without explicit authorization for that phase. The hosted Calcura schema must be baselined before production deployment.
- Every exposed table must have RLS enabled and reviewed policies. `TO authenticated` by itself is not authorization. UPDATE policies need appropriate `USING` and `WITH CHECK` predicates.
- RLS predicates use immutable server-side membership/enrollment rows and `(select auth.uid())`; never use user-editable metadata or a browser-supplied UUID as authorization. Keep policy helpers in the non-exposed `classroom_private` schema and avoid recursion.
- Do not grant ordinary clients hard-delete access to tenant rows. Workspace membership writes and student enrollment writes are limited to the reviewed database RPC paths.
- SECURITY DEFINER functions are exceptional: fixed empty `search_path`, fully qualified objects, no dynamic SQL, caller derived from `auth.uid()`, minimal return shape, and explicit execution grants. Document and adversarially test each one.
- Class join codes are invitation tokens: never return them through ordinary class reads; only workspace staff may retrieve them. A join code grants only the narrow `join_class_by_code` operation.
- The four Phase 1 exposed tables (`workspaces`, `workspace_members`, `classes`, `class_enrollments`) all require explicit grants plus RLS. Students are class enrollees, never workspace members.
- Privileged server operations must authorize the caller before using privileged credentials.
- Do not ship fake student, class, assignment, analytics, revenue, or customer data in product components.
- Do not add institutional integrations before a defined product requirement. Do not implement Stripe or billing before the designated billing phase.
- Do not make destructive changes to the Calcura student repository. It is read-only reference material from this repository.
- Cross-repository contracts, including learning events, must be versioned and reviewed at both boundaries.
- Classroom assignments store teacher intent only. Never persist generated math, answer/solution content, solver internals, or Calcura taxonomy IDs as assignment identity. Published and archived practice blocks are immutable at the database layer.
- Milestone 1 V2 catalog, retained resolver and coordinated readiness rules are in `docs/ASSIGNMENT_CONTRACT_V2.md`. Preserve V1 identities and verify the Calcura-owned catalog projection before changing assignment compatibility.
- Assignment activity identity is `(activity_contract_version, activity_key)`. V1 semantics are stable; incompatible practice-family changes require a new versioned key and a reviewed Calcura mapping.
- Workspace roles are `owner`, `admin`, and `educator`. Students are class enrollees, not administrative workspace members.
- `assignment_problem_results` is one client-reported terminal result per student/assignment-item/problem ordinal. Only `correct` and `surrendered` count; abandoned attempts remain personal Calcura history only. The authenticated-only recording RPC derives `student_user_id` from `auth.uid()`, validates active enrollment and assignment/class/workspace lifecycle, and acknowledges duplicate slots without overwriting the first result.
- Assignment results contain no generated mathematics. Performance and taxonomy columns are browser-reported context, not cryptographically verified academic truth. Students may select only their own rows; teacher email/progress is exposed only through the independently membership-authorized progress RPC.
- `get_assignment_analytics` is a teacher-only, SECURITY DEFINER aggregate RPC over existing terminal result rows; it must validate active workspace owner/admin/educator membership internally, expose only active enrollees for a published/archived assignment, and return no raw generated math or unrelated auth data. Analytics definitions are terminal-result based: correct+surrendered complete slots, only correct contributes to accuracy, and a missing result is not a wrong answer.
- `get_workspace_dashboard` is a read-only teacher-only aggregate over active classes, enrollments, published assignments, and existing terminal result rows. Do not replace it with raw-result browser fetches or N+1 assignment RPCs; keep its authorization and null-denominator semantics intact.
- Phase 6 adds no student telemetry or result-table fields. “Started” means at least one terminal result exists (unsubmitted and abandoned work cannot be observed); attempts/time/outcome remain client-reported measurements. Keep student and cross-workspace access denied.
- Workspace entitlements are server-owned and workspace-scoped. Missing, future-effective, canceled, or expired rows resolve to `teacher_free`; browser clients never write entitlements or infer a plan from mutable user metadata. Plan-to-capability mapping lives in the single database capability registry, and all existing classroom/assignment/analytics features remain available to Teacher Free. UI capability gating is presentation only; any future restricted operation must independently check the capability server-side.

## Validation

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
npm run test:ci
npm run supabase:reset
npm run test:db
npm run types:db
npm run supabase -- db advisors --local
```

Run the checks relevant to the change. Never claim that production data or remote policies were tested by local client tests.

## Authorized product work and commercial boundaries

Milestones 1–4 are deployed. Historical phase-only descriptions above are not evidence that billing, mixed assignments or advanced analytics are still unimplemented. See `docs/COMMERCIAL_READINESS_M5.md`, `docs/ENTITLEMENTS.md` and dated closure receipts for observed status. Teacher Free retains ordinary teaching; Pro authoring, advanced analytics and CSV remain server-capability guarded.

Use the owner’s current scope. An authorized audit includes reversible fixes, regression coverage and targeted refinements supported by evidence. Treat prior aesthetic preferences as references. Keep broader redesign separate unless requested. Preserve student-free access, authorization, data integrity, assignment immutability and cross-product contracts. New commercial policy needs explicit owner direction. Commercial readiness work never authorizes live charges, payment-mode switches, customer entitlement changes, outreach or deployment. Test-mode Stripe, local policy fixtures and actual public email receipt must be reported separately. Do not modify the student application for marketing or billing presentation work.
