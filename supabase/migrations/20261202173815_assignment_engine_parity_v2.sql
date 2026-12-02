-- Milestone 1: additive V2 intent. No generated mathematics or learner work.
-- Owned by Calcura-Classroom; do not replay student-repository migrations here.
create function classroom_private.supports_assignment_v2(p_key text,p_mode text,p_profile text)
returns boolean language sql immutable set search_path='' as $$
 select coalesce(case p_key
when 'guided.power-rule.v2' then p_mode='guided' and p_profile in ('beginner')
when 'guided.u-substitution.v2' then p_mode='guided' and p_profile in ('beginner','intermediate')
when 'guided.basic-trig.v2' then p_mode='guided' and p_profile in ('beginner')
when 'guided.definite.v2' then p_mode='guided' and p_profile in ('beginner','intermediate')
when 'guided.motion.v2' then p_mode='guided' and p_profile in ('beginner')
when 'guided.accumulation.v2' then p_mode='guided' and p_profile in ('beginner')
when 'guided.mixed.v2' then p_mode='guided' and p_profile in ('beginner','intermediate')
when 'guided.log-u-substitution.v2' then p_mode='guided' and p_profile in ('intermediate')
when 'guided.trig-identity.v2' then p_mode='guided' and p_profile in ('intermediate')
when 'guided.partial-fractions.v2' then p_mode='guided' and p_profile in ('intermediate')
when 'guided.trig-substitution.v2' then p_mode='guided' and p_profile in ('intermediate')
when 'guided.hyperbolic.v2' then p_mode='guided' and p_profile in ('intermediate')
when 'guided.graphical.v2' then p_mode='guided' and p_profile in ('advanced')
when 'guided.by-parts.v2' then p_mode='guided' and p_profile in ('advanced')
when 'guided.inverse-trig-by-parts.v2' then p_mode='guided' and p_profile in ('advanced')
when 'guided.inverse-trig-substitution.v2' then p_mode='guided' and p_profile in ('advanced')
when 'guided.hyperbolic-by-parts.v2' then p_mode='guided' and p_profile in ('advanced')
when 'guided.integral-properties.v2' then p_mode='guided' and p_profile in ('beginner','intermediate','advanced')
when 'guided.average-value.v2' then p_mode='guided' and p_profile in ('beginner','intermediate')
when 'guided.geometric-area.v2' then p_mode='guided' and p_profile in ('beginner','intermediate')
when 'guided.area-between-curves.v2' then p_mode='guided' and p_profile in ('intermediate','advanced')
when 'guided.piecewise-definite.v2' then p_mode='guided' and p_profile in ('intermediate','advanced')
when 'guided.solid-volume.v2' then p_mode='guided' and p_profile in ('intermediate','advanced')
when 'guided.riemann-limit.v2' then p_mode='guided' and p_profile in ('intermediate','advanced')
when 'guided.improperInfinitePower.v2' then p_mode='guided' and p_profile in ('intermediate')
when 'guided.improperEndpoint.v2' then p_mode='guided' and p_profile in ('intermediate')
when 'guided.improperExponential.v2' then p_mode='guided' and p_profile in ('intermediate')
when 'guided.improperInterior.v2' then p_mode='guided' and p_profile in ('advanced')
when 'guided.improperDoubleInfinite.v2' then p_mode='guided' and p_profile in ('advanced')
when 'guided.improperByParts.v2' then p_mode='guided' and p_profile in ('advanced')
when 'guided.improperDirectComparison.v2' then p_mode='guided' and p_profile in ('advanced')
when 'guided.improperLimitComparison.v2' then p_mode='guided' and p_profile in ('advanced')
when 'freeplay.hyperbolic-problem.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.u-sub.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.log-u-sub.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.trig-identity.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.partial-fractions.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.cubic-one-plus-x3.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.inverse-trig.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.by-parts.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.exponential-u-sub-power-ratio.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.product-to-sum-trig.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.inverse-trig-by-parts.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.arctan-log-trig.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.arctan-over-x-squared.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.x-squared-exp-arcsin.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.x-squared-exp-arccos.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.power-log.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.polynomial-log.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.trig-simplification.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.exponential-u-sub.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.exponential-u-sub-exp-sqrt.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.exponential-u-sub-reciprocal.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.exponential-u-sub-quad-radical.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.trig-logarithmic.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.sec-csc-squared.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.trig-cos-double-angle.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.trig-sqrt.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.log-sqrt-fraction.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.log-power-expansion.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.log-radical-sum.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.sqrt-polynomial.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.x-squared-radical.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.semicircle-integral.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.improper-rational.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.rational-sqrt-ratio.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.linear-radical-ratio.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.absolute-value.v2' then p_mode='freeplay' and p_profile in ('auto')
when 'freeplay.trig-rational-identity.v2' then p_mode='freeplay' and p_profile in ('auto')
 else false end,false);
$$;
revoke all on function classroom_private.supports_assignment_v2(text,text,text) from public,anon;
grant execute on function classroom_private.supports_assignment_v2(text,text,text) to authenticated;

alter table public.assignment_items
 add column practice_mode text,
 add column generation_revision text,
 add column required_client_contract smallint;
alter table public.assignment_items drop constraint assignment_items_version_check,
 drop constraint assignment_items_activity_key_check,
 drop constraint assignment_items_generation_spec_shape_check;
alter table public.assignment_items add constraint assignment_items_version_check check(activity_contract_version in(1,2));
alter table public.assignment_items add constraint assignment_items_activity_key_check check(
 activity_contract_version<>1 or activity_key in ('integration.basic_trig.v1','integration.u_substitution.v1','integration.log_u_substitution.v1','integration.by_parts.v1','integration.inverse_trig.v1','integration.partial_fractions.v1'));
alter table public.assignment_items add constraint assignment_items_generation_spec_shape_check check(
 activity_contract_version not in(1,2) or coalesce(
 (activity_contract_version=1 and practice_mode is null and generation_revision is null and required_client_contract is null
  and activity_key in ('integration.basic_trig.v1','integration.u_substitution.v1','integration.log_u_substitution.v1','integration.by_parts.v1','integration.inverse_trig.v1','integration.partial_fractions.v1')
  and ((generation_spec_version is null and difficulty_profile is null and variant_policy is null and generation_seed is null)
    or (generation_spec_version=1 and difficulty_profile is not null and variant_policy in ('same_for_all','individualized') and generation_seed is not null
      and classroom_private.is_supported_assignment_generation_profile(activity_key,difficulty_profile))))
 or (activity_contract_version=2 and generation_spec_version=2 and generation_seed is not null
  and variant_policy in ('same_for_all','individualized') and generation_revision='m1.1' and required_client_contract=2
  and classroom_private.supports_assignment_v2(activity_key,practice_mode,difficulty_profile)),false));
grant select(practice_mode,generation_revision,required_client_contract),
 insert(practice_mode,generation_revision,required_client_contract),
 update(practice_mode,generation_revision,required_client_contract) on public.assignment_items to authenticated;

-- Release coordination switch. Never enabled by a migration. An operator enables
-- it only after the deployed student resolver and preview handshake are verified.
create table classroom_private.assignment_runtime_revisions(
 revision text primary key, client_contract smallint not null, active boolean not null default false,
 catalog_sha256 text not null check(catalog_sha256 ~ '^[0-9a-f]{64}$'),
 resolver_sha256 text not null check(resolver_sha256 ~ '^[0-9a-f]{64}$')
);
alter table classroom_private.assignment_runtime_revisions enable row level security;
revoke all on classroom_private.assignment_runtime_revisions from public,anon,authenticated;
insert into classroom_private.assignment_runtime_revisions(revision,client_contract,catalog_sha256,resolver_sha256) values('m1.1',2,'d7a33bad817c7524977756abeca1a2855245b1c2108b9d9919e1064e088ec9e0','da6dc56e2d98c8fb6a825827b3e1f738723b9f708e39c6da261ce68e69d30955');
create function classroom_private.require_assignment_runtime()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status='published' and old.status='draft' and exists(
  select 1 from public.assignment_items i where i.assignment_id=new.id and i.activity_contract_version=2
  and not exists(select 1 from classroom_private.assignment_runtime_revisions r
    where r.revision=i.generation_revision and r.client_contract=i.required_client_contract and r.active)
 ) then raise exception using errcode='P0001',message='classroom_client_update_required'; end if;
 return new;
end; $$;
revoke all on function classroom_private.require_assignment_runtime() from public,anon,authenticated;
create trigger assignments_require_runtime before update of status on public.assignments
for each row execute function classroom_private.require_assignment_runtime();

-- Existing Pro checks, authorization, locking and duplication semantics retained.
create or replace function public.prepare_assignment_problem_slots(p_assignment_id uuid)
returns table (
  assignment_item_id uuid,
  id uuid,
  "position" smallint,
  source_ordinal smallint,
  regeneration_seed uuid,
  locked boolean,
  slot_spec_version smallint,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_workspace_id uuid;
  v_status text;
  v_item record;
  v_slot_count integer;
begin
  if (select auth.uid()) is null
    or not classroom_private.can_manage_assignment(p_assignment_id)
  then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;

  select c.workspace_id, a.status
    into v_workspace_id, v_status
  from public.assignments as a
  join public.classes as c on c.id = a.class_id
  where a.id = p_assignment_id
  for update of a;

  if not found then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;
  if v_status <> 'draft' then
    raise exception using errcode = 'P0001', message = 'published_content_immutable';
  end if;
  if not public.workspace_has_capability(
    v_workspace_id, 'advanced_assignment_editing'
  ) then
    raise exception using errcode = '42501', message = 'capability_required';
  end if;

  for v_item in
    select ai.id, ai.problem_count, ai.generation_spec_version,
      ai.difficulty_profile, ai.variant_policy, ai.generation_seed
    from public.assignment_items as ai
    where ai.assignment_id = p_assignment_id
    order by ai.position
    for update of ai
  loop
    -- Pre-8.6 draft rows have no persisted generation seed and used Calcura's
    -- legacy unseeded Auto generator. Entering the Pro editor is the explicit
    -- transition point: establish a fresh V1 identity before slots exist.
    -- Unslotized legacy rows are never changed by ordinary reads.
    if v_item.generation_spec_version is null then
      update public.assignment_items as ai
      set generation_spec_version = 1,
        difficulty_profile = 'auto',
        variant_policy = 'individualized',
        generation_seed = null
      where ai.id = v_item.id;
    elsif v_item.generation_spec_version not in (1,2)
      or v_item.difficulty_profile is null
      or v_item.variant_policy is null
      or v_item.generation_seed is null
    then
      raise exception using errcode = 'P0001', message = 'unsupported_assignment_generation_spec';
    end if;

    insert into public.assignment_problem_slots (
      assignment_item_id, position, source_ordinal
    )
    select v_item.id, (ordinality - 1)::smallint, ordinality::smallint
    from pg_catalog.generate_series(1, v_item.problem_count)
      with ordinality as slots(source_ordinal, ordinality)
    on conflict on constraint assignment_problem_slots_item_source_ordinal_key
      do nothing;

    select pg_catalog.count(*)::integer into v_slot_count
    from public.assignment_problem_slots as slots
    where slots.assignment_item_id = v_item.id;

    if v_slot_count <> v_item.problem_count
      or exists (
        select 1
        from public.assignment_problem_slots as slots
        where slots.assignment_item_id = v_item.id
          and (
            slots.source_ordinal < 1
            or slots.source_ordinal > v_item.problem_count
            or slots.position < 0
            or slots.position >= v_item.problem_count
          )
      )
      or exists (
        select 1
        from public.assignment_problem_slots as slots
        where slots.assignment_item_id = v_item.id
        group by slots.assignment_item_id
        having pg_catalog.min(slots.position) <> 0
          or pg_catalog.max(slots.position) <> v_item.problem_count - 1
      )
    then
      raise exception using errcode = 'P0001', message = 'invalid_assignment_problem_slots';
    end if;
  end loop;

  return query
  select slots.assignment_item_id, slots.id, slots.position,
    slots.source_ordinal, slots.regeneration_seed, slots.locked,
    slots.slot_spec_version, slots.created_at, slots.updated_at
  from public.assignment_problem_slots as slots
  join public.assignment_items as ai on ai.id = slots.assignment_item_id
  where ai.assignment_id = p_assignment_id
  order by ai.position, slots.position;
end;
$$;
create or replace function public.duplicate_assignment(p_assignment_id uuid)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_class_id uuid;
  v_source_title text;
  v_class_status text;
  v_workspace_status text;
  v_duplicate_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;

  select a.class_id, a.title, c.status, w.status
    into v_class_id, v_source_title, v_class_status, v_workspace_status
  from public.assignments as a
  join public.classes as c on c.id = a.class_id
  join public.workspaces as w on w.id = c.workspace_id
  where a.id = p_assignment_id
    and classroom_private.can_manage_assignment(a.id)
  for share of a, c, w;

  if not found then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;
  if v_class_status <> 'active' or v_workspace_status <> 'active' then
    raise exception using errcode = 'P0001', message = 'classroom_inactive';
  end if;

  insert into public.assignments as created (class_id, title, due_at)
  values (v_class_id, pg_catalog.left(v_source_title, 153) || ' (Copy)', null)
  returning created.id into v_duplicate_id;

  insert into public.assignment_items (
    assignment_id, position, activity_contract_version, activity_key,
    problem_count, generation_spec_version, difficulty_profile, variant_policy, practice_mode, generation_revision, required_client_contract
  )
  select
    v_duplicate_id, ai.position, ai.activity_contract_version, ai.activity_key,
    ai.problem_count,
    coalesce(ai.generation_spec_version, 1),
    coalesce(ai.difficulty_profile, 'auto'),
    coalesce(ai.variant_policy, 'individualized'), ai.practice_mode, ai.generation_revision, ai.required_client_contract
  from public.assignment_items as ai
  where ai.assignment_id = p_assignment_id
  order by ai.position;

  insert into public.assignment_problem_slots (
    assignment_item_id, position, source_ordinal, regeneration_seed,
    locked, slot_spec_version
  )
  select copied_item.id, source_slot.position, source_slot.source_ordinal,
    null, source_slot.locked, source_slot.slot_spec_version
  from public.assignment_items as source_item
  join public.assignment_problem_slots as source_slot
    on source_slot.assignment_item_id = source_item.id
  join public.assignment_items as copied_item
    on copied_item.assignment_id = v_duplicate_id
    and copied_item.position = source_item.position
  where source_item.assignment_id = p_assignment_id;

  return v_duplicate_id;
end;
$$;
