-- Quasselfuchs – Supabase einrichten
-- Im Supabase-Dashboard: SQL Editor → New query → alles einfügen → Run

create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  username    text,
  avatar      int  default 0,
  data        jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);

-- Jeder darf nur sein eigenes Profil sehen und ändern
alter table public.profiles enable row level security;

drop policy if exists "Eigenes Profil lesen"   on public.profiles;
drop policy if exists "Eigenes Profil anlegen" on public.profiles;
drop policy if exists "Eigenes Profil ändern"  on public.profiles;

create policy "Eigenes Profil lesen"   on public.profiles for select using ((select auth.uid()) = id);
create policy "Eigenes Profil anlegen" on public.profiles for insert with check ((select auth.uid()) = id);
create policy "Eigenes Profil ändern"  on public.profiles for update using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

grant select, insert, update on public.profiles to authenticated;
