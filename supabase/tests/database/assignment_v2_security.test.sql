begin;
create extension if not exists pgtap with schema extensions;
select extensions.no_plan();
insert into auth.users(id,email) values
 ('b1000000-0000-4000-8000-000000000001','m1-free@classroom.test'),
 ('b1000000-0000-4000-8000-000000000002','m1-student@classroom.test'),
 ('b1000000-0000-4000-8000-000000000003','m1-foreign@classroom.test');
insert into public.workspaces(id,workspace_type,name,created_by) values
 ('b2000000-0000-4000-8000-000000000001','organization','M1 workspace','b1000000-0000-4000-8000-000000000001');
insert into public.workspace_members(workspace_id,user_id,role) values
 ('b2000000-0000-4000-8000-000000000001','b1000000-0000-4000-8000-000000000001','owner');
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',true);
insert into public.classes(id,workspace_id,name,join_code) values
 ('b3000000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','M1 class','23456789AE');
insert into public.class_enrollments(class_id,student_user_id) values
 ('b3000000-0000-4000-8000-000000000001','b1000000-0000-4000-8000-000000000002');
insert into public.assignments(id,class_id,title) values
 ('b4000000-0000-4000-8000-000000000001','b3000000-0000-4000-8000-000000000001','Mixed M1');
insert into public.assignment_items(id,assignment_id,position,activity_contract_version,activity_key,problem_count,generation_spec_version,difficulty_profile,variant_policy,practice_mode,generation_revision,required_client_contract) values
 ('b5000000-0000-4000-8000-000000000001','b4000000-0000-4000-8000-000000000001',0,2,'guided.improperEndpoint.v2',2,2,'intermediate','same_for_all','guided','m1.1',2),
 ('b5000000-0000-4000-8000-000000000002','b4000000-0000-4000-8000-000000000001',1,2,'freeplay.by-parts.v2',2,2,'auto','individualized','freeplay','m1.1',2);
set local role authenticated;
select extensions.lives_ok($$insert into public.assignment_items(assignment_id,position,activity_contract_version,activity_key,problem_count,generation_spec_version,difficulty_profile,variant_policy,practice_mode,generation_revision,required_client_contract) values ('b4000000-0000-4000-8000-000000000001',2,2,'guided.power-rule.v2',1,2,'beginner','same_for_all','guided','m1.1',2)$$,'Teacher Free can insert a V2 block through normal column grants');
delete from public.assignment_items where assignment_id='b4000000-0000-4000-8000-000000000001' and position=2;
select extensions.is((select count(*)::integer from public.assignment_items where assignment_id='b4000000-0000-4000-8000-000000000001'),2,'Teacher Free authors Guided and Free Play without a Pro overlay');
select extensions.throws_ok($$select public.publish_assignment('b4000000-0000-4000-8000-000000000001')$$,'P0001','classroom_client_update_required','publication requires verified deployed student compatibility');
select extensions.throws_ok($$update public.assignment_items set practice_mode='freeplay' where id='b5000000-0000-4000-8000-000000000001'$$,'23514',null,'mode cannot contradict the activity');
select extensions.throws_ok($$update public.assignment_items set generation_revision='future' where id='b5000000-0000-4000-8000-000000000001'$$,'23514',null,'unsupported resolver revisions fail');
select extensions.throws_ok($$update public.assignment_items set required_client_contract=null where id='b5000000-0000-4000-8000-000000000001'$$,'23514',null,'NULL cannot bypass compatibility requirements');
select extensions.throws_ok($$update public.assignment_items set difficulty_profile='beginner' where id='b5000000-0000-4000-8000-000000000001'$$,'23514',null,'difficulty-exclusive mathematics remains exclusive');
select extensions.throws_ok($$select * from public.prepare_assignment_problem_slots('b4000000-0000-4000-8000-000000000001')$$,'42501','capability_required','Teacher Free still cannot customize Pro slots');
select extensions.throws_ok($$update classroom_private.assignment_runtime_revisions set active=true$$,'42501',null,'browser clients cannot enable an unverified resolver revision');
reset role;
insert into public.workspace_entitlements(workspace_id,plan,status,source,effective_at) values
 ('b2000000-0000-4000-8000-000000000001','pro','active','manual',now()-interval '1 day');
set local role authenticated;
select extensions.is((select count(*)::integer from public.prepare_assignment_problem_slots('b4000000-0000-4000-8000-000000000001')),4,'Pro prepares both mode overlays');
select set_config('test.m1slot',(select id::text from public.assignment_problem_slots where assignment_item_id='b5000000-0000-4000-8000-000000000002' and position=0),true);
select public.set_assignment_problem_slot_locked(current_setting('test.m1slot')::uuid,true);
select public.regenerate_unlocked_assignment_problem_slots('b5000000-0000-4000-8000-000000000002');
select extensions.ok((select locked and regeneration_seed is null from public.assignment_problem_slots where id=current_setting('test.m1slot')::uuid),'locked Free Play identity survives bulk regeneration');
select extensions.ok((select regeneration_seed is not null from public.assignment_problem_slots where assignment_item_id='b5000000-0000-4000-8000-000000000002' and position=1),'unlocked Free Play slot receives a fresh seed');
select set_config('test.m1copy',public.duplicate_assignment('b4000000-0000-4000-8000-000000000001')::text,true);
select extensions.is((select count(*)::integer from public.assignment_items where assignment_id=current_setting('test.m1copy')::uuid and generation_revision='m1.1' and required_client_contract=2),2,'duplication preserves both versioned mode specifications');
select extensions.ok(not exists(select 1 from public.assignment_problem_slots s join public.assignment_items i on i.id=s.assignment_item_id where i.assignment_id=current_setting('test.m1copy')::uuid and s.regeneration_seed is not null),'duplicate resets regeneration identities');
reset role;
update public.workspace_entitlements set status='canceled' where workspace_id='b2000000-0000-4000-8000-000000000001';
update classroom_private.assignment_runtime_revisions set active=true where revision='m1.1';
set local role authenticated;
update public.assignment_items set problem_count=3 where id='b5000000-0000-4000-8000-000000000001';
select extensions.is((select count(*)::integer from public.assignment_problem_slots where assignment_item_id='b5000000-0000-4000-8000-000000000001'),0,'Teacher Free edit clears only the edited item overlay');
select extensions.is((select count(*)::integer from public.assignment_problem_slots where assignment_item_id='b5000000-0000-4000-8000-000000000002'),2,'other locked and regenerated Free Play identities survive a downgraded block edit');
select extensions.lives_ok($$select public.publish_assignment('b4000000-0000-4000-8000-000000000001')$$,'Teacher Free publishes supported mixed content after readiness verification');
with denied as (update public.assignment_items set practice_mode='guided' where id='b5000000-0000-4000-8000-000000000002' returning id) select extensions.is(count(*)::integer,0,'RLS permits no published mode mutation') from denied;
select extensions.is((select practice_mode from public.assignment_items where id='b5000000-0000-4000-8000-000000000002'),'freeplay','published mode remains immutable');
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000003',true);
select extensions.is((select count(*)::integer from public.assignment_items where assignment_id='b4000000-0000-4000-8000-000000000001'),0,'foreign user cannot read either mode');
select extensions.throws_ok($$select * from public.prepare_assignment_problem_slots('b4000000-0000-4000-8000-000000000001')$$,'42501','not_authorized','foreign direct RPC cannot mutate mixed content');
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000002',true);
select extensions.is((select count(*)::integer from public.assignment_items where assignment_id='b4000000-0000-4000-8000-000000000001'),2,'enrolled student reads the two published mode specifications after downgrade');
select extensions.is(public.record_assignment_problem_result('b5000000-0000-4000-8000-000000000002',1::smallint,'m1-result-1',1700000000000,'correct',1,0,10,null,'byParts.test','byParts','test','by-parts','Advanced',3::smallint),'recorded','Free Play terminal result uses the existing authorized result RPC');
select extensions.is(public.record_assignment_problem_result('b5000000-0000-4000-8000-000000000002',1::smallint,'m1-result-retry',1700000000000,'surrendered',3,1,20,null,'byParts.test','byParts','test','by-parts','Advanced',3::smallint),'duplicate','duplicate delivery never overwrites a terminal Free Play result');
reset role;
update public.class_enrollments set status='removed' where student_user_id='b1000000-0000-4000-8000-000000000002';
set local role authenticated;
select extensions.is((select count(*)::integer from public.assignment_items where assignment_id='b4000000-0000-4000-8000-000000000001'),0,'removed enrollment loses assignment reads');
select extensions.throws_ok($$select public.record_assignment_problem_result('b5000000-0000-4000-8000-000000000002',2::smallint,'m1-removed',1700000000000,'correct',1,0,10,null,'byParts.test','byParts','test','by-parts','Advanced',3::smallint)$$,'42501','not_authorized','removed student cannot submit a new Free Play result');
select * from extensions.finish();
rollback;
