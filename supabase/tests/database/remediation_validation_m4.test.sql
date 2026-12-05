begin;
create extension if not exists pgtap with schema extensions;
select extensions.no_plan();
insert into auth.users(id,email) values ('c5200000-0000-4000-8000-000000000001','m4-remediation-owner@example.test');
select set_config('request.jwt.claim.sub','c5200000-0000-4000-8000-000000000001',true);
insert into public.workspaces(id,workspace_type,name,created_by) values
 ('c5300000-0000-4000-8000-000000000001','organization','M4 remediation validation','c5200000-0000-4000-8000-000000000001');
insert into public.workspace_members(workspace_id,user_id,role) values
 ('c5300000-0000-4000-8000-000000000001','c5200000-0000-4000-8000-000000000001','owner');
insert into public.workspace_entitlements(workspace_id,plan,status,source,effective_at) values
 ('c5300000-0000-4000-8000-000000000001','pro','active','manual',now()-interval '1 day');
insert into public.classes(id,workspace_id,name) values
 ('c5400000-0000-4000-8000-000000000001','c5300000-0000-4000-8000-000000000001','Validation class');
create temporary table invalid_remediation(label text,blocks jsonb);
insert into invalid_remediation values
 ('SQL NULL',null),('JSON null','null'),('empty array','[]'),('object','{}'),('scalar','"blocks"'),('number','1'),('null block','[null]'),('empty block','[{}]'),
 ('unsupported activity','[{"activity":"unsupported","mode":"guided","profile":"beginner","count":1}]'),
 ('mode mismatch','[{"activity":"guided.u-substitution.v2","mode":"freeplay","profile":"intermediate","count":1}]'),
 ('profile mismatch','[{"activity":"guided.improperInfinitePower.v2","mode":"guided","profile":"beginner","count":1}]'),
 ('unknown field','[{"activity":"guided.u-substitution.v2","mode":"guided","profile":"intermediate","count":1,"answer":"forbidden"}]'),
 ('invalid second block','[{"activity":"guided.u-substitution.v2","mode":"guided","profile":"intermediate","count":1},{}]'),
 ('three blocks','[{},{},{}]');
select extensions.throws_ok(format('select public.create_remediation_draft(''c5400000-0000-4000-8000-000000000001'',''Invalid request'',%L::jsonb)',blocks),
 '22023','invalid_remediation_draft',label||' rejected') from invalid_remediation;
select extensions.is((select count(*)::int from public.assignments where class_id='c5400000-0000-4000-8000-000000000001'),0,'All invalid requests persist zero drafts');
select extensions.is((select count(*)::int from public.assignment_items i join public.assignments a on a.id=i.assignment_id where a.class_id='c5400000-0000-4000-8000-000000000001'),0,'No partial block survives an invalid second block');
select public.create_remediation_draft('c5400000-0000-4000-8000-000000000001','Valid one block','[{"activity":"guided.u-substitution.v2","mode":"guided","profile":"intermediate","count":1}]');
select public.create_remediation_draft('c5400000-0000-4000-8000-000000000001','Valid two blocks','[{"activity":"guided.u-substitution.v2","mode":"guided","profile":"intermediate","count":1},{"activity":"freeplay.u-sub.v2","mode":"freeplay","profile":"auto","count":2}]');
select extensions.is((select count(*)::int from public.assignments where class_id='c5400000-0000-4000-8000-000000000001' and status='draft'),2,'Valid one/two-block requests create only drafts');
select extensions.is((select count(*)::int from public.assignment_items i join public.assignments a on a.id=i.assignment_id where a.class_id='c5400000-0000-4000-8000-000000000001'),3,'Exactly three intended blocks');
update public.workspace_entitlements set expires_at=now()-interval '1 second' where workspace_id='c5300000-0000-4000-8000-000000000001';
select extensions.throws_ok($$select public.create_remediation_draft('c5400000-0000-4000-8000-000000000001','Expired','[{"activity":"guided.u-substitution.v2","mode":"guided","profile":"intermediate","count":1}]')$$,'42501','capability_required','Expired Pro remains denied');
select * from extensions.finish();
rollback;
