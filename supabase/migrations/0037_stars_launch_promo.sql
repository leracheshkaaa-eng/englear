-- 0037: launch promo — every product 20% cheaper in Telegram Stars until the end of 13 Dec 2026 (Moscow time).
-- The price is fixed in star_orders when the invoice is created, so monthly subscriptions bought during
-- the promo keep renewing at the promo price (a "price for the first ones").
-- For a new promo: set stars_promo and promo_until again; when promo_until passes the normal price returns by itself.
alter table public.store_products add column if not exists stars_promo int check (stars_promo > 0);
alter table public.store_products add column if not exists promo_until timestamptz;
update public.store_products set stars_promo = round(stars * 0.8), promo_until = '2026-12-14 00:00:00+03'
where stars is not null;
