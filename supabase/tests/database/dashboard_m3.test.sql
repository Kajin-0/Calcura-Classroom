begin;

create extension if not exists pgtap with schema extensions;
select extensions.no_plan();

insert into auth.users (id, email) values
  ('a2000000-0000-4000-8000-000000000001', 'dashboard-owner@classroom.test'),
  ('a2000000-0000-4000-8000-000000000002', 'dashboard-student-a@classroom.test'),
  ('a2000000-0000-4000-8000-000000000003', 'dashboard-student-b@classroom.test'),
  ('a2000000-0000-4000-8000-000000000004', 'dashboard-foreign@classroom.test'),
  ('a2000000-0000-4000-8000-000000000005', 'dashboard-outsider@classroom.test');

insert into public.workspaces (id, workspace_type, name, created_by) values
  ('a3000000-0000-4000-8000-000000000001', 'organization', 'Dashboard workspace', 'a2000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000002', 'organization', 'Foreign dashboard workspace', 'a2000000-0000-4000-8000-000000000004');
insert into public.workspace_members (workspace_id, user_id, role) values
  ('a3000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001', 'owner'),
  ('a3000000-0000-4000-8000-000000000002', 'a2000000-0000-4000-8000-000000000004', 'owner');

select set_config('request.jwt.claim.sub', 'a2000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"a2000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

select extensions.ok(
  has_function_privilege('authenticated', 'public.get_workspace_dashboard(uuid)', 'execute')
    and not has_function_privilege('anon', 'public.get_workspace_dashboard(uuid)', 'execute')
    and not has_function_privilege('public', 'public.get_workspace_dashboard(uuid)', 'execute'),
  'dashboard RPC is executable by authenticated clients only'
);
select extensions.ok((
  select p.prosecdef and p.proconfig @> array['search_path=""']::text[]
  from pg_catalog.pg_proc as p
  where p.oid = 'public.get_workspace_dashboard(uuid)'::regprocedure
), 'dashboard RPC has a fixed empty search path');
select extensions.is(
  (public.get_workspace_dashboard('a3000000-0000-4000-8000-000000000001')->'summary'->>'active_classes')::integer,
  0, 'empty workspace has no active classes'
);
select extensions.is(
  public.get_workspace_dashboard('a3000000-0000-4000-8000-000000000001')->'summary'->'accuracy',
  'null'::jsonb, 'empty workspace does not claim zero accuracy'
);

insert into public.classes (id, workspace_id, name, join_code, status) values
  ('a4000000-0000-4000-8000-000000000001', 'a3000000-0000-4000-8000-000000000001', 'Class A', 'ABCDE23456', 'active'),
  ('a4000000-0000-4000-8000-000000000002', 'a3000000-0000-4000-8000-000000000001', 'Class B', 'BCDEF23456', 'active'),
  ('a4000000-0000-4000-8000-000000000003', 'a3000000-0000-4000-8000-000000000001', 'Archived class', 'CDEFG23456', 'archived'),
  ('a4000000-0000-4000-8000-000000000004', 'a3000000-0000-4000-8000-000000000002', 'Foreign class', 'DEFGH23456', 'active');
insert into public.class_enrollments (class_id, student_user_id) values
  ('a4000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000002'),
  ('a4000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000003'),
  ('a4000000-0000-4000-8000-000000000002', 'a2000000-0000-4000-8000-000000000002');

insert into public.assignments (id, class_id, title) values
  ('a5000000-0000-4000-8000-000000000001', 'a4000000-0000-4000-8000-000000000001', 'Two-problem set'),
  ('a5000000-0000-4000-8000-000000000002', 'a4000000-0000-4000-8000-000000000002', 'One-problem set'),
  ('a5000000-0000-4000-8000-000000000003', 'a4000000-0000-4000-8000-000000000001', 'Draft set'),
  ('a5000000-0000-4000-8000-000000000004', 'a4000000-0000-4000-8000-000000000003', 'Archived-class set'),
  ('a5000000-0000-4000-8000-000000000005', 'a4000000-0000-4000-8000-000000000004', 'Foreign set');
insert into public.assignment_items (id, assignment_id, position, activity_key, problem_count) values
  ('a6000000-0000-4000-8000-000000000001', 'a5000000-0000-4000-8000-000000000001', 0, 'integration.basic_trig.v1', 2),
  ('a6000000-0000-4000-8000-000000000002', 'a5000000-0000-4000-8000-000000000002', 0, 'integration.u_substitution.v1', 1),
  ('a6000000-0000-4000-8000-000000000003', 'a5000000-0000-4000-8000-000000000003', 0, 'integration.by_parts.v1', 2),
  ('a6000000-0000-4000-8000-000000000004', 'a5000000-0000-4000-8000-000000000004', 0, 'integration.inverse_trig.v1', 1),
  ('a6000000-0000-4000-8000-000000000005', 'a5000000-0000-4000-8000-000000000005', 0, 'integration.partial_fractions.v1', 1);
update public.assignments set status = 'published', published_at = now()
where id in (
  'a5000000-0000-4000-8000-000000000001',
  'a5000000-0000-4000-8000-000000000002',
  'a5000000-0000-4000-8000-000000000004',
  'a5000000-0000-4000-8000-000000000005'
);

insert into public.assignment_problem_results (
  assignment_item_id, student_user_id, problem_ordinal, client_result_id,
  client_timestamp_ms, outcome, attempts, surrenders, time_seconds,
  skill_id, family, variant, technique, source_difficulty, tier
) values
  ('a6000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000002', 1, 'dashboard-a-1', 1790270400001, 'correct', 1, 0, 30, 'basic', 'basic', 'standard', 'basic', 'Beginner', 1),
  ('a6000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000002', 2, 'dashboard-a-2', 1790270400002, 'surrendered', 2, 1, 45, 'basic', 'basic', 'standard', 'basic', 'Beginner', 1),
  ('a6000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000003', 1, 'dashboard-b-1', 1790270400003, 'correct', 3, 0, 60, 'basic', 'basic', 'standard', 'basic', 'Beginner', 1),
  ('a6000000-0000-4000-8000-000000000002', 'a2000000-0000-4000-8000-000000000002', 1, 'dashboard-a-3', 1790270400004, 'correct', 1, 0, 30, 'usub', 'usub', 'standard', 'usub', 'Intermediate', 2);


-- Independent expectations for overlapping enrollments and unequal work totals.
select extensions.is((public.get_workspace_dashboard_v2('a3000000-0000-4000-8000-000000000001')->'summary'->>'students')::integer,2,'unique students deduplicated');
select extensions.is((public.get_workspace_dashboard_v2('a3000000-0000-4000-8000-000000000001')->'summary'->>'enrollments')::integer,3,'three active enrollments across two classes');
select extensions.is((public.get_workspace_dashboard_v2('a3000000-0000-4000-8000-000000000001')->'summary'->>'outstanding_problems')::integer,1,'five required slots minus four terminals');
select extensions.is((public.get_workspace_dashboard_v2('a3000000-0000-4000-8000-000000000001')->'summary'->>'students_completed')::integer,2,'correct and surrendered terminals complete coursework');
select extensions.is(jsonb_array_length(public.get_workspace_dashboard_v2('a3000000-0000-4000-8000-000000000001')->'drafts'),1,'only own active-class drafts');
select extensions.is(jsonb_array_length(public.get_workspace_dashboard_v2('a3000000-0000-4000-8000-000000000001')->'modes'),1,'V1 attempts remain Guided');
select extensions.is((public.get_workspace_dashboard_v2('a3000000-0000-4000-8000-000000000001')->'modes'->0->>'attempts')::integer,7,'sum seven Guided step submissions');
select extensions.is((public.get_workspace_dashboard_v2('a3000000-0000-4000-8000-000000000001','a4000000-0000-4000-8000-000000000001')->'summary'->>'student_assignment_opportunities')::integer,2,'class filter scopes completion denominator');
select extensions.is((public.get_workspace_dashboard_v2('a3000000-0000-4000-8000-000000000001','a4000000-0000-4000-8000-000000000002')->'summary'->>'students')::integer,1,'class filter scopes students');
select extensions.is(jsonb_array_length(public.get_workspace_dashboard_v2('a3000000-0000-4000-8000-000000000001','a4000000-0000-4000-8000-000000000002')->'assignments'),1,'class filter scopes assignments');
select extensions.is(jsonb_array_length(public.get_workspace_dashboard_v2('a3000000-0000-4000-8000-000000000001','a4000000-0000-4000-8000-000000000002')->'filter_classes'),2,'navigation retains complete authorized filter options');
select extensions.is(jsonb_array_length(public.get_class_coursework('a4000000-0000-4000-8000-000000000001')->'students'),2,'roster includes all active enrollees');
select extensions.ok(public.get_class_coursework('a4000000-0000-4000-8000-000000000001')::text !~ 'email|@classroom.test|practice_attempts|scratchwork|answer','new roster exposes no email or private work');
select extensions.is((select sum((x->>'completed')::integer)::integer from jsonb_array_elements(public.get_class_coursework('a4000000-0000-4000-8000-000000000001')->'work') x),3,'student detail exactly three recorded terminals');
select extensions.is((select sum((x->>'surrendered')::integer)::integer from jsonb_array_elements(public.get_class_coursework('a4000000-0000-4000-8000-000000000001')->'work') x),1,'student detail retains surrender');
select extensions.ok(not has_function_privilege('anon','public.get_my_coursework_overview()','execute'),'anonymous coursework RPC denied');
select extensions.ok(not has_function_privilege('anon','public.get_class_coursework(uuid)','execute'),'anon cannot read roster');
select extensions.ok(not has_function_privilege('anon','public.get_workspace_dashboard_v2(uuid,uuid)','execute'),'anon cannot read overview');
select extensions.ok((select proconfig @> array['search_path=""'] from pg_proc where oid='public.get_class_coursework(uuid)'::regprocedure),'fixed definer search path');

-- Mixed-mode denominators and independent attempt units.
update classroom_private.assignment_runtime_revisions set active=true where revision='m1.1';
insert into public.assignments(id,class_id,title) values('a5000000-0000-4000-8000-000000000009','a4000000-0000-4000-8000-000000000002','Free Play');
insert into public.assignment_items(id,assignment_id,position,activity_contract_version,activity_key,practice_mode,problem_count,generation_spec_version,difficulty_profile,variant_policy,generation_revision,required_client_contract)
values('a6000000-0000-4000-8000-000000000009','a5000000-0000-4000-8000-000000000009',0,2,'freeplay.u-sub.v2','freeplay',2,2,'auto','same_for_all','m1.1',2);
update public.assignments set status='published',published_at=now() where id='a5000000-0000-4000-8000-000000000009';
insert into public.assignment_problem_results(assignment_item_id,student_user_id,problem_ordinal,client_result_id,client_timestamp_ms,outcome,attempts,surrenders,time_seconds,skill_id,family,variant,technique,source_difficulty,tier)
values('a6000000-0000-4000-8000-000000000009','a2000000-0000-4000-8000-000000000002',1,'m3-fp',1790270400005,'surrendered',4,1,35,'usub','usub','standard','usub','Intermediate',2);
select extensions.is((select (x->>'attempts')::integer from jsonb_array_elements(public.get_workspace_dashboard_v2('a3000000-0000-4000-8000-000000000001')->'modes') x where x->>'practice_mode'='freeplay'),4,'four whole-answer submissions remain separate');
select extensions.is((select (x->>'attempts')::integer from jsonb_array_elements(public.get_workspace_dashboard_v2('a3000000-0000-4000-8000-000000000001')->'modes') x where x->>'practice_mode'='guided'),7,'Guided step submissions unchanged');
select extensions.is((public.get_workspace_dashboard_v2('a3000000-0000-4000-8000-000000000001')->'summary'->>'outstanding_problems')::integer,2,'seven required slots minus five recorded');
select extensions.is((public.get_workspace_dashboard_v2('a3000000-0000-4000-8000-000000000001')->'summary'->>'completion_rate')::numeric,0.5::numeric,'weighted completion is two of four student assignments');
select extensions.is((public.get_workspace_dashboard_v2('a3000000-0000-4000-8000-000000000001')->'summary'->>'accuracy')::numeric,0.6::numeric,'three correct of five terminal results');
select extensions.is(jsonb_array_length(public.get_class_coursework('a4000000-0000-4000-8000-000000000002')->'work'),2,'one learner times two published assignments');
insert into public.workspace_entitlements(workspace_id,plan,status,source,effective_at,expires_at) values('a3000000-0000-4000-8000-000000000001','pro','active','manual',now()-interval '2 days',now()-interval '1 day');
select extensions.lives_ok($$select public.get_workspace_dashboard_v2('a3000000-0000-4000-8000-000000000001')$$,'expired Pro retains basic dashboard');
select extensions.lives_ok($$select public.get_class_coursework('a4000000-0000-4000-8000-000000000001')$$,'expired Pro retains basic roster');
set local role authenticated;
select set_config('request.jwt.claim.sub','a2000000-0000-4000-8000-000000000002',true);
select extensions.throws_ok($$select public.get_workspace_dashboard_v2('a3000000-0000-4000-8000-000000000001')$$,'42501','not_authorized','student denied overview');
select extensions.is(jsonb_array_length(public.get_my_coursework_overview()->'assignments'),3,'learner overview includes only three own published assignments');
select extensions.is(jsonb_array_length(public.get_my_coursework_overview()->'results'),4,'learner overview returns four own terminal slots only');
select extensions.ok(public.get_my_coursework_overview()::text !~ 'student_user_id|email|practice_attempts|draft','own coursework has no classmates or private records');
select set_config('request.jwt.claim.sub','a2000000-0000-4000-8000-000000000003',true);
select extensions.is(jsonb_array_length(public.get_my_coursework_overview()->'assignments'),1,'other learner sees only own class');
select extensions.is(jsonb_array_length(public.get_my_coursework_overview()->'results'),1,'other learner cannot read first learner results');
select set_config('request.jwt.claim.sub','a2000000-0000-4000-8000-000000000002',true);

select extensions.throws_ok($$select public.get_class_coursework('a4000000-0000-4000-8000-000000000001')$$,'42501','not_authorized','student denied classmates coursework');
select set_config('request.jwt.claim.sub','a2000000-0000-4000-8000-000000000004',true);
select extensions.throws_ok($$select public.get_class_coursework('a4000000-0000-4000-8000-000000000001')$$,'42501','not_authorized','foreign workspace staff denied');
select extensions.throws_ok($$select public.get_workspace_dashboard_v2('a3000000-0000-4000-8000-000000000001')$$,'42501','not_authorized','foreign staff denied workspace');
select set_config('request.jwt.claim.sub','a2000000-0000-4000-8000-000000000001',true);
select extensions.throws_ok($$select public.get_workspace_dashboard_v2('a3000000-0000-4000-8000-000000000001','a4000000-0000-4000-8000-000000000004')$$,'42501','not_authorized','cannot request foreign class filter');
reset role;
delete from public.workspace_members where workspace_id='a3000000-0000-4000-8000-000000000001' and user_id='a2000000-0000-4000-8000-000000000001';
set local role authenticated;
select extensions.is(jsonb_array_length(public.get_my_coursework_overview()->'assignments'),0,'staff cannot read learner private coursework by changing a user argument');
select extensions.throws_ok($$select public.get_class_coursework('a4000000-0000-4000-8000-000000000001')$$,'42501','not_authorized','removed staff denied roster');
select extensions.throws_ok($$select public.get_workspace_dashboard_v2('a3000000-0000-4000-8000-000000000001')$$,'42501','not_authorized','removed staff denied overview');
reset role;
select * from extensions.finish();
rollback;
