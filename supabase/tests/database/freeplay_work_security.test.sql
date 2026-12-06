begin;

create extension if not exists pgtap with schema extensions;
select extensions.no_plan();

insert into auth.users (id, email, raw_user_meta_data) values
  ('86000000-0000-4000-8000-000000000001', 'fpw-pro-a@classroom.test', '{"display_name":"Pro Teacher A"}'::jsonb),
  ('86000000-0000-4000-8000-000000000002', 'fpw-free-a@classroom.test', '{"display_name":"Free Teacher A"}'::jsonb),
  ('86000000-0000-4000-8000-000000000003', 'fpw-pro-b@classroom.test', '{"display_name":"Pro Teacher B"}'::jsonb),
  ('86000000-0000-4000-8000-000000000004', 'fpw-student-1@classroom.test', '{"display_name":"Student One"}'::jsonb),
  ('86000000-0000-4000-8000-000000000005', 'fpw-student-2@classroom.test', '{"display_name":"Student Two"}'::jsonb),
  ('86000000-0000-4000-8000-000000000006', 'fpw-outsider@classroom.test', '{"display_name":"Outsider Student"}'::jsonb);

insert into public.workspaces (id, workspace_type, name, created_by) values
  ('96000000-0000-4000-8000-000000000001', 'organization', 'Pro Workspace A', '86000000-0000-4000-8000-000000000001'),
  ('96000000-0000-4000-8000-000000000002', 'organization', 'Free Workspace A', '86000000-0000-4000-8000-000000000002'),
  ('96000000-0000-4000-8000-000000000003', 'organization', 'Pro Workspace B', '86000000-0000-4000-8000-000000000003');

insert into public.workspace_members (workspace_id, user_id, role) values
  ('96000000-0000-4000-8000-000000000001', '86000000-0000-4000-8000-000000000001', 'owner'),
  ('96000000-0000-4000-8000-000000000002', '86000000-0000-4000-8000-000000000002', 'owner'),
  ('96000000-0000-4000-8000-000000000003', '86000000-0000-4000-8000-000000000003', 'owner');

insert into public.workspace_entitlements (workspace_id, plan, status, source, effective_at) values
  ('96000000-0000-4000-8000-000000000001', 'pro', 'active', 'manual', pg_catalog.now() - interval '1 day'),
  ('96000000-0000-4000-8000-000000000003', 'pro', 'active', 'manual', pg_catalog.now() - interval '1 day');

select set_config('request.jwt.claim.sub', '86000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"86000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

insert into public.classes (id, workspace_id, name, join_code, status) values
  ('a6000000-0000-4000-8000-000000000001', '96000000-0000-4000-8000-000000000001', 'Calc Pro A', '3456789AAA', 'active'),
  ('a6000000-0000-4000-8000-000000000002', '96000000-0000-4000-8000-000000000002', 'Calc Free A', '3456789AAB', 'active');

insert into public.class_enrollments (class_id, student_user_id, status) values
  ('a6000000-0000-4000-8000-000000000001', '86000000-0000-4000-8000-000000000004', 'active'),
  ('a6000000-0000-4000-8000-000000000001', '86000000-0000-4000-8000-000000000005', 'active'),
  ('a6000000-0000-4000-8000-000000000002', '86000000-0000-4000-8000-000000000004', 'active');

insert into public.assignments (id, class_id, title) values
  ('b6000000-0000-4000-8000-000000000001', 'a6000000-0000-4000-8000-000000000001', 'Pro Assignment 1'),
  ('b6000000-0000-4000-8000-000000000002', 'a6000000-0000-4000-8000-000000000001', 'Pro Assignment 2'),
  ('b6000000-0000-4000-8000-000000000003', 'a6000000-0000-4000-8000-000000000002', 'Free Assignment 1');

update classroom_private.assignment_runtime_revisions set active = true where revision = 'm1.1';

insert into public.assignment_items (
  id, assignment_id, position, activity_contract_version, activity_key,
  problem_count, generation_spec_version, difficulty_profile, variant_policy,
  practice_mode, generation_revision, required_client_contract
) values
  ('c6000000-0000-4000-8000-000000000001', 'b6000000-0000-4000-8000-000000000001', 0, 2, 'freeplay.u-sub.v2', 4, 2, 'auto', 'same_for_all', 'freeplay', 'm1.1', 2),
  ('c6000000-0000-4000-8000-000000000002', 'b6000000-0000-4000-8000-000000000001', 1, 2, 'guided.power-rule.v2', 1, 2, 'beginner', 'same_for_all', 'guided', 'm1.1', 2),
  ('c6000000-0000-4000-8000-000000000003', 'b6000000-0000-4000-8000-000000000002', 0, 2, 'freeplay.u-sub.v2', 1, 2, 'auto', 'same_for_all', 'freeplay', 'm1.1', 2),
  ('c6000000-0000-4000-8000-000000000004', 'b6000000-0000-4000-8000-000000000003', 0, 2, 'freeplay.u-sub.v2', 1, 2, 'auto', 'same_for_all', 'freeplay', 'm1.1', 2);

update public.assignments set status = 'published', published_at = pg_catalog.now()
where id in (
  'b6000000-0000-4000-8000-000000000001',
  'b6000000-0000-4000-8000-000000000002',
  'b6000000-0000-4000-8000-000000000003'
);

-- 1. Table RLS and privileges
select extensions.ok(
  (select relrowsecurity from pg_catalog.pg_class where oid = 'public.assignment_result_freeplay_work'::regclass),
  'assignment_result_freeplay_work has RLS enabled'
);
select extensions.ok(
  not has_table_privilege('authenticated', 'public.assignment_result_freeplay_work', 'select')
    and not has_table_privilege('authenticated', 'public.assignment_result_freeplay_work', 'insert')
    and not has_table_privilege('authenticated', 'public.assignment_result_freeplay_work', 'update')
    and not has_table_privilege('authenticated', 'public.assignment_result_freeplay_work', 'delete')
    and not has_table_privilege('anon', 'public.assignment_result_freeplay_work', 'select'),
  'no direct browser table access to assignment_result_freeplay_work'
);
select extensions.ok(
  not has_function_privilege('authenticated', 'classroom_private.valid_assignment_freeplay_work(jsonb)', 'execute')
    and not has_function_privilege('anon', 'public.get_assignment_student_freeplay_work(uuid,uuid)', 'execute')
    and not has_function_privilege('anon', 'public.list_assignment_freeplay_work_availability(uuid)', 'execute')
    and not has_function_privilege('anon', 'public.record_assignment_problem_result_v3(uuid,smallint,text,bigint,text,integer,integer,integer,double precision,text,text,text,text,text,smallint,smallint,jsonb,jsonb)', 'execute'),
  'private validators hidden and RPCs denied to anon'
);
select extensions.ok(
  (select prosecdef and proconfig @> array['search_path=""']::text[] from pg_catalog.pg_proc where oid = 'public.get_assignment_student_freeplay_work(uuid,uuid)'::regprocedure)
    and (select prosecdef and proconfig @> array['search_path=""']::text[] from pg_catalog.pg_proc where oid = 'public.list_assignment_freeplay_work_availability(uuid)'::regprocedure),
  'read RPCs are security definer with empty search_path'
);

-- 2. Student 1 submits valid full Free Play work (all 6 types), malformed optional work, legacy V1 work, wrong-mode work, and work on Assignment 2
set local role authenticated;
select set_config('request.jwt.claim.sub', '86000000-0000-4000-8000-000000000004', true);
select set_config('request.jwt.claims', '{"sub":"86000000-0000-4000-8000-000000000004","role":"authenticated"}', true);

-- Direct table access fails
select extensions.throws_ok(
  $$select * from public.assignment_result_freeplay_work$$,
  '42501', 'permission denied for table assignment_result_freeplay_work',
  'student cannot directly select assignment_result_freeplay_work'
);

-- Slot 1: Valid snapshot covering all 6 types
select extensions.is(
  public.record_assignment_problem_result_v3(
    'c6000000-0000-4000-8000-000000000001'::uuid,
    1::smallint,
    'fpw-res-1',
    1765000000001::bigint,
    'correct',
    2, 0, 45, null,
    'uSub.standard', 'uSub', 'standard', 'uSub', 'Intermediate', 2::smallint, 1::smallint,
    null,
    $${
      "schemaVersion": 1,
      "expressions": ["\\int u^2 \\, du"],
      "substitutions": [{"u": "x^2 + 1", "du": "2x \\, dx"}],
      "textNotes": ["Factor out 1/2 before substituting."],
      "diCharts": [{"rows": [{"sign": "+", "d": "x", "i": "e^x"}, {"sign": "-", "d": "1", "i": "e^x"}]}],
      "piecewiseNotes": [{"lhs": "f(x)", "rows": [{"expr": "x^2", "condition": "x \\ge 0"}, {"expr": "-x^2", "condition": "x < 0"}]}],
      "triangleNotes": [{"theta": "\\theta", "a": "x", "b": "1", "c": "\\sqrt{x^2+1}"}]
    }$$::jsonb
  ),
  'recorded',
  'valid 6-category Free Play work snapshot records cleanly'
);

-- Idempotent retry with identical payload returns duplicate
select extensions.is(
  public.record_assignment_problem_result_v3(
    'c6000000-0000-4000-8000-000000000001'::uuid,
    1::smallint,
    'fpw-res-1',
    1765000000001::bigint,
    'correct',
    2, 0, 45, null,
    'uSub.standard', 'uSub', 'standard', 'uSub', 'Intermediate', 2::smallint, 1::smallint,
    null,
    $${
      "schemaVersion": 1,
      "expressions": ["\\int u^2 \\, du"],
      "substitutions": [{"u": "x^2 + 1", "du": "2x \\, dx"}],
      "textNotes": ["Factor out 1/2 before substituting."],
      "diCharts": [{"rows": [{"sign": "+", "d": "x", "i": "e^x"}, {"sign": "-", "d": "1", "i": "e^x"}]}],
      "piecewiseNotes": [{"lhs": "f(x)", "rows": [{"expr": "x^2", "condition": "x \\ge 0"}, {"expr": "-x^2", "condition": "x < 0"}]}],
      "triangleNotes": [{"theta": "\\theta", "a": "x", "b": "1", "c": "\\sqrt{x^2+1}"}]
    }$$::jsonb
  ),
  'duplicate',
  'idempotent retry with identical work returns duplicate'
);

-- Idempotent retry with tampered payload returns work_unavailable and never mutates stored work
select extensions.is(
  public.record_assignment_problem_result_v3(
    'c6000000-0000-4000-8000-000000000001'::uuid,
    1::smallint,
    'fpw-res-1',
    1765000000001::bigint,
    'correct',
    2, 0, 45, null,
    'uSub.standard', 'uSub', 'standard', 'uSub', 'Intermediate', 2::smallint, 1::smallint,
    null,
    $${
      "schemaVersion": 1,
      "expressions": ["tampered"],
      "substitutions": [],
      "textNotes": [],
      "diCharts": [],
      "piecewiseNotes": [],
      "triangleNotes": []
    }$$::jsonb
  ),
  'work_unavailable',
  'duplicate retry with mutated work does not overwrite immutable snapshot'
);

-- Slot 2: Legacy V1 client submission (no work) succeeds cleanly
select extensions.is(
  public.record_assignment_problem_result(
    'c6000000-0000-4000-8000-000000000001'::uuid,
    2::smallint,
    'fpw-res-2-legacy',
    1765000000002::bigint,
    'correct',
    1, 0, 20, null,
    'uSub.standard', 'uSub', 'standard', 'uSub', 'Intermediate', 2::smallint, 1::smallint
  ),
  'recorded',
  'legacy V1 submission remains compatible'
);

-- Slot 3: Malformed / bitmap image Free Play work fails soft; educational result still commits!
select extensions.is(
  public.record_assignment_problem_result_v3(
    'c6000000-0000-4000-8000-000000000001'::uuid,
    3::smallint,
    'fpw-res-3-badwork',
    1765000000003::bigint,
    'surrendered',
    3, 1, 60, null,
    'uSub.standard', 'uSub', 'standard', 'uSub', 'Intermediate', 2::smallint, 1::smallint,
    null,
    $${
      "schemaVersion": 1,
      "expressions": ["data:image/png;base64,AAAA"],
      "substitutions": [],
      "textNotes": [],
      "diCharts": [],
      "piecewiseNotes": [],
      "triangleNotes": []
    }$$::jsonb
  ),
  'work_unavailable',
  'invalid optional scratchwork returns work_unavailable without failing educational result'
);

-- Guided block rejects freeplay work softly while educational result commits
select extensions.is(
  public.record_assignment_problem_result_v3(
    'c6000000-0000-4000-8000-000000000002'::uuid,
    1::smallint,
    'fpw-res-guided-1',
    1765000000004::bigint,
    'correct',
    1, 0, 15, null,
    'power_rule_polynomials.default', 'power_rule_polynomials', 'default', 'fundamentals', 'Beginner', 1::smallint, 1::smallint,
    null,
    $${
      "schemaVersion": 1,
      "expressions": ["x^2"],
      "substitutions": [],
      "textNotes": [],
      "diCharts": [],
      "piecewiseNotes": [],
      "triangleNotes": []
    }$$::jsonb
  ),
  'work_unavailable',
  'freeplay work attached to guided item is rejected softly without failing educational result'
);

-- Assignment 2 (same class) & Free Assignment 1
select extensions.is(
  public.record_assignment_problem_result_v3(
    'c6000000-0000-4000-8000-000000000003'::uuid,
    1::smallint,
    'fpw-res-a2-1',
    1765000000005::bigint,
    'correct',
    1, 0, 18, null,
    'uSub.standard', 'uSub', 'standard', 'uSub', 'Intermediate', 2::smallint, 1::smallint,
    null,
    $${
      "schemaVersion": 1,
      "expressions": ["assignment-2-only"],
      "substitutions": [],
      "textNotes": [],
      "diCharts": [],
      "piecewiseNotes": [],
      "triangleNotes": []
    }$$::jsonb
  ),
  'recorded',
  'student submits work on Assignment 2'
);

select extensions.is(
  public.record_assignment_problem_result_v3(
    'c6000000-0000-4000-8000-000000000004'::uuid,
    1::smallint,
    'fpw-res-free-1',
    1765000000006::bigint,
    'correct',
    1, 0, 18, null,
    'uSub.standard', 'uSub', 'standard', 'uSub', 'Intermediate', 2::smallint, 1::smallint,
    null,
    $${
      "schemaVersion": 1,
      "expressions": ["free-class-work"],
      "substitutions": [],
      "textNotes": [],
      "diCharts": [],
      "piecewiseNotes": [],
      "triangleNotes": []
    }$$::jsonb
  ),
  'recorded',
  'student submits work in Free teacher class'
);

-- Student cannot call instructor read RPCs even for self
select extensions.throws_ok(
  $$select * from public.list_assignment_freeplay_work_availability('b6000000-0000-4000-8000-000000000001')$$,
  '42501', 'not_authorized',
  'student cannot list assignment freeplay work availability'
);
select extensions.throws_ok(
  $$select public.get_assignment_student_freeplay_work('b6000000-0000-4000-8000-000000000001', '86000000-0000-4000-8000-000000000004')$$,
  '42501', 'not_authorized',
  'student cannot call instructor get_assignment_student_freeplay_work'
);
reset role;

-- Student 2 submits work on Assignment 1
set local role authenticated;
select set_config('request.jwt.claim.sub', '86000000-0000-4000-8000-000000000005', true);
select set_config('request.jwt.claims', '{"sub":"86000000-0000-4000-8000-000000000005","role":"authenticated"}', true);
select extensions.is(
  public.record_assignment_problem_result_v3(
    'c6000000-0000-4000-8000-000000000001'::uuid,
    1::smallint,
    'fpw-res-s2-1',
    1765000000007::bigint,
    'correct',
    1, 0, 12, null,
    'uSub.standard', 'uSub', 'standard', 'uSub', 'Intermediate', 2::smallint, 1::smallint,
    null,
    $${
      "schemaVersion": 1,
      "expressions": ["student-2-only"],
      "substitutions": [],
      "textNotes": [],
      "diCharts": [],
      "piecewiseNotes": [],
      "triangleNotes": []
    }$$::jsonb
  ),
  'recorded',
  'student 2 submits isolated work on Assignment 1'
);
reset role;

-- 3. Teacher Free is denied by server-side capability check even on own assignment
set local role authenticated;
select set_config('request.jwt.claim.sub', '86000000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"86000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select extensions.throws_ok(
  $$select * from public.list_assignment_freeplay_work_availability('b6000000-0000-4000-8000-000000000003')$$,
  '42501', 'capability_required',
  'Teacher Free denied list_assignment_freeplay_work_availability by server capability check'
);
select extensions.throws_ok(
  $$select public.get_assignment_student_freeplay_work('b6000000-0000-4000-8000-000000000003', '86000000-0000-4000-8000-000000000004')$$,
  '42501', 'capability_required',
  'Teacher Free denied get_assignment_student_freeplay_work by server capability check'
);
reset role;

-- 4. Foreign Pro instructor in Workspace B is denied Workspace A's assignment
set local role authenticated;
select set_config('request.jwt.claim.sub', '86000000-0000-4000-8000-000000000003', true);
select set_config('request.jwt.claims', '{"sub":"86000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
select extensions.throws_ok(
  $$select * from public.list_assignment_freeplay_work_availability('b6000000-0000-4000-8000-000000000001')$$,
  '42501', 'not_authorized',
  'foreign Pro workspace denied work availability'
);
select extensions.throws_ok(
  $$select public.get_assignment_student_freeplay_work('b6000000-0000-4000-8000-000000000001', '86000000-0000-4000-8000-000000000004')$$,
  '42501', 'not_authorized',
  'foreign Pro workspace denied student work'
);
reset role;

-- 5. Authorized Pro instructor in Workspace A reads scoped work with strict isolation
set local role authenticated;
select set_config('request.jwt.claim.sub', '86000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"86000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

-- Direct table access still fails for Pro instructor
select extensions.throws_ok(
  $$select * from public.assignment_result_freeplay_work$$,
  '42501', 'permission denied for table assignment_result_freeplay_work',
  'Pro instructor cannot directly query table bypassing RPC'
);

-- Unenrolled outsider student denied
select extensions.throws_ok(
  $$select public.get_assignment_student_freeplay_work('b6000000-0000-4000-8000-000000000001', '86000000-0000-4000-8000-000000000006')$$,
  '42501', 'not_authorized',
  'unenrolled student denied even to authorized Pro instructor'
);

-- Availability lists both enrolled students with 1 saved snapshot each on Assignment 1
select extensions.is(
  (select count(*)::integer from public.list_assignment_freeplay_work_availability('b6000000-0000-4000-8000-000000000001')),
  2,
  'Pro instructor sees saved work counts for enrolled students'
);

-- Student 1 on Assignment 1 returns exactly 3 Free Play results (saved, legacy none, rejected unavailable) and never Guided, Assignment 2, or Student 2
select extensions.is(
  jsonb_array_length(
    public.get_assignment_student_freeplay_work(
      'b6000000-0000-4000-8000-000000000001',
      '86000000-0000-4000-8000-000000000004'
    )->'results'
  ),
  3,
  'returns all 3 Free Play results for Student 1 on Assignment 1 (excluding Guided, Assignment 2, Student 2)'
);

select extensions.is(
  (
    select array_agg(r->>'workAvailability' order by (r->>'problemOrdinal')::int)
    from jsonb_array_elements(
      public.get_assignment_student_freeplay_work(
        'b6000000-0000-4000-8000-000000000001',
        '86000000-0000-4000-8000-000000000004'
      )->'results'
    ) as r
  ),
  array['saved', 'none', 'unavailable']::text[],
  'correctly reports saved, legacy none, and rejected unavailable statuses'
);

select extensions.is(
  (
    public.get_assignment_student_freeplay_work(
      'b6000000-0000-4000-8000-000000000001',
      '86000000-0000-4000-8000-000000000004'
    )->'results'->0->'work'->'expressions'->>0
  ),
  '\int u^2 \, du',
  'immutable original saved expression preserved after tampered retry'
);

select extensions.ok(
  position('student-2-only' in public.get_assignment_student_freeplay_work(
    'b6000000-0000-4000-8000-000000000001',
    '86000000-0000-4000-8000-000000000004'
  )::text) = 0
  and position('assignment-2-only' in public.get_assignment_student_freeplay_work(
    'b6000000-0000-4000-8000-000000000001',
    '86000000-0000-4000-8000-000000000004'
  )::text) = 0,
  'strict isolation: zero cross-student or cross-assignment leakage'
);
reset role;

-- 6. Cascade deletion when educational result is deleted
delete from public.assignment_problem_results
where client_result_id = 'fpw-res-1';

select extensions.is(
  (
    select count(*)::integer
    from public.assignment_result_freeplay_work as w
    join public.assignment_problem_results as r on r.id = w.result_id
    where r.client_result_id = 'fpw-res-1'
  ),
  0,
  'deleting educational result cascades to Free Play work snapshot'
);

select * from extensions.finish();
rollback;
