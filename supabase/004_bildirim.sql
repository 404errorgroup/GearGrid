-- Uzaktan (push) hava bildirimi: cihaz kayıtları ve gezi tahmin durumu.
create table if not exists public.device_tokens (
  token text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  weather boolean not null default true,
  updated_at timestamptz not null default now()
);
create table if not exists public.trip_forecasts (
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id text not null,
  start_date date not null, end_date date not null,
  summary jsonb not null,
  primary key (user_id, client_id)
);
alter table public.device_tokens enable row level security;  -- politika yok: yalnızca aşağıdaki fonksiyonlar ve sunucu erişir
alter table public.trip_forecasts enable row level security;

create or replace function public.register_device(p_token text, p_weather boolean) returns void
language sql security definer set search_path = '' as $$
  insert into public.device_tokens (token, user_id, weather) values (p_token, auth.uid(), p_weather)
  on conflict (token) do update set user_id = auth.uid(), weather = p_weather, updated_at = now();
$$;
create or replace function public.unregister_device(p_token text) returns void
language sql security definer set search_path = '' as $$
  delete from public.device_tokens where token = p_token and user_id = auth.uid();
$$;
revoke all on function public.register_device(text, boolean), public.unregister_device(text) from public, anon, authenticated;
grant execute on function public.register_device(text, boolean), public.unregister_device(text) to authenticated;

-- Her 3 saatte bir fonksiyonu çağırır. BURAYA_SIFRE yerine Edge Function'a koyacağın CRON_KEY değerini yaz.
create extension if not exists pg_net;
select cron.schedule('geargrid-hava-bildirimi', '0 */3 * * *', $$
  select net.http_post(
    url := 'https://jdevfpwpgbkkjuzpfbws.supabase.co/functions/v1/hava-bildirimi',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', 'BURAYA_SIFRE'),
    body := '{}'::jsonb);
$$);

-- Edge Function (service_role) yetkileri
grant select, insert, update, delete on public.device_tokens, public.trip_forecasts to service_role;
