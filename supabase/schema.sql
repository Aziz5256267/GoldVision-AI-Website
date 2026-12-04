-- GoldVision AI database schema
-- Already applied to the GoldVision-AI Supabase project.
-- Safe to re-run: objects are created conditionally and policies are replaced.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  );
$$;
revoke all on function private.is_admin() from public;
grant execute on function private.is_admin() to authenticated;

drop policy if exists "Users and admins can read profiles" on public.profiles;
create policy "Users and admins can read profiles"
on public.profiles for select to authenticated
using ((select auth.uid()) = id or (select private.is_admin()));

drop policy if exists "Users can update own profile name" on public.profiles;
create policy "Users can update own profile name"
on public.profiles for update to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;

create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function private.handle_new_user();

create table if not exists public.market_candles (
  id bigint generated always as identity primary key,
  symbol text not null,
  timeframe text not null,
  candle_time timestamptz not null,
  open numeric(20,8) not null,
  high numeric(20,8) not null,
  low numeric(20,8) not null,
  close numeric(20,8) not null,
  volume numeric(24,8),
  source text not null default 'provider',
  created_at timestamptz not null default now(),
  unique (symbol, timeframe, candle_time),
  check (high >= low),
  check (high >= open and high >= close),
  check (low <= open and low <= close)
);
alter table public.market_candles enable row level security;
drop policy if exists "Market candles are readable" on public.market_candles;
create policy "Market candles are readable"
on public.market_candles for select to anon, authenticated using (true);
grant select on public.market_candles to anon, authenticated;

create table if not exists public.analysis_signals (
  id bigint generated always as identity primary key,
  symbol text not null default 'XAUUSD',
  timeframe text not null,
  direction text not null check (direction in ('BUY', 'SELL', 'WAIT')),
  confidence numeric(5,2) not null check (confidence >= 0 and confidence <= 100),
  rationale text,
  generated_at timestamptz not null default now(),
  expires_at timestamptz,
  status text not null default 'active' check (status in ('active', 'expired', 'cancelled'))
);
alter table public.analysis_signals enable row level security;
drop policy if exists "Active signals are readable" on public.analysis_signals;
create policy "Active signals are readable"
on public.analysis_signals for select to anon, authenticated
using (status = 'active' and (expires_at is null or expires_at > now()));
grant select on public.analysis_signals to anon, authenticated;

create index if not exists market_candles_symbol_time_idx
on public.market_candles (symbol, timeframe, candle_time desc);
create index if not exists analysis_signals_symbol_generated_idx
on public.analysis_signals (symbol, generated_at desc);

-- After registering your owner account, run this with your exact email:
-- update public.profiles set role = 'admin'
-- where id = (select id from auth.users where email = 'YOUR_OWNER_EMAIL');
