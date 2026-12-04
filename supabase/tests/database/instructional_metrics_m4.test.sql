-- Independently calculated filter/denominator fixtures, not UI gameplay evidence.
begin;
select extensions.no_plan();
insert into auth.users(id,email,raw_user_meta_data) values
 ('c4200000-0000-4000-8000-000000000001','m4-filter-owner@example.test','{}'),
 ('c4200000-0000-4000-8000-000000000002','m4-filter-a@example.test','{"display_name":"Sam"}'),
 ('c4200000-0000-4000-8000-000000000003','m4-filter-b@example.test','{"display_name":"Sam"}');
select set_config('request.jwt.claim.sub','c4200000-0000-4000-8000-000000000001',true);
insert into public.workspaces(id,workspace_type,name,created_by) values
 ('c4300000-0000-4000-8000-000000000001','organization','M4 filter fixture','c4200000-0000-4000-8000-000000000001');
insert into public.workspace_members(workspace_id,user_id,role) values
 ('c4300000-0000-4000-8000-000000000001','c4200000-0000-4000-8000-000000000001','owner');
insert into public.workspace_entitlements(workspace_id,plan,status,source,effective_at) values
 ('c4300000-0000-4000-8000-000000000001','pro','active','manual',now()-interval '1 day');
insert into public.classes(id,workspace_id,name) select ('c4400000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,
 'c4300000-0000-4000-8000-000000000001','Class '||i from generate_series(1,3)i;
insert into public.class_enrollments(class_id,student_user_id) select id,'c4200000-0000-4000-8000-000000000002'::uuid from public.classes where workspace_id='c4300000-0000-4000-8000-000000000001';
insert into public.class_enrollments(class_id,student_user_id) values('c4400000-0000-4000-8000-000000000001','c4200000-0000-4000-8000-000000000003');
insert into public.assignments(id,class_id,title) values
 ('c4500000-0000-4000-8000-000000000001','c4400000-0000-4000-8000-000000000001','Published P'),
 ('c4500000-0000-4000-8000-000000000002','c4400000-0000-4000-8000-000000000001','Archived Q'),
 ('c4500000-0000-4000-8000-000000000003','c4400000-0000-4000-8000-000000000002','Published R'),
 ('c4500000-0000-4000-8000-000000000004','c4400000-0000-4000-8000-000000000003','Archived class S'),
 ('c4500000-0000-4000-8000-000000000005','c4400000-0000-4000-8000-000000000001','Draft D');
insert into public.assignment_items(id,assignment_id,position,activity_key,problem_count)
 select ('c4600000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,('c4500000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,0,'integration.basic_trig.v1',2 from generate_series(1,5)i;
update public.assignments set status='published',published_at=now() where id::text like 'c4500000-%' and title<>'Draft D';
update public.assignments set status='archived' where id='c4500000-0000-4000-8000-000000000002';
insert into public.assignment_problem_results(assignment_item_id,student_user_id,problem_ordinal,client_result_id,client_timestamp_ms,outcome,attempts,surrenders,time_seconds,skill_id,family,variant,technique,source_difficulty,tier,created_at) values
 ('c4600000-0000-4000-8000-000000000001','c4200000-0000-4000-8000-000000000002',1,'m4-filter-1',1,'correct',1,0,10,'basicTrig.standard','basicTrig','standard','fundamentals','Beginner',1,'2026-12-01T00:00Z'),
 ('c4600000-0000-4000-8000-000000000001','c4200000-0000-4000-8000-000000000002',2,'m4-filter-2',1,'surrendered',3,1,10,'basicTrig.standard','basicTrig','standard','fundamentals','Beginner',1,'2026-12-02T00:00Z'),
 ('c4600000-0000-4000-8000-000000000001','c4200000-0000-4000-8000-000000000003',1,'m4-filter-3',1,'correct',1,0,10,'basicTrig.standard','basicTrig','standard','fundamentals','Beginner',1,'2026-12-01T12:00Z'),
 ('c4600000-0000-4000-8000-000000000002','c4200000-0000-4000-8000-000000000002',1,'m4-filter-4',1,'surrendered',3,1,10,'basicTrig.standard','basicTrig','standard','fundamentals','Beginner',1,'2026-12-01T12:00Z'),
 ('c4600000-0000-4000-8000-000000000003','c4200000-0000-4000-8000-000000000002',1,'m4-filter-5',1,'correct',1,0,10,'unknown.unproven','unknown','unproven','other','Beginner',1,'2026-12-01T12:00Z'),
 ('c4600000-0000-4000-8000-000000000004','c4200000-0000-4000-8000-000000000002',1,'m4-filter-6',1,'correct',1,0,10,'basicTrig.standard','basicTrig','standard','fundamentals','Beginner',1,'2026-12-01T12:00Z');
update public.classes set status='archived' where id='c4400000-0000-4000-8000-000000000003';
create temporary table metric_fixture as select public.get_instructional_analytics('c4300000-0000-4000-8000-000000000001',null,null,'2026-12-01','2026-12-02') v;
select extensions.is(jsonb_array_length(v->'students'),2,'Overlapping enrollment gives two unique learners') from metric_fixture;
select extensions.is(jsonb_array_length(v->'results'),4,'Inclusive start and exclusive end: four eligible results') from metric_fixture;
select extensions.is(jsonb_array_length(v->'classes'),2,'Archived classes excluded') from metric_fixture;
select extensions.is(jsonb_array_length(v->'assignments'),3,'Published plus archived assignments; drafts excluded') from metric_fixture;
select extensions.is((select count(*)::int from jsonb_array_elements(v->'results') r where r->>'outcome'='correct'),3,'Independent correctness numerator 3 / 4') from metric_fixture;
select extensions.is((select count(*)::int from jsonb_array_elements(v->'results') r where r->>'known_skill'='false'),1,'Unsupported taxonomy remains observed but not trusted as skill evidence') from metric_fixture;
select extensions.is((select count(*)::int from jsonb_array_elements(v->'results') r where r->>'evidence_availability'='legacy_unavailable'),4,'No historical step dispositions are fabricated') from metric_fixture;
select extensions.is(jsonb_array_length(public.get_instructional_analytics('c4300000-0000-4000-8000-000000000001','c4400000-0000-4000-8000-000000000001',null,'2026-12-01','2026-12-02')->'results'),3,'Class filter consistently restricts observed results');
select extensions.is(jsonb_array_length(public.get_instructional_analytics('c4300000-0000-4000-8000-000000000001',null,'c4500000-0000-4000-8000-000000000001','2026-12-01','2026-12-02')->'results'),2,'Assignment filter keeps only its date-window results');
select extensions.is(jsonb_array_length(public.get_instructional_analytics('c4300000-0000-4000-8000-000000000001',null,null,'2026-11-01','2026-11-02')->'results'),0,'Empty observation range is empty, not incorrect performance');
select extensions.ok(position('"2","2","1","1","100.00","50.00"' in public.export_assignment_gradebook('c4400000-0000-4000-8000-000000000001',array['c4500000-0000-4000-8000-000000000001'::uuid]))>0,'All-time export: two completed of two, one correct and one surrender');
select extensions.ok(position('"2","1","1","0","50.00","100.00"' in public.export_assignment_gradebook('c4400000-0000-4000-8000-000000000001',array['c4500000-0000-4000-8000-000000000001'::uuid]))>0,'Partial completion and terminal correctness use separate denominators');
select extensions.ok(position('c4200000-0000-4000-8000-000000000002' in public.export_assignment_gradebook('c4400000-0000-4000-8000-000000000001',array['c4500000-0000-4000-8000-000000000001'::uuid]))>0
 and position('c4200000-0000-4000-8000-000000000003' in public.export_assignment_gradebook('c4400000-0000-4000-8000-000000000001',array['c4500000-0000-4000-8000-000000000001'::uuid]))>0,'Duplicate display names retain distinct stable matching references');
update public.class_enrollments set status='removed' where student_user_id='c4200000-0000-4000-8000-000000000003';
select extensions.is(jsonb_array_length(public.get_instructional_analytics('c4300000-0000-4000-8000-000000000001',null,null,'2026-12-01','2026-12-02')->'students'),1,'Removed learner excluded from active population');
select extensions.is(jsonb_array_length(public.get_instructional_analytics('c4300000-0000-4000-8000-000000000001',null,null,'2026-12-01','2026-12-02')->'results'),3,'Removed enrollment results excluded without deleting history');
select extensions.is((select count(*)::int from public.assignment_problem_results where client_result_id like 'm4-filter-%'),6,'All six historical fixture results preserved');
select * from extensions.finish();
rollback;
