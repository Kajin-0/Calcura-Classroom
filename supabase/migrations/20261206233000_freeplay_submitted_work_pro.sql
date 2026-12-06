-- Teacher Pro: immutable snapshots of explicitly saved Free Play scratchwork
-- attached to assigned Free Play terminal results, with server-side Pro
-- capability enforcement and strict workspace/assignment/student isolation.
-- Legacy record_assignment_problem_result and _v2 remain callable unchanged.

create table public.assignment_result_freeplay_work (
  result_id uuid primary key
    references public.assignment_problem_results (id) on delete cascade,
  schema_version smallint not null default 1
    check (schema_version = 1),
  availability text not null
    check (availability in ('saved', 'rejected')),
  work jsonb,
  created_at timestamptz not null default pg_catalog.now(),
  constraint assignment_result_freeplay_work_payload_check check (
    (
      availability = 'saved'
      and work is not null
      and octet_length(work::text) <= 32768
    )
    or (
      availability = 'rejected'
      and work is null
    )
  )
);

alter table public.assignment_result_freeplay_work enable row level security;
-- Intentionally no browser table policies: all reads/writes authorize through RPCs.
revoke all on table public.assignment_result_freeplay_work
  from public, anon, authenticated;
grant select on table public.assignment_result_freeplay_work to service_role;

create function classroom_private.valid_freeplay_work_text(
  p_value jsonb,
  p_min_len integer,
  p_max_len integer,
  p_allow_multiline boolean
)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_text text;
begin
  if p_value is null or jsonb_typeof(p_value) <> 'string' then
    return false;
  end if;
  v_text := p_value #>> '{}';
  if length(v_text) < p_min_len or length(v_text) > p_max_len then
    return false;
  end if;
  if p_min_len > 0 and length(btrim(v_text)) = 0 then
    return false;
  end if;
  -- Reject embedded image data URLs; only structured math and text are permitted.
  if v_text ~* '^[[:space:]]*data:image/' then
    return false;
  end if;
  if p_allow_multiline then
    if v_text ~ E'[\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F\\x7F]' then
      return false;
    end if;
  else
    if v_text ~ E'[\\x00-\\x1F\\x7F]' then
      return false;
    end if;
  end if;
  return true;
exception when others then
  return false;
end;
$$;

revoke all on function classroom_private.valid_freeplay_work_text(
  jsonb, integer, integer, boolean
) from public, anon, authenticated;

create function classroom_private.valid_assignment_freeplay_work(p_work jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_top_keys constant text[] := array[
    'schemaVersion',
    'expressions',
    'substitutions',
    'textNotes',
    'diCharts',
    'piecewiseNotes',
    'triangleNotes'
  ];
  v_total integer := 0;
  v_item jsonb;
  v_row jsonb;
  v_count integer;
  v_rows_count integer;
begin
  if p_work is null
    or jsonb_typeof(p_work) <> 'object'
    or octet_length(p_work::text) > 32768
    or (p_work - v_top_keys) <> '{}'::jsonb
    or not (p_work ?& v_top_keys)
    or p_work->'schemaVersion' <> '1'::jsonb
  then
    return false;
  end if;

  if jsonb_typeof(p_work->'expressions') <> 'array'
    or jsonb_typeof(p_work->'substitutions') <> 'array'
    or jsonb_typeof(p_work->'textNotes') <> 'array'
    or jsonb_typeof(p_work->'diCharts') <> 'array'
    or jsonb_typeof(p_work->'piecewiseNotes') <> 'array'
    or jsonb_typeof(p_work->'triangleNotes') <> 'array'
  then
    return false;
  end if;

  -- Expressions (explicitly saved rewrites)
  v_count := jsonb_array_length(p_work->'expressions');
  if v_count > 25 then return false; end if;
  v_total := v_total + v_count;
  for v_item in select value from jsonb_array_elements(p_work->'expressions') loop
    if not classroom_private.valid_freeplay_work_text(v_item, 1, 500, false) then
      return false;
    end if;
  end loop;

  -- Substitutions
  v_count := jsonb_array_length(p_work->'substitutions');
  if v_count > 25 then return false; end if;
  v_total := v_total + v_count;
  for v_item in select value from jsonb_array_elements(p_work->'substitutions') loop
    if jsonb_typeof(v_item) <> 'object'
      or (v_item - array['u', 'du']) <> '{}'::jsonb
      or not (v_item ?& array['u', 'du'])
      or not classroom_private.valid_freeplay_work_text(v_item->'u', 1, 300, false)
      or not classroom_private.valid_freeplay_work_text(v_item->'du', 0, 300, false)
    then
      return false;
    end if;
  end loop;

  -- Text notes
  v_count := jsonb_array_length(p_work->'textNotes');
  if v_count > 25 then return false; end if;
  v_total := v_total + v_count;
  for v_item in select value from jsonb_array_elements(p_work->'textNotes') loop
    if not classroom_private.valid_freeplay_work_text(v_item, 1, 1000, true) then
      return false;
    end if;
  end loop;

  -- DI charts
  v_count := jsonb_array_length(p_work->'diCharts');
  if v_count > 12 then return false; end if;
  v_total := v_total + v_count;
  for v_item in select value from jsonb_array_elements(p_work->'diCharts') loop
    if jsonb_typeof(v_item) <> 'object'
      or (v_item - array['rows']) <> '{}'::jsonb
      or not (v_item ? 'rows')
      or jsonb_typeof(v_item->'rows') <> 'array'
    then
      return false;
    end if;
    v_rows_count := jsonb_array_length(v_item->'rows');
    if v_rows_count < 1 or v_rows_count > 12 then
      return false;
    end if;
    for v_row in select value from jsonb_array_elements(v_item->'rows') loop
      if jsonb_typeof(v_row) <> 'object'
        or (v_row - array['sign', 'd', 'i']) <> '{}'::jsonb
        or not (v_row ?& array['sign', 'd', 'i'])
        or jsonb_typeof(v_row->'sign') <> 'string'
        or (v_row->>'sign') not in ('+', '-')
        or not classroom_private.valid_freeplay_work_text(v_row->'d', 0, 300, false)
        or not classroom_private.valid_freeplay_work_text(v_row->'i', 0, 300, false)
      then
        return false;
      end if;
    end loop;
  end loop;

  -- Piecewise expressions
  v_count := jsonb_array_length(p_work->'piecewiseNotes');
  if v_count > 12 then return false; end if;
  v_total := v_total + v_count;
  for v_item in select value from jsonb_array_elements(p_work->'piecewiseNotes') loop
    if jsonb_typeof(v_item) <> 'object'
      or (v_item - array['lhs', 'rows']) <> '{}'::jsonb
      or not (v_item ?& array['lhs', 'rows'])
      or not classroom_private.valid_freeplay_work_text(v_item->'lhs', 0, 200, false)
      or jsonb_typeof(v_item->'rows') <> 'array'
    then
      return false;
    end if;
    v_rows_count := jsonb_array_length(v_item->'rows');
    if v_rows_count < 1 or v_rows_count > 12 then
      return false;
    end if;
    for v_row in select value from jsonb_array_elements(v_item->'rows') loop
      if jsonb_typeof(v_row) <> 'object'
        or (v_row - array['expr', 'condition']) <> '{}'::jsonb
        or not (v_row ?& array['expr', 'condition'])
        or not classroom_private.valid_freeplay_work_text(v_row->'expr', 0, 300, false)
        or not classroom_private.valid_freeplay_work_text(v_row->'condition', 0, 300, false)
      then
        return false;
      end if;
    end loop;
  end loop;

  -- Triangle notes (structured only; no images)
  v_count := jsonb_array_length(p_work->'triangleNotes');
  if v_count > 12 then return false; end if;
  v_total := v_total + v_count;
  for v_item in select value from jsonb_array_elements(p_work->'triangleNotes') loop
    if jsonb_typeof(v_item) <> 'object'
      or (v_item - array['theta', 'a', 'b', 'c']) <> '{}'::jsonb
      or not (v_item ?& array['theta', 'a', 'b', 'c'])
      or not classroom_private.valid_freeplay_work_text(v_item->'theta', 0, 200, false)
      or not classroom_private.valid_freeplay_work_text(v_item->'a', 0, 200, false)
      or not classroom_private.valid_freeplay_work_text(v_item->'b', 0, 200, false)
      or not classroom_private.valid_freeplay_work_text(v_item->'c', 0, 200, false)
    then
      return false;
    end if;
    if length(btrim(v_item->>'theta')) = 0
      and length(btrim(v_item->>'a')) = 0
      and length(btrim(v_item->>'b')) = 0
      and length(btrim(v_item->>'c')) = 0
    then
      return false;
    end if;
  end loop;

  return v_total >= 1;
exception when others then
  return false;
end;
$$;

revoke all on function classroom_private.valid_assignment_freeplay_work(jsonb)
  from public, anon, authenticated;

create function public.record_assignment_problem_result_v3(
  p_assignment_item_id uuid,
  p_problem_ordinal smallint,
  p_client_result_id text,
  p_client_timestamp_ms bigint,
  p_outcome text,
  p_attempts integer,
  p_surrenders integer,
  p_time_seconds integer,
  p_grade_points double precision,
  p_skill_id text,
  p_family text,
  p_variant text,
  p_technique text,
  p_source_difficulty text,
  p_tier smallint,
  p_schema_version smallint default 1,
  p_step_evidence jsonb default null,
  p_freeplay_work jsonb default null
)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_ack text;
  v_result_id uuid;
  v_mode text;
  v_diag_ok boolean := true;
  v_work_ok boolean := true;
  v_existing_diag_ok boolean;
  v_existing_work_ok boolean;
begin
  -- Execute core educational recording in the same transaction with existing
  -- enrollment, lifecycle, slot, and idempotency checks. Invalid optional
  -- diagnostics or scratchwork never invalidate a valid educational result.
  v_ack := public.record_assignment_problem_result(
    p_assignment_item_id,
    p_problem_ordinal,
    p_client_result_id,
    p_client_timestamp_ms,
    p_outcome,
    p_attempts,
    p_surrenders,
    p_time_seconds,
    p_grade_points,
    p_skill_id,
    p_family,
    p_variant,
    p_technique,
    p_source_difficulty,
    p_tier,
    p_schema_version
  );

  select r.id, coalesce(i.practice_mode, 'guided')
    into v_result_id, v_mode
  from public.assignment_problem_results as r
  join public.assignment_items as i on i.id = r.assignment_item_id
  where r.assignment_item_id = p_assignment_item_id
    and r.student_user_id = (select auth.uid())
    and r.problem_ordinal = p_problem_ordinal;

  if v_ack = 'duplicate' then
    -- Immutable: duplicate retries never overwrite stored diagnostics or work.
    if p_step_evidence is not null then
      select d.availability <> 'rejected' and d.evidence = p_step_evidence
        into v_existing_diag_ok
      from public.assignment_result_diagnostics as d
      where d.result_id = v_result_id;
      if not coalesce(v_existing_diag_ok, false) then
        return 'diagnostics_unavailable';
      end if;
    end if;
    if p_freeplay_work is not null then
      select w.availability = 'saved' and w.work = p_freeplay_work
        into v_existing_work_ok
      from public.assignment_result_freeplay_work as w
      where w.result_id = v_result_id;
      if not coalesce(v_existing_work_ok, false) then
        return 'work_unavailable';
      end if;
    end if;
    return 'duplicate';
  end if;

  if p_step_evidence is not null then
    v_diag_ok := v_mode = 'guided'
      and (
        (p_outcome = 'correct' and p_surrenders = 0)
        or (p_outcome = 'surrendered' and p_surrenders > 0)
      )
      and classroom_private.valid_assignment_step_evidence(
        p_step_evidence, p_attempts, p_surrenders
      );
    insert into public.assignment_result_diagnostics (
      result_id, availability, evidence
    ) values (
      v_result_id,
      case when v_diag_ok then p_step_evidence->>'availability' else 'rejected' end,
      case when v_diag_ok then p_step_evidence else null end
    );
  end if;

  if p_freeplay_work is not null then
    v_work_ok := v_mode = 'freeplay'
      and classroom_private.valid_assignment_freeplay_work(p_freeplay_work);
    insert into public.assignment_result_freeplay_work (
      result_id, schema_version, availability, work
    ) values (
      v_result_id,
      1,
      case when v_work_ok then 'saved' else 'rejected' end,
      case when v_work_ok then p_freeplay_work else null end
    );
  end if;

  if not v_diag_ok then
    return 'diagnostics_unavailable';
  end if;
  if not v_work_ok then
    return 'work_unavailable';
  end if;
  return v_ack;
end;
$$;

revoke all on function public.record_assignment_problem_result_v3(
  uuid, smallint, text, bigint, text, integer, integer, integer,
  double precision, text, text, text, text, text, smallint, smallint,
  jsonb, jsonb
) from public, anon;

grant execute on function public.record_assignment_problem_result_v3(
  uuid, smallint, text, bigint, text, integer, integer, integer,
  double precision, text, text, text, text, text, smallint, smallint,
  jsonb, jsonb
) to authenticated;

create function public.list_assignment_freeplay_work_availability(
  p_assignment_id uuid
)
returns table (
  student_user_id uuid,
  saved_work_count integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_workspace_id uuid;
  v_class_id uuid;
begin
  if (select auth.uid()) is null or p_assignment_id is null then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;

  select c.workspace_id, c.id
    into v_workspace_id, v_class_id
  from public.assignments as a
  join public.classes as c on c.id = a.class_id
  where a.id = p_assignment_id
    and c.status = 'active'
    and a.status in ('published', 'archived');

  if v_workspace_id is null
    or not classroom_private.has_workspace_role(
      v_workspace_id, array['owner', 'admin', 'educator']
    )
    or not classroom_private.is_class_staff(v_class_id)
  then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;

  if not public.workspace_has_capability(v_workspace_id, 'advanced_analytics') then
    raise exception using errcode = '42501', message = 'capability_required';
  end if;

  return query
    select
      r.student_user_id,
      count(*)::integer as saved_work_count
    from public.assignment_items as i
    join public.assignment_problem_results as r
      on r.assignment_item_id = i.id
    join public.assignment_result_freeplay_work as w
      on w.result_id = r.id
      and w.availability = 'saved'
    join public.class_enrollments as e
      on e.class_id = v_class_id
      and e.student_user_id = r.student_user_id
      and e.status = 'active'
    where i.assignment_id = p_assignment_id
      and i.practice_mode = 'freeplay'
    group by r.student_user_id
    order by r.student_user_id;
end;
$$;

revoke all on function public.list_assignment_freeplay_work_availability(uuid)
  from public, anon;
grant execute on function public.list_assignment_freeplay_work_availability(uuid)
  to authenticated;

create function public.get_assignment_student_freeplay_work(
  p_assignment_id uuid,
  p_student_user_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_workspace_id uuid;
  v_class_id uuid;
  v_student_name text;
  v_output jsonb;
begin
  if (select auth.uid()) is null
    or p_assignment_id is null
    or p_student_user_id is null
  then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;

  select c.workspace_id, c.id
    into v_workspace_id, v_class_id
  from public.assignments as a
  join public.classes as c on c.id = a.class_id
  where a.id = p_assignment_id
    and c.status = 'active'
    and a.status in ('published', 'archived');

  if v_workspace_id is null
    or not classroom_private.has_workspace_role(
      v_workspace_id, array['owner', 'admin', 'educator']
    )
    or not classroom_private.is_class_staff(v_class_id)
  then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;

  if not public.workspace_has_capability(v_workspace_id, 'advanced_analytics') then
    raise exception using errcode = '42501', message = 'capability_required';
  end if;

  select coalesce(
    nullif(
      left(
        btrim(
          regexp_replace(
            u.raw_user_meta_data->>'display_name',
            '[[:cntrl:]]',
            '',
            'g'
          )
        ),
        60
      ),
      ''
    ),
    'Student'
  )
    into v_student_name
  from public.class_enrollments as e
  join auth.users as u on u.id = e.student_user_id
  where e.class_id = v_class_id
    and e.student_user_id = p_student_user_id
    and e.status = 'active';

  if not found then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;

  with rows as (
    select
      r.id as "resultId",
      r.assignment_item_id as "assignmentItemId",
      i.position as "itemPosition",
      i.activity_key as "activityKey",
      r.problem_ordinal as "problemOrdinal",
      r.outcome,
      r.attempts,
      r.surrenders,
      r.time_seconds as "timeSeconds",
      r.created_at as "submittedAt",
      case
        when w.availability = 'saved' then 'saved'
        when w.availability = 'rejected' then 'unavailable'
        else 'none'
      end as "workAvailability",
      case
        when w.availability = 'saved' then w.work
        else null
      end as work
    from public.assignment_items as i
    join public.assignment_problem_results as r
      on r.assignment_item_id = i.id
    left join public.assignment_result_freeplay_work as w
      on w.result_id = r.id
    where i.assignment_id = p_assignment_id
      and i.practice_mode = 'freeplay'
      and r.student_user_id = p_student_user_id
    order by i.position asc, r.problem_ordinal asc, r.created_at asc
  )
  select jsonb_build_object(
    'schemaVersion', 1,
    'assignmentId', p_assignment_id,
    'studentUserId', p_student_user_id,
    'studentName', v_student_name,
    'results', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'resultId', rows."resultId",
            'assignmentItemId', rows."assignmentItemId",
            'itemPosition', rows."itemPosition",
            'activityKey', rows."activityKey",
            'problemOrdinal', rows."problemOrdinal",
            'outcome', rows.outcome,
            'attempts', rows.attempts,
            'surrenders', rows.surrenders,
            'timeSeconds', rows."timeSeconds",
            'submittedAt', rows."submittedAt",
            'workAvailability', rows."workAvailability",
            'work', rows.work
          )
          order by rows."itemPosition" asc, rows."problemOrdinal" asc
        )
        from rows
      ),
      '[]'::jsonb
    )
  )
    into v_output;

  if octet_length(v_output::text) > 2097152 then
    raise exception using errcode = '54000', message = 'Submitted work exceeds size limit.';
  end if;

  return v_output;
end;
$$;

revoke all on function public.get_assignment_student_freeplay_work(uuid, uuid)
  from public, anon;
grant execute on function public.get_assignment_student_freeplay_work(uuid, uuid)
  to authenticated;
