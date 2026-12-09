-- 0039: results of the placement test (src/features/placement.tsx). Additive only: one new table and one function.
-- A row per finished test: the level reached, correct answers per level (A1…), and the questions answered wrong,
-- so the team can see who took the test, what they got and where their gaps are.
-- source: 'welcome' (offered right after sign-up), 'test' (taken later from the site), 'guest' (taken before signing up,
-- recorded at the first sign-in).
-- misses: [{ "l": "A2", "t": "present-perfect" | null, "q": "question", "g": "learner's answer ('' = don't know)", "a": "right answer" }]

create table if not exists public.placement_results (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  source text not null check (source in ('welcome', 'test', 'guest')),
  level text not null check (level in ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
  scores smallint[] not null check (cardinality(scores) between 1 and 6),
  correct int not null,
  total int not null,
  misses jsonb not null default '[]'::jsonb check (jsonb_typeof(misses) = 'array'),
  taken_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists placement_results_user_idx on public.placement_results (user_id, taken_at desc);

alter table public.placement_results enable row level security;
drop policy if exists placement_results_select on public.placement_results;
create policy placement_results_select on public.placement_results for select
  using (user_id = auth.uid() or public.is_admin());
-- no insert/update/delete policies: rows are written only by record_placement()

create or replace function public.record_placement(
  p_source text, p_level text, p_scores int[], p_misses jsonb, p_taken_at timestamptz default null
) returns bigint language plpgsql security definer set search_path = public as $$
declare v_id bigint; v_total int; v_correct int;
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if (select count(*) from public.placement_results where user_id = auth.uid() and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'too many tests, try again later' using errcode = 'P0001';
  end if;
  if p_scores is null or cardinality(p_scores) not between 1 and 6 or exists (select 1 from unnest(p_scores) s where s not between 0 and 5) then
    raise exception 'bad scores' using errcode = '22023';
  end if;
  if p_misses is null or jsonb_typeof(p_misses) <> 'array' or jsonb_array_length(p_misses) > 30 or length(p_misses::text) > 20000 then
    raise exception 'bad misses' using errcode = '22023';
  end if;
  v_total := cardinality(p_scores) * 5;
  select coalesce(sum(s), 0) into v_correct from unnest(p_scores) s;
  insert into public.placement_results (user_id, source, level, scores, correct, total, misses, taken_at)
  values (auth.uid(), p_source, p_level, p_scores::smallint[], v_correct, v_total, p_misses,
          -- a guest's test is recorded later; keep its own time, but never in the future or older than a week
          greatest(least(coalesce(p_taken_at, now()), now()), now() - interval '7 days'))
  returning id into v_id;
  return v_id;
end $$;
revoke all on function public.record_placement(text, text, int[], jsonb, timestamptz) from public, anon;
grant execute on function public.record_placement(text, text, int[], jsonb, timestamptz) to authenticated;
