-- Stripe is an independent source of verified access. Never write Apple orders or usage.
set local lock_timeout='3s';
create table public.aitalk_stripe_customers(
  customer_id text primary key check(customer_id ~ '^cus_[a-zA-Z0-9]+$'),
  owner_id uuid references public.profile(user_id) on delete set null,
  live boolean not null,
  revision integer not null default 0,
  checkout_until timestamptz not null default '-infinity',
  subscription_id text,
  plan_months smallint check(plan_months in (1,6,12)),
  paid_until bigint check(paid_until between 1000000000000 and 9999999999999),
  cancel_pending boolean not null default false,
  updated_at timestamptz not null default now(),
  unique(owner_id,live),
  check(paid_until is null or (plan_months is not null and subscription_id is not null))
);
alter table public.aitalk_stripe_customers enable row level security;
revoke all on public.aitalk_stripe_customers from public,anon,authenticated,service_role;
grant select,insert on public.aitalk_stripe_customers to service_role;
grant update(revision,checkout_until,subscription_id,plan_months,paid_until,cancel_pending,updated_at) on public.aitalk_stripe_customers to service_role;

-- Keep the existing verified Apple logic and iOS product identifiers. A historical
-- or sandbox Stripe payment cannot grant access; an Apple entitlement wins ties.
create function aitalk_private.combined_aitalk_membership()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  membership jsonb := aitalk_private.my_aitalk_membership();
  web public.aitalk_stripe_customers%rowtype;
begin
  select * into web from public.aitalk_stripe_customers where owner_id=auth.uid() and live;
  if not found then return membership; end if;
  membership := membership || jsonb_build_object('web_customer',true);
  if web.paid_until is not null and web.paid_until > (membership->>'checked_ms')::bigint
    and membership->>'status' is distinct from 'active' then
    return membership || jsonb_build_object(
      'status','active','provider','stripe','expires_ms',web.paid_until,
      'cancel_pending',web.cancel_pending,'revoked_purchase_ms',null,
      'product',case web.plan_months when 1 then 'aitalk_pro_month' when 6 then 'aitalk_pro_6_month' when 12 then 'aitalk_pro_1_year' end);
  end if;
  return membership;
end $$;
revoke all on function aitalk_private.combined_aitalk_membership() from public,anon;
grant execute on function aitalk_private.combined_aitalk_membership() to authenticated;
create or replace function public.my_aitalk_membership()
returns jsonb language sql stable security invoker set search_path='' as $$
  select aitalk_private.combined_aitalk_membership()
$$;
revoke all on function public.my_aitalk_membership() from public,anon;
grant execute on function public.my_aitalk_membership() to authenticated;
notify pgrst,'reload schema';
