-- ============================================================
-- 0036: paying with Telegram Stars (XTR) through the EngLean bot.
--
-- Flow: the site asks the `telegram-stars` function for an invoice (the signed-in user and a product);
-- the function writes a star_orders row and returns a t.me invoice link whose payload is the order id.
-- The person pays in Telegram; the bot's webhook (same function) checks the order on pre_checkout_query
-- and on successful_payment calls stars_fulfill(), which credits coins and/or the subscription.
--
-- Monthly plans are Telegram Star subscriptions (renewed by Telegram every 30 days): each renewal is
-- another successful_payment with the same payload, so one order has many star_payments.
-- Cancelling happens in Telegram; the plan then simply runs out at current_period_end.
-- ============================================================

alter table public.store_products add column if not exists stars int check (stars > 0);
update public.store_products set stars = v.stars
from (values ('coins_1000', 250), ('coins_2500', 500), ('coins_6000', 1000),
             ('plus_month', 350), ('plus_year', 2500), ('family_month', 600)) as v(code, stars)
where public.store_products.code = v.code;

alter table public.subscriptions drop constraint if exists subscriptions_source_check;
alter table public.subscriptions add constraint subscriptions_source_check
  check (source in ('manual', 'paddle', 'telegram'));

create table if not exists public.star_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_code text not null references public.store_products(code),
  stars int not null check (stars > 0),
  recurring boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'paid')),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index if not exists idx_star_orders_user on public.star_orders(user_id, created_at desc);

create table if not exists public.star_payments (
  charge_id text primary key,                 -- telegram_payment_charge_id (needed for refunds)
  order_id uuid not null references public.star_orders(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  telegram_user_id bigint not null,
  stars int not null,
  is_recurring boolean not null default false,
  is_first_recurring boolean not null default false,
  subscription_expires_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_star_payments_user on public.star_payments(user_id, created_at desc);

alter table public.star_orders enable row level security;
alter table public.star_payments enable row level security;
drop policy if exists so_select on public.star_orders;
create policy so_select on public.star_orders for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists spay_select on public.star_payments;
create policy spay_select on public.star_payments for select using (user_id = auth.uid() or public.is_admin());
-- no write policies: only the telegram-stars function (service role) writes
revoke insert, update, delete, truncate on public.star_orders, public.star_payments from anon, authenticated;

-- Credits one Telegram payment. Idempotent by charge id: Telegram may deliver an update twice.
create or replace function public.stars_fulfill(p_order uuid, p_charge text, p_tg_user bigint, p_stars int,
                                                p_recurring boolean, p_first boolean, p_expires timestamptz)
returns text language plpgsql security definer set search_path = public as $$
declare
  o public.star_orders;
  p public.store_products;
  v_end timestamptz;
begin
  select * into o from public.star_orders where id = p_order for update;
  if o.id is null then raise exception 'unknown order %', p_order; end if;
  select * into p from public.store_products where code = o.product_code;

  insert into public.star_payments (charge_id, order_id, user_id, telegram_user_id, stars, is_recurring, is_first_recurring, subscription_expires_at)
  values (p_charge, o.id, o.user_id, p_tg_user, p_stars, p_recurring, p_first, p_expires)
  on conflict (charge_id) do nothing;
  if not found then return 'duplicate'; end if;

  update public.star_orders set status = 'paid', paid_at = coalesce(paid_at, now()) where id = o.id;

  if p.coins > 0 then
    perform public.coins_add(o.user_id, p.coins, case when p.kind = 'coins' then 'purchase' else 'subscription' end,
                             'purchased', 'stars:' || p_charge, o.id,
                             jsonb_build_object('product', p.code, 'stars', p_stars));
  end if;

  if p.kind = 'subscription' then
    if p_expires is not null then
      v_end := p_expires;                                        -- Telegram subscription: its own period end
    else
      select greatest(now(), coalesce(max(current_period_end), now())) into v_end
      from public.subscriptions where user_id = o.user_id and status in ('active', 'canceled');
      v_end := v_end + case when p.interval = 'year' then interval '1 year' else interval '30 days' end;
    end if;
    insert into public.subscriptions (user_id, plan, status, current_period_end, source, external_id)
    values (o.user_id, p.data->>'plan', 'active', v_end, 'telegram', 'tg:' || o.id)
    on conflict (user_id) do update
      set plan = excluded.plan, status = 'active', source = 'telegram', external_id = excluded.external_id,
          current_period_end = greatest(public.subscriptions.current_period_end, excluded.current_period_end),
          updated_at = now();
  end if;
  return 'ok';
end $$;
revoke all on function public.stars_fulfill(uuid, text, bigint, int, boolean, boolean, timestamptz) from public, anon, authenticated;
