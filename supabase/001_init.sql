-- GearGrid temel şema: profiles, trips, RLS, tetikleyiciler.
-- Canlı veritabanından dışa aktarıldı. YALNIZCA yeni (boş) bir projede çalıştırın.

create table if not exists public.profiles (
  id uuid not null,
  display_name text,
  blood_type text,
  blood_updated_at timestamptz,
  conditions text[] not null default '{}'::text[],
  no_health_issues boolean not null default false,
  health_consent_at timestamptz,
  notify_trips boolean not null default true,
  notify_weather boolean not null default true,
  gcal_calendar_id text,
  gcal_last_sync timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_pkey primary key (id),
  constraint profiles_id_fkey foreign key (id) references auth.users(id) on delete cascade,
  constraint profiles_blood_type_check check (blood_type in ('A Rh+','A Rh-','B Rh+','B Rh-','AB Rh+','AB Rh-','0 Rh+','0 Rh-')),
  constraint profiles_conditions_check check (cardinality(conditions) <= 30),
  constraint health_requires_consent check (health_consent_at is not null or (blood_type is null and cardinality(conditions) = 0))
);

create table if not exists public.trips (
  id uuid not null default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  client_id text,
  name text not null,
  place text not null,
  label text,
  lat double precision,
  lon double precision,
  elev double precision,
  admin1 text,
  sport_id text not null,
  start_date date not null,
  end_date date not null,
  packed jsonb not null default '{}'::jsonb,
  extras jsonb not null default '[]'::jsonb,
  sights jsonb not null default '[]'::jsonb,
  gcal_event_id text,
  gcal_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trips_pkey primary key (id),
  constraint trips_user_id_fkey foreign key (user_id) references auth.users(id) on delete cascade,
  constraint trips_client_unique unique (user_id, client_id),
  constraint trips_dates_ok check (end_date >= start_date)
);

create index if not exists trips_user_start_idx on public.trips (user_id, start_date);

alter table public.profiles enable row level security;
alter table public.trips enable row level security;

-- Yeni kullanıcıya otomatik profil satırı
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'));
  return new;
end;
$$;

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path to '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
create or replace trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create or replace trigger trips_updated_at before update on public.trips
  for each row execute function public.set_updated_at();

create policy profiles_select_own on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy trips_select_own on public.trips for select to authenticated
  using (user_id = (select auth.uid()));
create policy trips_insert_own on public.trips for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy trips_update_own on public.trips for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy trips_delete_own on public.trips for delete to authenticated
  using (user_id = (select auth.uid()));

-- Supabase yeni tablolara otomatik yetki vermeyebilir
grant select, insert, update, delete on public.trips to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select on public.trips to service_role;
