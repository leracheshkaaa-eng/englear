-- ============================================================
-- 0041: more from the EngLean bot — word of the day, a quiz in the chat, a weekly summary,
-- and signing in to the site with Telegram.
--
-- telegram_links gets switches and "already sent today" marks for the morning word (09:00 local)
-- and the Sunday summary (18:00 local), plus today's quiz score (3 right answers = a day of the streak).
--
-- telegram_logins: one row per "Sign in with Telegram" attempt. The site creates it (through the
-- function), the person presses Start in the bot (/start login_<token>), the bot writes who it was,
-- the site picks the session up. Rows live for 15 minutes; only the function touches them.
-- ============================================================

alter table public.telegram_links
  add column if not exists words boolean not null default true,
  add column if not exists weekly boolean not null default true,
  add column if not exists last_word_on date,
  add column if not exists last_weekly_on date,
  add column if not exists quiz_day date,
  add column if not exists quiz_right smallint not null default 0;

grant update (remind, remind_hour, words, weekly) on public.telegram_links to authenticated;

create table if not exists public.telegram_logins (
  token text primary key,
  created_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending', 'confirmed')),
  tg_id bigint,
  tg_name text,
  tg_username text,
  tz text,
  source text,
  lang text
);
alter table public.telegram_logins enable row level security;
-- no policies: only the telegram-stars function (service role) reads and writes
revoke all on public.telegram_logins from anon, authenticated;
