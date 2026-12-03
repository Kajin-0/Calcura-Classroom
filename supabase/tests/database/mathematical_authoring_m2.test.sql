begin;
create extension if not exists pgtap with schema extensions;
select extensions.no_plan();
insert into auth.users(id,email) values
 ('c1000000-0000-4000-8000-000000000001','m2-teacher@classroom.test'),
 ('c1000000-0000-4000-8000-000000000002','m2-student@classroom.test'),
 ('c1000000-0000-4000-8000-000000000003','m2-foreign@classroom.test');
insert into public.workspaces(id,workspace_type,name,created_by) values
 ('c2000000-0000-4000-8000-000000000001','organization','M2 workspace','c1000000-0000-4000-8000-000000000001'),
 ('c2000000-0000-4000-8000-000000000002','organization','Foreign workspace','c1000000-0000-4000-8000-000000000003');
insert into public.workspace_members(workspace_id,user_id,role) values
 ('c2000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000001','owner'),
 ('c2000000-0000-4000-8000-000000000002','c1000000-0000-4000-8000-000000000003','owner');
select set_config('request.jwt.claim.sub','c1000000-0000-4000-8000-000000000001',true);
insert into public.classes(id,workspace_id,name,join_code) values
 ('c3000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001','M2 class','23456789AF');
insert into public.class_enrollments(class_id,student_user_id) values
 ('c3000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000002');
insert into public.assignments(id,class_id,title,due_at) values
 ('c4000000-0000-4000-8000-000000000001','c3000000-0000-4000-8000-000000000001','Configured M2',now()+interval '1 day');
insert into public.assignment_items(id,assignment_id,position,activity_contract_version,activity_key,problem_count,generation_spec_version,difficulty_profile,variant_policy,practice_mode,generation_revision,required_client_contract) values
 ('c5000000-0000-4000-8000-000000000001','c4000000-0000-4000-8000-000000000001',0,2,'guided.u-substitution.v2',2,2,'intermediate','individualized','guided','m1.1',2);
select extensions.is((select active from classroom_private.assignment_runtime_revisions where revision='m2.2'),false,'M2 starts disabled');
select extensions.ok(not has_table_privilege('authenticated','public.assignment_problem_slots','UPDATE'),'configuration has no ordinary direct writes');
select extensions.ok(not has_table_privilege('authenticated','public.assignment_templates','UPDATE') and not has_table_privilege('authenticated','public.assignment_templates','INSERT') and not has_table_privilege('authenticated','public.assignment_templates','DELETE'),'templates mutate only through authorized RPCs');
select extensions.ok((select relrowsecurity from pg_class where oid='public.assignment_templates'::regclass),'template RLS enabled');
-- Exhaust the finite authoring catalog at the authoritative validation boundary.
select extensions.is((
 select count(*)::integer from classroom_private.assignment_parameter_catalog c,
 jsonb_array_elements(c.specification->'variants') v,
 jsonb_array_elements(v->'bindings') b,
 jsonb_array_elements(v->'tuples') t
 where c.revision='m2.2' and classroom_private.valid_assignment_configuration(b->>'activityKey',b->>'profile',
 jsonb_build_object('schemaVersion',1,'constructorRevision','m2.2','variant',v->>'id','parameters',
 (select jsonb_object_agg(f.value->>'key',t->(f.ordinality::integer-1)) from jsonb_array_elements(v->'fields') with ordinality f)))
),12763,'every declared parameter tuple is accepted for every exposed activity/profile binding');
select set_config('test.m2config','{"schemaVersion":1,"constructorRevision":"m2.2","variant":"polynomial-u-sub.standard","parameters":{"k":2,"c":1,"n":3}}',true);
select extensions.ok(classroom_private.valid_assignment_configuration('guided.u-substitution.v2','intermediate',current_setting('test.m2config')::jsonb),'canonical parameter tuple is independently bound to activity/profile');
select extensions.ok(not classroom_private.valid_assignment_configuration('guided.u-substitution.v2','beginner',current_setting('test.m2config')::jsonb),'wrong difficulty refused');
select extensions.ok(not classroom_private.valid_assignment_configuration('guided.by-parts.v2','advanced',current_setting('test.m2config')::jsonb),'wrong activity refused');
select extensions.ok(not classroom_private.valid_assignment_configuration('guided.u-substitution.v2','intermediate',current_setting('test.m2config')::jsonb||'{"answer":"0"}'),'unknown payload key refused');
select extensions.ok(not classroom_private.valid_assignment_configuration('guided.u-substitution.v2','intermediate',jsonb_set(current_setting('test.m2config')::jsonb,'{parameters,k}','"2"')),'malformed number type refused');
select extensions.ok(not classroom_private.valid_assignment_configuration('guided.u-substitution.v2','intermediate',jsonb_set(current_setting('test.m2config')::jsonb,'{parameters,n}','100')),'out-of-range power refused');
select extensions.ok(not classroom_private.valid_assignment_configuration('guided.u-substitution.v2','intermediate',jsonb_set(current_setting('test.m2config')::jsonb,'{parameters,answer}','0')),'unknown mathematical key refused');
select extensions.ok(not classroom_private.valid_assignment_configuration('guided.u-substitution.v2','intermediate',jsonb_set(current_setting('test.m2config')::jsonb,'{constructorRevision}','null')),'null revision is refused by the authoritative validator');
select extensions.ok(not classroom_private.valid_assignment_configuration('guided.u-substitution.v2','intermediate',jsonb_set(current_setting('test.m2config')::jsonb,'{constructorRevision}','"future"')),'unknown revision is refused');
select extensions.ok(not classroom_private.valid_assignment_configuration('guided.u-substitution.v2','intermediate',jsonb_set(current_setting('test.m2config')::jsonb,'{schemaVersion}','null')),'null schema version is refused');
set local role authenticated;
select extensions.throws_ok($$select public.authorize_assignment_answer_key('c5000000-0000-4000-8000-000000000001')$$,'42501','capability_required','Free cannot directly request answer key');
select extensions.throws_ok($$select public.save_assignment_template('c4000000-0000-4000-8000-000000000001','Test')$$,'42501','capability_required','Free cannot save templates');
reset role;
insert into public.workspace_entitlements(workspace_id,plan,status,source,effective_at) values
 ('c2000000-0000-4000-8000-000000000001','pro','active','manual',now()-interval '1 day');
set local role authenticated;
select extensions.is((select count(*)::integer from public.prepare_assignment_problem_slots('c4000000-0000-4000-8000-000000000001')),2,'Pro materializes existing slots');
select set_config('test.m2slot',(select id::text from public.assignment_problem_slots where assignment_item_id='c5000000-0000-4000-8000-000000000001' and position=0),true);
select extensions.throws_ok($$select public.configure_assignment_question(current_setting('test.m2slot')::uuid,'2000-01-01',current_setting('test.m2config')::jsonb)$$,'P0001','stale_question_configuration','stale concurrent save is refused');
select extensions.is((select count(*)::integer from public.configure_assignment_question(current_setting('test.m2slot')::uuid,(select updated_at from public.assignment_problem_slots where id=current_setting('test.m2slot')::uuid),current_setting('test.m2config')::jsonb)),1,'Pro saves complete exact intent');
select extensions.is((select configuration from public.prepare_assignment_authoring_slots('c4000000-0000-4000-8000-000000000001') where id=current_setting('test.m2slot')::uuid),current_setting('test.m2config')::jsonb,'reopening Pro editor retains saved configuration in its response');
select extensions.is((select variant_policy from public.assignment_items where id='c5000000-0000-4000-8000-000000000001'),'individualized','neighbor variant policy is unchanged');
select extensions.is((select required_client_contract::integer from public.assignment_items where id='c5000000-0000-4000-8000-000000000001'),3,'configured block requires compatible client');
select extensions.is((select configuration from public.assignment_problem_slots where id=current_setting('test.m2slot')::uuid),current_setting('test.m2config')::jsonb,'exact parameters persist');
select extensions.is(public.authorize_assignment_answer_key('c5000000-0000-4000-8000-000000000001'),true,'Pro gets read-only answer-key authorization');
select extensions.throws_ok($$select public.regenerate_assignment_problem_slot(current_setting('test.m2slot')::uuid)$$,'P0001','configured_question_requires_explicit_replacement','regeneration cannot discard exact parameters');
select extensions.is((select count(*)::integer from public.regenerate_unlocked_assignment_problem_slots('c5000000-0000-4000-8000-000000000001')),1,'bulk regeneration skips configured questions');
select extensions.throws_ok($$update public.assignment_items set problem_count=3 where id='c5000000-0000-4000-8000-000000000001'$$,'P0001','replace_configured_questions_before_editing_block','block edits do not silently discard configurations');
select public.set_assignment_problem_slot_locked(current_setting('test.m2slot')::uuid,true);
select extensions.throws_ok($$select public.configure_assignment_question(current_setting('test.m2slot')::uuid,(select updated_at from public.assignment_problem_slots where id=current_setting('test.m2slot')::uuid),current_setting('test.m2config')::jsonb)$$,'P0001','assignment_problem_slot_locked','lock protects exact configuration');
select public.set_assignment_problem_slot_locked(current_setting('test.m2slot')::uuid,false);
select set_config('test.m2template',public.save_assignment_template('c4000000-0000-4000-8000-000000000001','Reusable exact question')::text,true);
select extensions.is((select blocks->0->'slots'->0->'configuration' from public.assignment_templates where id=current_setting('test.m2template')::uuid),current_setting('test.m2config')::jsonb,'template retains exact parameters');
select extensions.ok((select not (blocks->0 ?| array['generation_seed','id','due_at','results','students']) from public.assignment_templates where id=current_setting('test.m2template')::uuid),'template excludes identity, due date and results');
select extensions.throws_ok($$select public.rename_assignment_template(current_setting('test.m2template')::uuid,'2000-01-01','Stale rename')$$,'P0001','stale_template','stale template mutation refused');
select extensions.lives_ok($$select public.rename_assignment_template(current_setting('test.m2template')::uuid,(select updated_at from public.assignment_templates where id=current_setting('test.m2template')::uuid),'Renamed')$$,'template rename authorized');
select set_config('test.m2copy',public.instantiate_assignment_template(current_setting('test.m2template')::uuid,'c3000000-0000-4000-8000-000000000001',(select updated_at from public.assignment_templates where id=current_setting('test.m2template')::uuid))::text,true);
select extensions.ok((select status='draft' and due_at is null and published_at is null from public.assignments where id=current_setting('test.m2copy')::uuid),'template instantiation creates fresh draft without historical due date');
select extensions.is((select s.configuration from public.assignment_problem_slots s join public.assignment_items i on i.id=s.assignment_item_id where i.assignment_id=current_setting('test.m2copy')::uuid and s.position=0),current_setting('test.m2config')::jsonb,'instantiated exact question retains parameters');
select extensions.ok((select generation_seed<>(select generation_seed from public.assignment_items where id='c5000000-0000-4000-8000-000000000001') from public.assignment_items where assignment_id=current_setting('test.m2copy')::uuid),'generated questions get fresh seeds');
select extensions.ok(not exists(select 1 from public.assignment_problem_results r join public.assignment_items i on i.id=r.assignment_item_id where i.assignment_id=current_setting('test.m2copy')::uuid),'no results copied');
select set_config('test.m2duplicate',public.duplicate_assignment('c4000000-0000-4000-8000-000000000001')::text,true);
select extensions.is((select s.configuration from public.assignment_problem_slots s join public.assignment_items i on i.id=s.assignment_item_id where i.assignment_id=current_setting('test.m2duplicate')::uuid and s.position=0),current_setting('test.m2config')::jsonb,'existing duplicate-and-edit workflow retains exact parameters');
select extensions.throws_ok($$select public.publish_assignment('c4000000-0000-4000-8000-000000000001')$$,'P0001','classroom_client_update_required','publication disabled until compatible deployment');
select set_config('request.jwt.claim.sub','c1000000-0000-4000-8000-000000000003',true);
select extensions.is((select count(*)::integer from public.assignment_templates),0,'foreign workspace cannot read templates');
select extensions.throws_ok($$select public.save_assignment_template('c4000000-0000-4000-8000-000000000001','Foreign')$$,'42501','capability_required','foreign save RPC refused');
select extensions.throws_ok($$select public.instantiate_assignment_template(current_setting('test.m2template')::uuid,'c3000000-0000-4000-8000-000000000001',now())$$,'42501','not_authorized','foreign template instantiation RPC refused');
select extensions.throws_ok($$select public.rename_assignment_template(current_setting('test.m2template')::uuid,now(),'Foreign')$$,'42501','not_authorized','foreign template rename RPC refused');
select extensions.throws_ok($$select public.delete_assignment_template(current_setting('test.m2template')::uuid,now())$$,'42501','not_authorized','foreign delete RPC refused');
select extensions.throws_ok($$select public.authorize_assignment_answer_key('c5000000-0000-4000-8000-000000000001')$$,'42501','capability_required','foreign answer key RPC refused');
select extensions.throws_ok($$select public.configure_assignment_question(current_setting('test.m2slot')::uuid,now(),current_setting('test.m2config')::jsonb)$$,'42501','not_authorized','foreign configuration RPC refused');
reset role;
update classroom_private.assignment_runtime_revisions set active=true where revision='m2.2';
select set_config('request.jwt.claim.sub','c1000000-0000-4000-8000-000000000001',true);
set local role authenticated;
select extensions.lives_ok($$select public.publish_assignment('c4000000-0000-4000-8000-000000000001')$$,'verified local runtime publishes exact content atomically');
select extensions.throws_ok($$select public.configure_assignment_question(current_setting('test.m2slot')::uuid,(select updated_at from public.assignment_problem_slots where id=current_setting('test.m2slot')::uuid),current_setting('test.m2config')::jsonb)$$,'42501','published_content_immutable','published parameters immutable');
select extensions.lives_ok($$select public.delete_assignment_template(current_setting('test.m2template')::uuid,(select updated_at from public.assignment_templates where id=current_setting('test.m2template')::uuid))$$,'unused template deleted without affecting independent drafts');
select extensions.is((select count(*)::integer from public.assignments where id=current_setting('test.m2copy')::uuid),1,'template deletion preserves instantiated assignment');
reset role;
update public.workspace_entitlements set expires_at=now()-interval '1 hour' where workspace_id='c2000000-0000-4000-8000-000000000001';
set local role authenticated;
select extensions.throws_ok($$select public.authorize_assignment_answer_key('c5000000-0000-4000-8000-000000000001')$$,'42501','capability_required','expired Pro loses answer-key convenience');
select extensions.throws_ok($$select public.save_assignment_template('c4000000-0000-4000-8000-000000000001','Expired')$$,'42501','capability_required','expired Pro cannot create template');
select set_config('request.jwt.claim.sub','c1000000-0000-4000-8000-000000000002',true);
select extensions.is((select count(*)::integer from public.assignment_problem_slots where assignment_item_id='c5000000-0000-4000-8000-000000000001'),2,'students retain configured coursework after downgrade');
select extensions.is((select count(*)::integer from public.assignment_templates),0,'students cannot read instructor templates');
select extensions.throws_ok($$select public.authorize_assignment_answer_key('c5000000-0000-4000-8000-000000000001')$$,'42501','capability_required','students cannot invoke instructor answer-key operation');
select extensions.throws_ok($$select public.configure_assignment_question(current_setting('test.m2slot')::uuid,now(),current_setting('test.m2config')::jsonb)$$,'42501','not_authorized','student mutation RPC refused');
select extensions.is(public.record_assignment_problem_result('c5000000-0000-4000-8000-000000000001',1::smallint,'m2-configured',1700000000000,'correct',1,0,10,null,'substitution','uSub','standard','u-substitution','Intermediate',2::smallint),'recorded','enrolled student completes configured question after downgrade');
reset role;
delete from public.workspace_members where workspace_id='c2000000-0000-4000-8000-000000000001';
select set_config('request.jwt.claim.sub','c1000000-0000-4000-8000-000000000001',true);
set local role authenticated;
select extensions.throws_ok($$select public.save_assignment_template('c4000000-0000-4000-8000-000000000001','Removed')$$,'42501','capability_required','removed member cannot copy assigned content');
select * from extensions.finish();
rollback;
