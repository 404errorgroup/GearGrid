-- Kullanıcı yalnız kendi profil satırını ekleyebilir.
create policy profiles_insert_own on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));
