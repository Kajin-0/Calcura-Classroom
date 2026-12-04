begin;
create extension if not exists pgtap with schema extensions;
select extensions.no_plan();

select extensions.ok(not has_table_privilege('authenticated','public.assignment_result_diagnostics','select'), 'Even Pro clients require authorized diagnostic RPC; no raw table reads');
select extensions.ok(not has_table_privilege('authenticated','public.assignment_result_diagnostics','insert,update,delete'), 'No direct diagnostic writes');
select extensions.ok(not has_table_privilege('anon','public.assignment_result_diagnostics','select,insert,update,delete'), 'Anonymous diagnostics denied');
select extensions.ok((select relrowsecurity from pg_class where oid='public.assignment_result_diagnostics'::regclass),'Diagnostic RLS enabled');
select extensions.ok((select confdeltype='c' from pg_constraint where conrelid='public.assignment_result_diagnostics'::regclass and contype='f'),'Diagnostics cascade with the educational result');

select extensions.ok(has_function_privilege('authenticated', 'public.get_instructional_analytics(uuid,uuid,uuid,timestamptz,timestamptz)','execute')
 and not has_function_privilege('anon','public.get_instructional_analytics(uuid,uuid,uuid,timestamptz,timestamptz)','execute'),'Advanced RPC is authenticated only');
select extensions.ok(not has_function_privilege('anon','public.export_assignment_gradebook(uuid,uuid[])','execute'),'Anonymous export denied');
select extensions.ok(not has_function_privilege('anon','public.create_remediation_draft(uuid,text,jsonb,timestamptz)','execute'),'Anonymous advanced draft denied');
select extensions.ok(not has_function_privilege('authenticated','classroom_private.valid_assignment_step_evidence(jsonb,integer,integer)','execute'),'No direct diagnostic validator privilege');
select extensions.ok(not has_function_privilege('authenticated','classroom_private.csv_field(text)','execute'),'CSV helper is private');
select extensions.ok((select bool_and(prosecdef and proconfig @> array['search_path=""']) from pg_proc where oid in (
 'public.get_instructional_analytics(uuid,uuid,uuid,timestamptz,timestamptz)'::regprocedure,
 'public.export_assignment_gradebook(uuid,uuid[])'::regprocedure,
 'public.create_remediation_draft(uuid,text,jsonb,timestamptz)'::regprocedure,
 'public.record_assignment_problem_result_v2(uuid,smallint,text,bigint,text,integer,integer,integer,double precision,text,text,text,text,text,smallint,smallint,jsonb)'::regprocedure)), 'All privileged entry points use fixed empty search paths');

select extensions.throws_ok($$select public.get_instructional_analytics(gen_random_uuid())$$,'42501','capability_required','Anonymous advanced call independently refused');
select extensions.throws_ok($$select public.export_assignment_gradebook(gen_random_uuid(),array[gen_random_uuid()])$$,'42501','capability_required','Anonymous export independently refused');
select extensions.throws_ok($$select public.create_remediation_draft(gen_random_uuid(),'Review','[]')$$,'42501','capability_required','Anonymous remediation independently refused');

create temporary table evidence_fixture(e jsonb);
insert into evidence_fixture values ('{"schemaVersion":1,"availability":"complete","problemId":"model-v1:fixture","stepCount":2,"generatorId":null,"variationId":null,"flowRevision":null,"steps":[{"ordinal":1,"submissions":2,"disposition":"correct","role":null,"contract":null},{"ordinal":2,"submissions":3,"disposition":"surrendered","role":null,"contract":null}]}');
select extensions.ok(classroom_private.valid_assignment_step_evidence(e,5,1),'Independent exact aggregate 2+3 submissions and one surrender') from evidence_fixture;
select extensions.ok(not classroom_private.valid_assignment_step_evidence(e,4,1),'Incorrect attempt aggregate refused') from evidence_fixture;
select extensions.ok(not classroom_private.valid_assignment_step_evidence(e,5,0),'Incorrect surrender aggregate refused') from evidence_fixture;
select extensions.ok(not classroom_private.valid_assignment_step_evidence(e||'{"answer":"forbidden"}',5,1),'Raw answer field refused') from evidence_fixture;
select extensions.ok(not classroom_private.valid_assignment_step_evidence(jsonb_set(e,'{steps,0,submissions}','0'),5,1),'Zero submissions refused') from evidence_fixture;
select extensions.ok(not classroom_private.valid_assignment_step_evidence(jsonb_set(e,'{steps,1,disposition}','null'),5,1),'Null disposition refused') from evidence_fixture;
select extensions.ok(not classroom_private.valid_assignment_step_evidence(jsonb_set(e,'{steps,1,ordinal}','1'),5,1),'Duplicate ordinal refused') from evidence_fixture;
select extensions.ok(not classroom_private.valid_assignment_step_evidence(jsonb_set(e,'{stepCount}','65'),5,1),'Oversize step count refused') from evidence_fixture;
select extensions.ok(classroom_private.valid_assignment_step_evidence(e||'{"availability":"legacy_unavailable","steps":[]}',5,1),'Missing legacy dispositions remain explicitly unavailable') from evidence_fixture;

select extensions.is(classroom_private.csv_field('=SUM(1,2)'),E'"''=SUM(1,2)"','Formula injection neutralized before quoting');
select extensions.is(classroom_private.csv_field(E' \t+1'),E'"'' \t+1"','Whitespace formula prefix neutralized');
select extensions.is(classroom_private.csv_field(E'\tname'),E'"''\tname"','Leading tab neutralized');
select extensions.is(classroom_private.csv_field(E'a,"β"\nnext'),E'"a,""β""\nnext"','Quotes, Unicode and embedded newlines preserved');
select extensions.is(classroom_private.csv_field(null),'"NULL"','Null representation explicit');

select extensions.ok((select jsonb_array_length(specification->'roles')=154 and jsonb_array_length(specification->'skills')=251
 and jsonb_array_length(specification->'correspondences')=3 from classroom_private.instructional_catalog),'Calcura-owned bounded metadata installed');
select extensions.ok((select not exists(select 1 from jsonb_array_elements(specification->'correspondences') c where c->>'guidedActivity' in ('guided.power-rule.v2','guided.basic-trig.v2')) from classroom_private.instructional_catalog),'Unsupported mathematical correspondences excluded');

select * from extensions.finish();
rollback;
