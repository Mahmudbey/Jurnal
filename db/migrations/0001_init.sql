-- Jurnallar atlasi — Supabase schema (Postgres + Auth + Storage + Realtime)
-- Apply: Supabase Dashboard → SQL Editor → run this file, or `supabase db push`.
-- Public data (journals, patches, decisions, sync_meta) is readable by anyone.
-- Only the service role (GitHub Actions) and admins write it. User data is private (RLS).

create extension if not exists pg_trgm;
create extension if not exists unaccent;

-- ───────────── public reference data ─────────────
create table if not exists public.journals (
  id          text primary key,
  n           text not null,              -- title
  t           text not null check (t in ('M','R','X','I')), -- national / CIS / foreign (OAK) / international
  co          text,                       -- country
  rg          text,                       -- region code
  st          text,                       -- a = active on OAK list, r = removed, i = international
  ip          text,                       -- ISSN print
  ie          text,                       -- ISSN online
  q           text,                       -- SJR quartile
  codes       text[] not null default '{}', -- OAK field codes (2-digit)
  warned      boolean not null default false,
  data        jsonb not null,             -- full record as in data/jurnal_data.json
  version     text,
  updated_at  timestamptz not null default now(),
  search      tsvector generated always as (
                to_tsvector('simple', coalesce(n,'') || ' ' || coalesce(ip,'') || ' ' || coalesce(ie,'') || ' ' || coalesce(data->>'ne','') || ' ' || coalesce(data->>'pub',''))
              ) stored
);
create index if not exists journals_search_idx on public.journals using gin (search);
create index if not exists journals_n_trgm on public.journals using gin (n gin_trgm_ops);
create index if not exists journals_issn_idx on public.journals (ip, ie);
create index if not exists journals_codes_idx on public.journals using gin (codes);
create index if not exists journals_t_idx on public.journals (t, st);

create table if not exists public.patches (
  id         text primary key,             -- journal id, or new-<slug>
  op         text not null check (op in ('add','update','remove')),
  date       date,
  decision   text,
  note       text,
  src        text,
  fields     jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists public.decisions (
  no        text primary key,              -- '384', 'D2026-06-10'
  date      date,
  url       text,
  data      jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.sync_meta (
  id   text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- ───────────── users ─────────────
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  display_name  text,
  organization  text,
  orcid         text check (orcid is null or orcid ~ '^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$'),
  role          text not null default 'user' check (role in ('user','editor','admin')),
  created_at    timestamptz not null default now()
);

create table if not exists public.favorites (
  user_id    uuid not null references auth.users(id) on delete cascade,
  journal_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, journal_id)
);

create table if not exists public.checks (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  title        text,
  field        text,
  check_date   date,
  input        text not null check (length(input) <= 100000),
  result       jsonb not null default '[]',
  data_version text,
  created_at   timestamptz not null default now()
);
create index if not exists checks_user_idx on public.checks (user_id, created_at desc);

create table if not exists public.user_files (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  path       text not null unique,
  name       text not null,
  size       bigint,
  mime       text,
  created_at timestamptz not null default now()
);
create index if not exists user_files_user_idx on public.user_files (user_id, created_at desc);

create table if not exists public.reports (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  journal_id text not null,
  field      text,
  message    text not null check (length(message) between 10 and 5000),
  status     text not null default 'open' check (status in ('open','accepted','rejected','done')),
  editor_note text,
  created_at timestamptz not null default now()
);

-- helper: is the caller an editor/admin?
create or replace function public.is_editor() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('editor','admin'));
$$;

create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid();
$$;

-- create a profile row on sign-up
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name) values (new.id, split_part(new.email, '@', 1))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────── row level security ─────────────
alter table public.journals   enable row level security;
alter table public.patches    enable row level security;
alter table public.decisions  enable row level security;
alter table public.sync_meta  enable row level security;
alter table public.profiles   enable row level security;
alter table public.favorites  enable row level security;
alter table public.checks     enable row level security;
alter table public.user_files enable row level security;
alter table public.reports    enable row level security;

-- public read
drop policy if exists "read journals" on public.journals;   create policy "read journals"  on public.journals  for select using (true);
drop policy if exists "read patches" on public.patches;     create policy "read patches"   on public.patches   for select using (true);
drop policy if exists "read decisions" on public.decisions; create policy "read decisions" on public.decisions for select using (true);
drop policy if exists "read meta" on public.sync_meta;      create policy "read meta"      on public.sync_meta for select using (true);
-- editors may curate patches (service role bypasses RLS anyway)
drop policy if exists "editors write patches" on public.patches;
create policy "editors write patches" on public.patches for all using (public.is_editor()) with check (public.is_editor());

-- profiles: own row; role can only be changed by service role / SQL
drop policy if exists "own profile read" on public.profiles;
create policy "own profile read" on public.profiles for select using (id = auth.uid() or public.is_editor());
drop policy if exists "own profile insert" on public.profiles;
create policy "own profile insert" on public.profiles for insert with check (id = auth.uid() and role = 'user');
drop policy if exists "own profile update" on public.profiles;
create policy "own profile update" on public.profiles for update using (id = auth.uid())
  with check (id = auth.uid() and role = public.my_role());

-- favourites / checks / files: owner only
drop policy if exists "own favorites" on public.favorites;
create policy "own favorites" on public.favorites for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "own checks" on public.checks;
create policy "own checks" on public.checks for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "own files" on public.user_files;
create policy "own files" on public.user_files for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- reports: authors insert/read their own; editors read and update all
drop policy if exists "report insert" on public.reports;
create policy "report insert" on public.reports for insert with check (user_id = auth.uid() and status = 'open');
drop policy if exists "report read" on public.reports;
create policy "report read" on public.reports for select using (user_id = auth.uid() or public.is_editor());
drop policy if exists "report triage" on public.reports;
create policy "report triage" on public.reports for update using (public.is_editor()) with check (public.is_editor());

-- ───────────── storage: private per-user files ─────────────
insert into storage.buckets (id, name, public, file_size_limit)
values ('user-files', 'user-files', false, 20971520)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

drop policy if exists "user files read" on storage.objects;
create policy "user files read" on storage.objects for select
  using (bucket_id = 'user-files' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "user files insert" on storage.objects;
create policy "user files insert" on storage.objects for insert
  with check (bucket_id = 'user-files' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "user files delete" on storage.objects;
create policy "user files delete" on storage.objects for delete
  using (bucket_id = 'user-files' and (storage.foldername(name))[1] = auth.uid()::text);

-- ───────────── realtime: push data changes to open pages ─────────────
do $$ begin
  begin alter publication supabase_realtime add table public.patches;   exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.sync_meta; exception when duplicate_object then null; end;
end $$;

-- ───────────── API helpers (PostgREST RPC) ─────────────
-- /rest/v1/rpc/search_journals  body: {"query":"...", "field":"05", "only_oak":true, "max_rows":50}
drop function if exists public.search_journals(text, text, boolean, int);
create or replace function public.search_journals(query text default '', field text default null, only_oak boolean default false, max_rows int default 50)
returns setof public.journals language sql stable as $$
  select * from public.journals j
  where (search_journals.query = ''
         or j.search @@ plainto_tsquery('simple', search_journals.query)
         or j.n ilike '%' || search_journals.query || '%'
         or j.ip = upper(search_journals.query) or j.ie = upper(search_journals.query))
    and (search_journals.field is null or search_journals.field = any(j.codes))
    and (not search_journals.only_oak or j.t in ('M','R','X'))
  order by (j.t in ('M','R','X')) desc, similarity(j.n, search_journals.query) desc
  limit least(greatest(search_journals.max_rows, 1), 500);
$$;
