# GoldVision AI authentication setup

The website now has an account page at `auth.html`, plus a Supabase database schema.

## Required one-time setup
1. Create a Supabase project at https://supabase.com/.
2. In Project Settings → API, copy the Project URL and anon/public key.
3. In `auth.html`, replace `YOUR_SUPABASE_PROJECT_URL` and `YOUR_SUPABASE_ANON_KEY` with those values. Never use the service_role key in browser code.
4. Open the Supabase SQL Editor and run all of `supabase/schema.sql`.
5. Open the website's Create account page and register using your own email first.
6. In Supabase SQL Editor, run the final admin-promotion statement in schema.sql after replacing YOUR_OWNER_EMAIL with your registered email.
7. Create `dashboard.html` and `admin.html` as protected application pages before opening the service to the public. Authentication alone does not create those dashboards.

## Important
Until steps 1–6 are completed, the login and registration UI intentionally reports that setup is required. Do not publish fake credentials or hard-code an admin password. The database creates every new account with the `user` role; only the owner should run the admin-promotion SQL.
