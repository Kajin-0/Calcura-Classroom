-- Read-only Milestone 3 aggregates. Existing RPCs and result semantics are retained.
-- Definer access is required because staff have no raw-result/auth.users SELECT.
create function public.get_workspace_dashboard_v2(p_workspace_id uuid, p_class_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v jsonb; cs jsonb; assignments jsonb; summary jsonb; modes jsonb; drafts jsonb;
begin
  -- The legacy aggregate independently authorizes active workspace membership.
  v := public.get_workspace_dashboard(p_workspace_id);
  if p_class_id is not null and not exists (
    select 1 from public.classes c where c.id=p_class_id and c.workspace_id=p_workspace_id and c.status='active'
  ) then raise exception using errcode='42501', message='not_authorized'; end if;
  select coalesce(jsonb_agg(e), '[]') into cs from jsonb_array_elements(v->'classes') e
    where p_class_id is null or e->>'class_id'=p_class_id::text;
  select coalesce(jsonb_agg(e), '[]') into assignments from jsonb_array_elements(v->'assignments') e
    where p_class_id is null or e->>'class_id'=p_class_id::text;
  select jsonb_build_object(
    'active_classes', jsonb_array_length(cs),
    'students', (select count(distinct e.student_user_id) from public.class_enrollments e
      join public.classes c on c.id=e.class_id where c.workspace_id=p_workspace_id and c.status='active'
      and e.status='active' and (p_class_id is null or c.id=p_class_id)),
    'enrollments', (select count(*) from public.class_enrollments e join public.classes c on c.id=e.class_id
      where c.workspace_id=p_workspace_id and c.status='active' and e.status='active' and (p_class_id is null or c.id=p_class_id)),
    'active_assignments', jsonb_array_length(assignments),
    'student_assignment_opportunities', coalesce(sum((a->>'students_enrolled')::bigint),0),
    'students_completed', coalesce(sum((a->>'students_completed')::bigint),0),
    'problems_completed', coalesce(sum((a->>'problems_completed')::bigint),0),
    'problems_correct', coalesce(sum((a->>'problems_correct')::bigint),0),
    'completion_rate', sum((a->>'students_completed')::numeric)/nullif(sum((a->>'students_enrolled')::numeric),0),
    'accuracy', sum((a->>'problems_correct')::numeric)/nullif(sum((a->>'problems_completed')::numeric),0),
    'outstanding_problems', coalesce(sum((a->>'total_problem_count')::bigint*(a->>'students_enrolled')::bigint-(a->>'problems_completed')::bigint),0)
  ) into summary from jsonb_array_elements(assignments) a;
  select coalesce(jsonb_agg(row_to_json(d) order by d.updated_at desc,d.assignment_id),'[]') into drafts from (
    select a.id assignment_id, a.class_id,a.title,a.updated_at from public.assignments a join public.classes c on c.id=a.class_id
    where c.workspace_id=p_workspace_id and c.status='active' and a.status='draft' and (p_class_id is null or c.id=p_class_id)
  ) d;
  select coalesce(jsonb_agg(row_to_json(m) order by m.practice_mode),'[]') into modes from (
    select coalesce(ai.practice_mode,'guided') practice_mode,count(*) results,sum(r.attempts) attempts,
      count(*) filter(where r.outcome='correct') correct,count(*) filter(where r.outcome='surrendered') surrendered
    from public.assignment_problem_results r join public.assignment_items ai on ai.id=r.assignment_item_id
    join public.assignments a on a.id=ai.assignment_id join public.classes c on c.id=a.class_id
    join public.class_enrollments e on e.class_id=c.id and e.student_user_id=r.student_user_id and e.status='active'
    where c.workspace_id=p_workspace_id and c.status='active' and a.status='published' and (p_class_id is null or c.id=p_class_id)
    group by coalesce(ai.practice_mode,'guided')
  ) m;
  return jsonb_build_object('schema_version',2,'summary',summary,'classes',cs,'assignments',assignments,
    'filter_classes',v->'classes','activities',case when p_class_id is null then v->'activities' else '[]'::jsonb end,'drafts',drafts,'modes',modes);
end; $$;
revoke all on function public.get_workspace_dashboard_v2(uuid,uuid) from public,anon;
grant execute on function public.get_workspace_dashboard_v2(uuid,uuid) to authenticated;

create function public.get_class_coursework(p_class_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  if (select auth.uid()) is null or not classroom_private.is_class_staff(p_class_id) then
    raise exception using errcode='42501',message='not_authorized'; end if;
  with students as (
    select e.student_user_id, coalesce(nullif(left(btrim(regexp_replace(u.raw_user_meta_data->>'display_name','[[:cntrl:]]','','g')),60),''),'Student') as name
    from public.class_enrollments e join auth.users u on u.id=e.student_user_id
    where e.class_id=p_class_id and e.status='active'
  ), assignments as (
    select a.id,a.title,a.due_at,a.status,coalesce(sum(ai.problem_count),0)::integer total
    from public.assignments a left join public.assignment_items ai on ai.assignment_id=a.id
    where a.class_id=p_class_id and a.status in ('published','archived') group by a.id
  ), results as (
    select ai.assignment_id,r.student_user_id,count(*)::integer completed,
      count(*) filter(where r.outcome='correct')::integer correct,
      count(*) filter(where r.outcome='surrendered')::integer surrendered,max(r.created_at) last_activity_at
    from public.assignment_problem_results r join public.assignment_items ai on ai.id=r.assignment_item_id
    join assignments a on a.id=ai.assignment_id join students s on s.student_user_id=r.student_user_id
    group by ai.assignment_id,r.student_user_id
  ), work as (
    select a.id assignment_id,s.student_user_id,a.title,a.due_at,a.status,a.total,
      coalesce(r.completed,0) completed,coalesce(r.correct,0) correct,coalesce(r.surrendered,0) surrendered,r.last_activity_at
    from students s cross join assignments a left join results r on r.assignment_id=a.id and r.student_user_id=s.student_user_id
  ) select jsonb_build_object('schema_version',1,
    'students',coalesce((select jsonb_agg(row_to_json(s) order by s.name,s.student_user_id) from students s),'[]'),
    'work',coalesce((select jsonb_agg(row_to_json(w) order by w.due_at nulls last,w.assignment_id,w.student_user_id) from work w),'[]')) into v;
  return v;
end; $$;
revoke all on function public.get_class_coursework(uuid) from public,anon;
grant execute on function public.get_class_coursework(uuid) to authenticated;

-- Own-coursework dashboard summary. Invoker security retains every existing
-- enrollment/assignment/result RLS predicate and never reads personal practice.
create function public.get_my_coursework_overview()
returns jsonb language sql stable security invoker set search_path = '' as $$
  with eligible as (
    select a.id,a.class_id,a.title,a.due_at,a.published_at,c.name class_name
    from public.assignments a join public.classes c on c.id=a.class_id
    join public.class_enrollments e on e.class_id=c.id and e.student_user_id=(select auth.uid()) and e.status='active'
    where a.status='published' and c.status='active'
  ), items as (
    select i.id,i.assignment_id,i.problem_count from public.assignment_items i join eligible a on a.id=i.assignment_id
  ), results as (
    select r.assignment_item_id,r.problem_ordinal from public.assignment_problem_results r
    join items i on i.id=r.assignment_item_id where r.student_user_id=(select auth.uid())
  ) select jsonb_build_object('schema_version',1,'assignments',coalesce((select jsonb_agg(jsonb_build_object(
    'id',a.id,'class_id',a.class_id,'class_name',a.class_name,'title',a.title,'due_at',a.due_at,'published_at',a.published_at,
    'items',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'problem_count',i.problem_count) order by i.id) from items i where i.assignment_id=a.id),'[]'::jsonb)
  ) order by a.due_at nulls last,a.id) from eligible a),'[]'::jsonb),
  'results',coalesce((select jsonb_agg(jsonb_build_object('assignment_item_id',r.assignment_item_id,'problem_ordinal',r.problem_ordinal)) from results r),'[]'::jsonb));
$$;
revoke all on function public.get_my_coursework_overview() from public,anon;
grant execute on function public.get_my_coursework_overview() to authenticated;
