-- Planes: estado de la suscripción de cada cuenta.
-- La escribe SOLO el webhook de Stripe (service role). Cada persona puede leer la suya.
-- La prueba de 14 días no se guarda aquí: se calcula en la app (lib/plans.ts).

create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'pro', 'business')),
  status text not null default 'active'
    check (status in ('active', 'trialing', 'past_due', 'canceled', 'incomplete', 'unpaid')),
  "interval" text check ("interval" in ('month', 'year')),
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  founder boolean not null default false,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.subscriptions enable row level security;

drop policy if exists "subscriptions_select_own" on public.subscriptions;
create policy "subscriptions_select_own" on public.subscriptions
  for select to authenticated
  using ((select auth.uid()) = user_id);
-- Sin políticas de insert/update/delete: nadie desde la app puede cambiar su plan.

-- Lugares de precio fundador que quedan (de 50). Pública para la landing y la pantalla de planes.
create or replace function public.founder_spots_left()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select greatest(0, 50 - count(*)::integer)
  from public.subscriptions
  where founder = true;
$$;

revoke all on function public.founder_spots_left() from public;
grant execute on function public.founder_spots_left() to anon, authenticated;
