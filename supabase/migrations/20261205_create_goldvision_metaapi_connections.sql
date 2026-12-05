create table if not exists public.goldvision_broker_connections (
  user_id uuid primary key references auth.users(id) on delete cascade,
  provider text not null default 'metaapi',
  metaapi_account_id text not null unique,
  server text not null,
  login_masked text not null,
  account_mode text not null default 'demo' check (account_mode = 'demo'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.goldvision_broker_connections enable row level security;
revoke all on public.goldvision_broker_connections from anon, authenticated;
grant select on public.goldvision_broker_connections to authenticated;
drop policy if exists "Users can read own GoldVision broker connection" on public.goldvision_broker_connections;
create policy "Users can read own GoldVision broker connection"
on public.goldvision_broker_connections for select to authenticated
using (auth.uid() = user_id);
