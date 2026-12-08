-- THE MEMORY'S — Supabase setup
-- Jalankan seluruh file ini di Supabase Dashboard > SQL Editor.
-- Gunakan anon/public key di config.js. JANGAN gunakan service_role key di browser.

create extension if not exists pgcrypto;

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  invite_code text not null unique,
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.room_members (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 24),
  joined_at timestamptz not null default now(),
  primary key(room_id,user_id),
  unique(user_id)
);

create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null,
  title text,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.cards (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Untitled',
  design jsonb not null default '{"background":"#fffaf5","fold":"single","objects":[]}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.secret_letters (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null,
  title text not null,
  body text not null,
  unlock_at timestamptz not null,
  created_at timestamptz not null default now()
);

create or replace function public.is_room_member(check_room uuid)
returns boolean language sql stable security definer
set search_path = public
as $$ select exists(select 1 from public.room_members where room_id=check_room and user_id=auth.uid()); $$;

create or replace function public.create_private_room(p_name text,p_display_name text)
returns json language plpgsql security definer
set search_path = public
as $$
declare new_room public.rooms; new_code text;
begin
  if auth.uid() is null then raise exception 'Silakan masuk terlebih dahulu.'; end if;
  if exists(select 1 from public.room_members where user_id=auth.uid()) then raise exception 'Akun ini sudah tergabung dalam sebuah room.'; end if;
  if char_length(trim(p_name)) not between 1 and 40 then raise exception 'Nama room harus 1–40 karakter.'; end if;
  if char_length(trim(p_display_name)) not between 1 and 24 then raise exception 'Nama panggilan harus 1–24 karakter.'; end if;
  loop
    new_code := upper(substr(encode(gen_random_bytes(6),'hex'),1,8));
    exit when not exists(select 1 from public.rooms where invite_code=new_code);
  end loop;
  insert into public.rooms(name,invite_code,owner_id) values(trim(p_name),new_code,auth.uid()) returning * into new_room;
  insert into public.room_members(room_id,user_id,display_name) values(new_room.id,auth.uid(),trim(p_display_name));
  return json_build_object('room_id',new_room.id,'invite_code',new_room.invite_code);
end; $$;

create or replace function public.join_private_room(p_code text,p_display_name text)
returns json language plpgsql security definer
set search_path = public
as $$
declare target public.rooms;
begin
  if auth.uid() is null then raise exception 'Silakan masuk terlebih dahulu.'; end if;
  if exists(select 1 from public.room_members where user_id=auth.uid()) then raise exception 'Akun ini sudah tergabung dalam sebuah room.'; end if;
  if char_length(trim(p_display_name)) not between 1 and 24 then raise exception 'Nama panggilan harus 1–24 karakter.'; end if;
  select * into target from public.rooms where invite_code=upper(trim(p_code)) for update;
  if target.id is null then raise exception 'Kode room tidak ditemukan.'; end if;
  if (select count(*) from public.room_members where room_id=target.id)>=2 then raise exception 'Room ini sudah penuh.'; end if;
  insert into public.room_members(room_id,user_id,display_name) values(target.id,auth.uid(),trim(p_display_name));
  return json_build_object('room_id',target.id,'room_name',target.name);
end; $$;

alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.journal_entries enable row level security;
alter table public.cards enable row level security;
alter table public.secret_letters enable row level security;

drop policy if exists "members can read their room" on public.rooms;
create policy "members can read their room" on public.rooms for select using (public.is_room_member(id));
drop policy if exists "members can read room members" on public.room_members;
create policy "members can read room members" on public.room_members for select using (public.is_room_member(room_id));

drop policy if exists "members read journal" on public.journal_entries;
create policy "members read journal" on public.journal_entries for select using (public.is_room_member(room_id));
drop policy if exists "members create journal" on public.journal_entries;
create policy "members create journal" on public.journal_entries for insert with check (public.is_room_member(room_id) and user_id=auth.uid());
drop policy if exists "authors update journal" on public.journal_entries;
create policy "authors update journal" on public.journal_entries for update using (public.is_room_member(room_id) and user_id=auth.uid()) with check (public.is_room_member(room_id) and user_id=auth.uid());
drop policy if exists "authors delete journal" on public.journal_entries;
create policy "authors delete journal" on public.journal_entries for delete using (public.is_room_member(room_id) and user_id=auth.uid());

drop policy if exists "members read cards" on public.cards;
create policy "members read cards" on public.cards for select using (public.is_room_member(room_id));
drop policy if exists "members create cards" on public.cards;
create policy "members create cards" on public.cards for insert with check (public.is_room_member(room_id) and user_id=auth.uid());
drop policy if exists "authors update cards" on public.cards;
create policy "authors update cards" on public.cards for update using (public.is_room_member(room_id) and user_id=auth.uid()) with check (public.is_room_member(room_id) and user_id=auth.uid());
drop policy if exists "authors delete cards" on public.cards;
create policy "authors delete cards" on public.cards for delete using (public.is_room_member(room_id) and user_id=auth.uid());

-- Secret letters: room members can retrieve the row; frontend hides body until unlock time.
-- For stronger time-lock confidentiality, store encrypted letter bodies and release keys separately.
drop policy if exists "members read letters" on public.secret_letters;
create policy "members read letters" on public.secret_letters for select using (public.is_room_member(room_id));
drop policy if exists "members create letters" on public.secret_letters;
create policy "members create letters" on public.secret_letters for insert with check (public.is_room_member(room_id) and user_id=auth.uid());

-- Private image bucket. Public URLs are used for simple image display in this starter.
insert into storage.buckets(id,name,public) values('memory-assets','memory-assets',true)
on conflict(id) do nothing;
drop policy if exists "room members upload memory assets" on storage.objects;
create policy "room members upload memory assets" on storage.objects for insert to authenticated
with check (bucket_id='memory-assets' and (storage.foldername(name))[1] in (select room_id::text from public.room_members where user_id=auth.uid()));
drop policy if exists "public can view memory assets" on storage.objects;
create policy "public can view memory assets" on storage.objects for select using (bucket_id='memory-assets');

grant execute on function public.create_private_room(text,text) to authenticated;
grant execute on function public.join_private_room(text,text) to authenticated;
grant execute on function public.is_room_member(uuid) to authenticated;
