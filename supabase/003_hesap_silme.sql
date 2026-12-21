-- Unutulma hakkı: silme isteği, 7 gün içinde tekrar giriş yapılmazsa hesap silinir.
create extension if not exists pg_cron;

create table if not exists public.deletion_requests (
  user_id uuid primary key references auth.users(id) on delete cascade,
  requested_at timestamptz not null default now()
);
alter table public.deletion_requests enable row level security; -- politika yok: yalnızca aşağıdaki fonksiyonlar erişir

create or replace function public.request_account_deletion() returns void
language sql security definer set search_path = '' as $$
  insert into public.deletion_requests (user_id) values (auth.uid())
  on conflict (user_id) do update set requested_at = now();
$$;

-- Yalnızca istekten SONRA yeniden giriş yapıldıysa iptal eder.
create or replace function public.cancel_account_deletion() returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.deletion_requests d using auth.users u
  where d.user_id = auth.uid() and u.id = d.user_id and u.last_sign_in_at > d.requested_at;
  return found;
end $$;

create or replace function public.purge_deleted_accounts() returns void
language plpgsql security definer set search_path = '' as $$
declare ids uuid[];
begin
  select coalesce(array_agg(u.id), '{}') into ids
  from public.deletion_requests d join auth.users u on u.id = d.user_id
  where d.requested_at < now() - interval '7 days'
    and (u.last_sign_in_at is null or u.last_sign_in_at <= d.requested_at);
  delete from public.trips where user_id = any(ids);
  delete from public.profiles where id = any(ids);
  delete from auth.users where id = any(ids);
end $$;

revoke all on function public.request_account_deletion(), public.cancel_account_deletion(), public.purge_deleted_accounts() from public, anon, authenticated;
grant execute on function public.request_account_deletion(), public.cancel_account_deletion() to authenticated;

select cron.schedule('geargrid-hesap-silme', '0 * * * *', 'select public.purge_deleted_accounts()');
