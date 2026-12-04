# GoldVision AI — Supabase connection

The Supabase project is already created and connected to the website source.

- Project: GoldVision-AI
- Region: EU Central (Frankfurt)
- Project URL: https://tlkdlcrjycsggufioitf
- Frontend uses the project's publishable key (safe for browser use with RLS enabled).
- Never place a Supabase service_role or secret key in website or Android client code.

## Implemented
- `auth.html`: email/password signup and login
- `dashboard.html`: protected user dashboard
- `admin.html`: protected owner page and account list
- `profiles`: user profile and role table
- New accounts receive the `user` role through a database trigger.
- `market_candles` and `analysis_signals` tables are ready for a future verified data/analysis service.
- Row Level Security is enabled on all three public tables. Client access to market data/signals is read-only.

## Finish owner setup
1. Open the website's `auth.html` page and create your account using your own email.
2. Confirm your email if Supabase asks you to.
3. Tell the project maintainer the exact email you registered with, or run this SQL yourself in Supabase SQL Editor (replace the email):
   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = 'YOUR_OWNER_EMAIL');
   ```
4. Log in again. The site will route the owner account to `admin.html`.

## Important status
Authentication source files have been connected to this Supabase project. Live XAUUSD candles, analysis engine, broker integration, and Android APK are not yet connected or built. The empty market tables do not contain live prices or trading recommendations.
