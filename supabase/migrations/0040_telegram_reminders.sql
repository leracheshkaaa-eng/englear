-- ============================================================
-- 0040: daily reminders from the EngLean Telegram bot.
--
-- Linking: the site asks the `telegram-stars` function for a link (action 'link'); the function stores a
-- one-time token here and returns t.me/<bot>?start=<token>. When the person presses Start, the bot gets
-- "/start <token>" and saves the chat id. Only the function (service role) writes chat ids and tokens;
-- the learner may switch reminders on/off and pick the hour from the site.
--
-- Sending: pg_cron calls the function every hour (?remind=1). The function writes to everyone whose local
-- hour is remind_hour, who has not learned yet today and was not reminded today. That check makes extra
-- calls harmless, so the cron call needs no secret. After 5 ignored reminders in a row the bot says
-- goodbye and stops (remind = false) until the person turns it back on.
-- ============================================================

create table if not exists public.telegram_links (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  chat_id bigint unique,
  tg_username text,
  link_token text unique,
  token_created_at timestamptz,
  linked_at timestamptz,
  remind boolean not null default true,
  remind_hour smallint not null default 19 check (remind_hour between 0 and 23),
  tz text not null default 'Europe/Kyiv',
  last_reminded_on date,
  ignored smallint not null default 0
);

alter table public.telegram_links enable row level security;
drop policy if exists tl_select on public.telegram_links;
create policy tl_select on public.telegram_links for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists tl_update on public.telegram_links;
create policy tl_update on public.telegram_links for update using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke insert, update, delete, truncate on public.telegram_links from anon, authenticated;
-- the learner may change only these two
grant update (remind, remind_hour) on public.telegram_links to authenticated;

-- hourly call of the bot function
create extension if not exists pg_net;
create extension if not exists pg_cron;

select cron.unschedule('telegram-reminders') where exists (select 1 from cron.job where jobname = 'telegram-reminders');
select cron.schedule(
  'telegram-reminders',
  '0 * * * *',
  $$ select net.http_post(
       url := 'https://glmgczyiwmxquftztkdd.supabase.co/functions/v1/telegram-stars?remind=1',
       headers := '{"Content-Type": "application/json"}'::jsonb,
       body := '{}'::jsonb
     ) $$
);
