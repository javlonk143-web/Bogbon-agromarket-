-- Prevent repeated Telegram notifications for the same customer order.
alter table public.orders
  add column if not exists telegram_notified_at timestamptz,
  add column if not exists telegram_notification_claimed_at timestamptz;

comment on column public.orders.telegram_notified_at is
  'Set by the server after the order notification is delivered to Telegram.';
comment on column public.orders.telegram_notification_claimed_at is
  'Temporary claim to prevent duplicate Telegram sends; stale claims can be retried.';

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1
       from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'products'
     ) then
    execute 'alter publication supabase_realtime add table public.products';
  end if;
end;
$$;

create table if not exists public.api_rate_limits (
  rate_key text primary key,
  window_started_at timestamptz not null,
  request_count integer not null default 0
);

alter table public.api_rate_limits enable row level security;
revoke all on table public.api_rate_limits from public, anon, authenticated;
grant all on table public.api_rate_limits to service_role;

create or replace function public.consume_api_rate_limit(
  p_rate_key text,
  p_limit integer,
  p_window_seconds integer
)
returns table(allowed boolean, retry_after integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_started_at timestamptz;
  v_count integer;
begin
  if p_rate_key is null or length(p_rate_key) > 160
     or p_limit < 1 or p_limit > 100
     or p_window_seconds < 1 or p_window_seconds > 3600 then
    raise exception 'Invalid rate limit parameters';
  end if;

  insert into public.api_rate_limits (rate_key, window_started_at, request_count)
  values (p_rate_key, v_now, 1)
  on conflict (rate_key) do update set
    window_started_at = case
      when public.api_rate_limits.window_started_at <= v_now - make_interval(secs => p_window_seconds)
        then v_now
      else public.api_rate_limits.window_started_at
    end,
    request_count = case
      when public.api_rate_limits.window_started_at <= v_now - make_interval(secs => p_window_seconds)
        then 1
      else public.api_rate_limits.request_count + 1
    end
  returning window_started_at, request_count into v_started_at, v_count;

  return query
    select
      v_count <= p_limit,
      case
        when v_count <= p_limit then 0
        else greatest(1, ceil(extract(epoch from (v_started_at + make_interval(secs => p_window_seconds) - v_now)))::integer)
      end;
end;
$$;

revoke all on function public.consume_api_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_api_rate_limit(text, integer, integer) to service_role;
