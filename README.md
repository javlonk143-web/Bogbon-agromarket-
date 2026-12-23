# Bogbon Agromarket

Static storefront and account dashboard for Bogbon Agromarket, with Vercel API routes and Supabase data.

## Supabase setup

Run `supabase/migrations/20261223000000_order_telegram_notification.sql` in the Supabase SQL Editor before deploying these changes. It adds Telegram delivery tracking, enables product change events for Realtime, and creates the server-only rate-limit table and function used by the plant diagnosis API.

Catalog sections use product fields managed in the admin dashboard:

- **Tavsiya etilganlar** uses `is_featured`.
- **Yangi** uses `is_new`.
- **Aksiyalar** uses a `discount_price` lower than the regular price.

## Environment variables

Set the project’s existing Supabase and Telegram values in the Vercel project settings. Server routes need `SUPABASE_URL` (or `NEXT_PUBLIC_SUPABASE_URL`), `SUPABASE_SERVICE_ROLE_KEY`, `TELEGRAM_BOT_TOKEN`, and `TELEGRAM_CHAT_ID`. Browser code needs `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or the equivalent values already used by this project). Never commit service role keys or bot tokens.

The order flow requires a signed-in account. It writes the order with the current Supabase user ID, then sends the saved order to Telegram from the server. Telegram delivery requires the migration and server environment variables above.
