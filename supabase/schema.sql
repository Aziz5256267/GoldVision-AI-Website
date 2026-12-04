-- GoldVision AI account foundation (run in Supabase SQL Editor)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $ select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') $;
create policy "Users can read own profile or admins can read all" on public.profiles for select to authenticated using (auth.uid() = id or public.is_admin());
create policy "Users can update own name only" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id and role = (select p.role from public.profiles p where p.id = auth.uid()));
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), 'user');
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

-- After you create your own account, promote ONLY your account to admin:
-- update public.profiles set role = 'admin'
-- where id = (select id from auth.users where email = 'YOUR_OWNER_EMAIL');
-- Replace YOUR_OWNER_EMAIL with the exact email you registered with, then run that statement.
