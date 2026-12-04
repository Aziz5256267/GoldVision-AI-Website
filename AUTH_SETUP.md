# GoldVision AI authentication setup

The website now includes:
- `auth.html`: login and account registration
- `dashboard.html`: protected user landing page
- `admin.html`: protected owner panel with registered-account list
- `supabase/schema.sql`: profiles table, user defaults and admin-only read policy

## One-time owner setup
1. Create a Supabase project at https://supabase.com/.
2. In Project Settings → API, copy the Project URL and anon/public key.
3. In each of `auth.html`, `dashboard.html`, and `admin.html`, replace `YOUR_SUPABASE_PROJECT_URL` and `YOUR_SUPABASE_ANON_KEY` with the same values. Never use the service_role key in browser code.
4. Open Supabase SQL Editor and run all of `supabase/schema.sql`.
5. Open your website's `auth.html`, choose Create account, and register your own email first.
6. In Supabase SQL Editor, run the final admin-promotion statement in schema.sql after replacing YOUR_OWNER_EMAIL with your exact registered email.
7. Users can then create their own accounts. New accounts receive the `user` role automatically; only the owner-promoted account has admin role.

## Important
The code is committed, but authentication will not work until you complete steps 1–6 and add your Supabase project values to all three pages. Do not publish fake credentials or hard-code an admin password. The admin panel can list accounts only after the SQL schema and owner promotion are complete.
