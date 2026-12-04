-- Isolated, rollback-only representative workspace. No permanent metrics table.
begin;
set local statement_timeout = '60s';
insert into auth.users(id,email) values('bb200000-0000-4000-8000-000000000001','m3-scale-owner@example.test');
insert into auth.users(id,email)
select ('bb200000-0000-4000-8000-'||lpad((i+10)::text,12,'0'))::uuid,'m3-scale-'||i||'@example.test' from generate_series(1,200)i;
insert into public.workspaces(id,workspace_type,name,created_by) values('bb300000-0000-4000-8000-000000000001','organization','M3 rollback scale fixture','bb200000-0000-4000-8000-000000000001');
insert into public.workspace_members(workspace_id,user_id,role) values('bb300000-0000-4000-8000-000000000001','bb200000-0000-4000-8000-000000000001','owner');
select set_config('request.jwt.claim.sub','bb200000-0000-4000-8000-000000000001',true);
insert into public.classes(id,workspace_id,name)
select ('bb400000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'bb300000-0000-4000-8000-000000000001','Scale class '||i from generate_series(1,8)i;
insert into public.class_enrollments(class_id,student_user_id)
select ('bb400000-0000-4000-8000-'||lpad(c::text,12,'0'))::uuid,('bb200000-0000-4000-8000-'||lpad((s+10)::text,12,'0'))::uuid from generate_series(1,8)c cross join generate_series(1,200)s;
insert into public.assignments(id,class_id,title,due_at)
select ('bb500000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,('bb400000-0000-4000-8000-'||lpad((((i-1)/10)+1)::text,12,'0'))::uuid,'Practice '||i,case when i%5=0 then null else now()+(i%5-2)*interval '1 day' end from generate_series(1,80)i;
insert into public.assignment_items(assignment_id,position,activity_key,problem_count)
select id,0,'integration.basic_trig.v1',2 from public.assignments where id::text like 'bb500000-%';
update public.assignments set status='published',published_at=now() where id::text like 'bb500000-%';
-- Fresh rollback-only fixtures are invisible to auto-analyze. Refresh planner
-- statistics inside this transaction before comparing both read implementations.
analyze public.classes;
analyze public.class_enrollments;
analyze public.assignments;
analyze public.assignment_items;
analyze public.assignment_problem_results;
analyze auth.users;
create temporary table m3_timings(name text,ms numeric,bytes integer) on commit drop;
do $$ declare i integer;t timestamptz;v jsonb;begin
 for i in 1..3 loop
 t:=clock_timestamp();v:=public.get_workspace_dashboard('bb300000-0000-4000-8000-000000000001');
 insert into m3_timings values('baseline-dashboard',extract(epoch from clock_timestamp()-t)*1000,octet_length(v::text)); raise notice 'baseline sample % done', i;
 t:=clock_timestamp();v:=public.get_workspace_dashboard_v2('bb300000-0000-4000-8000-000000000001');
 if (v->'summary'->>'students')::integer<>200 or (v->'summary'->>'enrollments')::integer<>1600 or (v->'summary'->>'student_assignment_opportunities')::integer<>16000 or (v->'summary'->>'outstanding_problems')::integer<>32000 then raise exception 'independent metric discrepancy';end if;
 insert into m3_timings values('m3-dashboard',extract(epoch from clock_timestamp()-t)*1000,octet_length(v::text)); raise notice 'candidate sample % done', i;
 t:=clock_timestamp();v:=public.get_class_coursework('bb400000-0000-4000-8000-000000000001');
 if jsonb_array_length(v->'work')<>2000 then raise exception 'roster truncation';end if;
 insert into m3_timings values('class-coursework',extract(epoch from clock_timestamp()-t)*1000,octet_length(v::text));
 end loop;
end $$;
select jsonb_build_object('population',jsonb_build_object('classes',8,'uniqueStudents',200,'enrollments',1600,'assignments',80,'opportunities',16000,'requiredProblems',32000),'timings',(select jsonb_agg(row_to_json(t)) from m3_timings t));
rollback;
