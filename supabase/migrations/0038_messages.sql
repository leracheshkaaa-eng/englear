-- 0038: messages between the site team (admins) and each user, and a suggestion box (ideas, complaints, bugs).
-- Every user has one conversation with "the EngLean team". Admins write to one user or to everyone
-- (a broadcast is stored as one row per user, so replies stay in that user's own conversation).
-- Rows are written only through the functions below; users can read only their own conversation.

create table if not exists public.messages (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade, -- whose conversation
  from_admin boolean not null,
  author_id uuid references public.profiles(id) on delete set null,      -- who wrote it
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  read_at timestamptz                                                       -- read by the other side
);
create index if not exists messages_user_idx on public.messages (user_id, created_at);
create index if not exists messages_unread_user_idx on public.messages (user_id) where from_admin and read_at is null;
create index if not exists messages_unread_admin_idx on public.messages (user_id) where not from_admin and read_at is null;

alter table public.messages enable row level security;
drop policy if exists messages_select on public.messages;
create policy messages_select on public.messages for select
  using (user_id = auth.uid() or public.is_admin());
-- no insert/update/delete policies: only the definer functions below write

-- A user writes to the team (at most 30 messages an hour, against spam).
create or replace function public.send_message_to_team(p_body text)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if (select count(*) from public.messages
      where user_id = auth.uid() and not from_admin and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'too many messages, try again later' using errcode = 'P0001';
  end if;
  insert into public.messages (user_id, from_admin, author_id, body)
  values (auth.uid(), false, auth.uid(), btrim(p_body)) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.send_message_to_team(text) from public, anon;
grant execute on function public.send_message_to_team(text) to authenticated;

-- An admin writes to one user, or to everyone when p_user is null. Returns how many got it.
create or replace function public.admin_send_message(p_user uuid, p_body text)
returns int language plpgsql security definer set search_path = public as $$
declare v_count int;
begin
  if not public.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  if p_user is null then
    insert into public.messages (user_id, from_admin, author_id, body)
    select id, true, auth.uid(), btrim(p_body) from public.profiles where id <> auth.uid();
  else
    insert into public.messages (user_id, from_admin, author_id, body)
    values (p_user, true, auth.uid(), btrim(p_body));
  end if;
  get diagnostics v_count = row_count;
  return v_count;
end $$;
revoke all on function public.admin_send_message(uuid, text) from public, anon;
grant execute on function public.admin_send_message(uuid, text) to authenticated;

-- Mark the other side's messages as read: a user marks the team's, an admin marks one user's.
create or replace function public.mark_messages_read(p_user uuid default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is null or p_user = auth.uid() then
    update public.messages set read_at = now()
    where user_id = auth.uid() and from_admin and read_at is null;
  elsif public.is_admin() then
    update public.messages set read_at = now()
    where user_id = p_user and not from_admin and read_at is null;
  else
    raise exception 'admins only' using errcode = '42501';
  end if;
end $$;
revoke all on function public.mark_messages_read(uuid) from public, anon;
grant execute on function public.mark_messages_read(uuid) to authenticated;

-- ---------------- suggestion box ----------------
-- A user sends an idea, a complaint or a bug report; an admin sets its status and may add a short answer.
-- When the status or answer changes, user_seen turns false so the user's bell lights up.
create table if not exists public.feedback (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('idea', 'complaint', 'bug')),
  body text not null check (char_length(btrim(body)) between 3 and 4000),
  status text not null default 'new' check (status in ('new', 'planned', 'done', 'declined')),
  answer text check (answer is null or char_length(answer) <= 2000),
  user_seen boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists feedback_user_idx on public.feedback (user_id, created_at desc);
create index if not exists feedback_status_idx on public.feedback (status, created_at desc);

alter table public.feedback enable row level security;
drop policy if exists feedback_select on public.feedback;
create policy feedback_select on public.feedback for select
  using (user_id = auth.uid() or public.is_admin());

create or replace function public.submit_feedback(p_kind text, p_body text)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if (select count(*) from public.feedback where user_id = auth.uid() and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'too many messages, try again later' using errcode = 'P0001';
  end if;
  insert into public.feedback (user_id, kind, body) values (auth.uid(), p_kind, btrim(p_body)) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.submit_feedback(text, text) from public, anon;
grant execute on function public.submit_feedback(text, text) to authenticated;

create or replace function public.admin_update_feedback(p_id bigint, p_status text, p_answer text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  update public.feedback
  set status = p_status, answer = nullif(btrim(coalesce(p_answer, '')), ''), user_seen = false, updated_at = now()
  where id = p_id;
end $$;
revoke all on function public.admin_update_feedback(bigint, text, text) from public, anon;
grant execute on function public.admin_update_feedback(bigint, text, text) to authenticated;

-- The user opened their suggestions: status changes are now seen.
create or replace function public.mark_feedback_seen()
returns void language sql security definer set search_path = public as $$
  update public.feedback set user_seen = true where user_id = auth.uid() and not user_seen
$$;
revoke all on function public.mark_feedback_seen() from public, anon;
grant execute on function public.mark_feedback_seen() to authenticated;

-- Admin: every suggestion with its author.
create or replace function public.admin_feedback()
returns table (id bigint, user_id uuid, full_name text, avatar text, kind text, body text, status text, answer text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select f.id, f.user_id, p.full_name, p.avatar, f.kind, f.body, f.status, f.answer, f.created_at
  from public.feedback f join public.profiles p on p.id = f.user_id
  where public.is_admin()
  order by (f.status = 'new') desc, f.created_at desc
$$;
revoke all on function public.admin_feedback() from public, anon;
grant execute on function public.admin_feedback() to authenticated;

-- Unread count for the bell: for a user, unread team messages and suggestions whose status changed;
-- for an admin, also unread user messages and new suggestions.
create or replace function public.unread_messages()
returns int language sql stable security definer set search_path = public as $$
  select (select count(*) from public.messages where user_id = auth.uid() and from_admin and read_at is null)::int
       + (select count(*) from public.feedback where user_id = auth.uid() and not user_seen)::int
       + case when public.is_admin()
           then (select count(*) from public.messages where not from_admin and read_at is null)::int
              + (select count(*) from public.feedback where status = 'new')::int
           else 0 end
$$;
revoke all on function public.unread_messages() from public, anon;
grant execute on function public.unread_messages() to authenticated;

-- Admin: every conversation with its last message and the number of unread user messages.
create or replace function public.admin_conversations()
returns table (user_id uuid, full_name text, avatar text, last_body text, last_at timestamptz, last_from_admin boolean, unread int)
language sql stable security definer set search_path = public as $$
  select m.user_id, p.full_name, p.avatar, m.body, m.created_at, m.from_admin,
         (select count(*) from public.messages u where u.user_id = m.user_id and not u.from_admin and u.read_at is null)::int
  from (select distinct on (user_id) * from public.messages order by user_id, created_at desc, id desc) m
  join public.profiles p on p.id = m.user_id
  where public.is_admin()
  order by m.created_at desc
$$;
revoke all on function public.admin_conversations() from public, anon;
grant execute on function public.admin_conversations() to authenticated;
