-- 0002 MVP: Telegram link, watches + notification prefs, journal events, outbox,
-- corrections with audit log, anonymous analytics, account deletion, admin bootstrap.

-- ───────────── profiles: Telegram + notification preferences ─────────────
alter table public.profiles add column if not exists telegram_id bigint unique;
alter table public.profiles add column if not exists telegram_username text;
alter table public.profiles add column if not exists tg_chat_id bigint;
alter table public.profiles add column if not exists lang text not null default 'uz' check (lang in ('uz','ru','en'));
alter table public.profiles add column if not exists notify_mode text not null default 'instant' check (notify_mode in ('instant','weekly','off'));
alter table public.profiles add column if not exists notify_events text[] not null
  default array['oak_added','oak_removed','oak_warned','scopus_discontinued','new_in_code']::text[];

-- tg_chat_id / telegram_id are set only by the server (bot / login function), never by the user
create or replace function public.profiles_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.role() = 'authenticated' then
    new.telegram_id := old.telegram_id;
    new.telegram_username := old.telegram_username;
    new.tg_chat_id := old.tg_chat_id;
    new.role := old.role;
  end if;
  return new;
end $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles for each row execute function public.profiles_guard();

-- boot-strap admin: the operator's e-mail becomes admin on sign-up (and now, if it already exists)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, role)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)),
          case when lower(new.email) = 'bmahmudbey@gmail.com' then 'admin' else 'user' end)
  on conflict (id) do nothing;
  return new;
end $$;
update public.profiles p set role = 'admin' from auth.users u
 where u.id = p.id and lower(u.email) = 'bmahmudbey@gmail.com' and p.role <> 'admin';

-- ───────────── watches (what each user follows) ─────────────
create table if not exists public.watches (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  kind       text not null check (kind in ('journal','code')),
  ref        text not null check (length(ref) between 2 and 64),   -- journal id or 2-digit / 8-char field code
  created_at timestamptz not null default now(),
  unique (user_id, kind, ref)
);
create index if not exists watches_ref_idx on public.watches (kind, ref);
alter table public.watches enable row level security;
drop policy if exists "own watches" on public.watches;
create policy "own watches" on public.watches for all using (user_id = auth.uid()) with check (user_id = auth.uid());
-- at most 500 watches per user
create or replace function public.watches_limit() returns trigger language plpgsql as $$
begin
  if (select count(*) from public.watches where user_id = new.user_id) >= 500 then
    raise exception 'watch limit reached (500)';
  end if;
  return new;
end $$;
drop trigger if exists watches_limit on public.watches;
create trigger watches_limit before insert on public.watches for each row execute function public.watches_limit();

-- ───────────── journal events (produced by the weekly sync) ─────────────
create table if not exists public.journal_events (
  id         bigint generated always as identity primary key,
  journal_id text not null,
  kind       text not null check (kind in ('oak_added','oak_removed','oak_warned','scopus_discontinued','quartile_changed','apc_changed','new_in_code')),
  code       text,                     -- OAK field code concerned, when relevant
  payload    jsonb not null default '{}',
  sync_date  date not null,
  created_at timestamptz not null default now(),
  unique (journal_id, kind, code, sync_date)
);
create index if not exists journal_events_date_idx on public.journal_events (sync_date desc);
alter table public.journal_events enable row level security;
drop policy if exists "read events" on public.journal_events;
create policy "read events" on public.journal_events for select using (true);

-- ───────────── notification outbox (dedup per user/event/channel) ─────────────
create table if not exists public.notifications (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  event_id   bigint not null references public.journal_events(id) on delete cascade,
  channel    text not null default 'telegram' check (channel in ('telegram','email','web')),
  status     text not null default 'queued' check (status in ('queued','sent','failed','skipped')),
  error      text,
  sent_at    timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, event_id, channel)
);
alter table public.notifications enable row level security;
drop policy if exists "own notifications" on public.notifications;
create policy "own notifications" on public.notifications for select using (user_id = auth.uid());

-- ───────────── Telegram one-time link codes (site → bot) ─────────────
create table if not exists public.tg_link_codes (
  code       text primary key check (code ~ '^[A-Za-z0-9]{10,32}$'),
  user_id    uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null default now() + interval '15 minutes'
);
alter table public.tg_link_codes enable row level security;
drop policy if exists "own link codes" on public.tg_link_codes;
create policy "own link codes" on public.tg_link_codes for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ───────────── corrections: reports → overrides, with audit ─────────────
alter table public.reports add column if not exists current_value text;
alter table public.reports add column if not exists proposed_value text;
alter table public.reports add column if not exists source_url text check (source_url is null or source_url ~ '^https?://');
alter table public.reports add column if not exists reviewer uuid references auth.users(id);
alter table public.reports add column if not exists decided_at timestamptz;
alter table public.reports drop constraint if exists reports_message_check;
alter table public.reports add constraint reports_message_check check (length(message) between 3 and 5000);
create index if not exists reports_status_idx on public.reports (status, created_at desc);

create table if not exists public.overrides (
  id         bigint generated always as identity primary key,
  journal_id text not null,
  field      text not null check (field ~ '^[a-zA-Z][a-zA-Z0-9_]{0,15}$'),
  value      jsonb,                    -- null = clear the field
  source_url text not null check (source_url ~ '^https?://'),
  note       text,
  active     boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists overrides_active_idx on public.overrides (journal_id) where active;
alter table public.overrides enable row level security;
drop policy if exists "read overrides" on public.overrides;
create policy "read overrides" on public.overrides for select using (true);

create table if not exists public.audit_log (
  id         bigint generated always as identity primary key,
  actor      uuid references auth.users(id) on delete set null,
  action     text not null,
  journal_id text,
  field      text,
  old_value  jsonb,
  new_value  jsonb,
  source_url text,
  report_id  uuid,
  created_at timestamptz not null default now()
);
alter table public.audit_log enable row level security;
drop policy if exists "editors read audit" on public.audit_log;
create policy "editors read audit" on public.audit_log for select using (public.is_editor());

-- editor applies a correction (optionally closing a report); everything is audited
create or replace function public.apply_correction(p_journal text, p_field text, p_value jsonb, p_source text,
                                                   p_old jsonb default null, p_note text default null, p_report uuid default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare oid bigint;
begin
  if not public.is_editor() then raise exception 'not allowed'; end if;
  if p_source is null or p_source !~ '^https?://' then raise exception 'source URL required'; end if;
  update public.overrides set active = false where journal_id = p_journal and field = p_field and active;
  insert into public.overrides (journal_id, field, value, source_url, note, created_by)
  values (p_journal, p_field, p_value, p_source, p_note, auth.uid()) returning id into oid;
  insert into public.audit_log (actor, action, journal_id, field, old_value, new_value, source_url, report_id)
  values (auth.uid(), 'correction', p_journal, p_field, p_old, p_value, p_source, p_report);
  if p_report is not null then
    update public.reports set status = 'done', reviewer = auth.uid(), decided_at = now() where id = p_report;
  end if;
  return oid;
end $$;

create or replace function public.revert_override(p_id bigint, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare o public.overrides;
begin
  if not public.is_editor() then raise exception 'not allowed'; end if;
  update public.overrides set active = false where id = p_id returning * into o;
  insert into public.audit_log (actor, action, journal_id, field, old_value, new_value, source_url)
  values (auth.uid(), 'revert', o.journal_id, o.field, o.value, null, coalesce(p_note, o.source_url));
end $$;

create or replace function public.decide_report(p_report uuid, p_status text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_editor() then raise exception 'not allowed'; end if;
  if p_status not in ('accepted','rejected','done','open') then raise exception 'bad status'; end if;
  update public.reports set status = p_status, editor_note = p_note, reviewer = auth.uid(), decided_at = now() where id = p_report;
  insert into public.audit_log (actor, action, report_id, new_value) values (auth.uid(), 'report_' || p_status, p_report, to_jsonb(p_note));
end $$;

-- admins manage roles (user / editor / admin)
create or replace function public.set_role(p_user uuid, p_role text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() <> 'admin' then raise exception 'not allowed'; end if;
  if p_role not in ('user','editor','admin') then raise exception 'bad role'; end if;
  update public.profiles set role = p_role where id = p_user;
  insert into public.audit_log (actor, action, new_value) values (auth.uid(), 'set_role', jsonb_build_object('user', p_user, 'role', p_role));
end $$;

-- ───────────── anonymous analytics (no IP, no user id) ─────────────
create table if not exists public.events (
  id   bigint generated always as identity primary key,
  ts   timestamptz not null default now(),
  kind text not null check (kind ~ '^[a-z_]{2,24}$'),
  ref  text check (ref is null or length(ref) <= 120)
);
create index if not exists events_ts_idx on public.events (ts desc);
alter table public.events enable row level security;
drop policy if exists "anyone logs events" on public.events;
create policy "anyone logs events" on public.events for insert to anon, authenticated with check (ts > now() - interval '1 minute');
drop policy if exists "editors read events" on public.events;
create policy "editors read events" on public.events for select using (public.is_editor());

create or replace function public.admin_stats(days int default 30)
returns jsonb language sql stable security definer set search_path = public as $$
  select case when not public.is_editor() then null else jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'telegram_linked', (select count(*) from public.profiles where tg_chat_id is not null),
    'watches', (select count(*) from public.watches),
    'reports_open', (select count(*) from public.reports where status = 'open'),
    'events_by_kind', (select coalesce(jsonb_object_agg(kind, c), '{}') from (select kind, count(*) c from public.events where ts > now() - make_interval(days => days) group by kind) x),
    'top_journals', (select coalesce(jsonb_agg(x), '[]') from (select ref, count(*) c from public.events where kind = 'open_journal' and ts > now() - make_interval(days => days) group by ref order by c desc limit 20) x),
    'top_queries', (select coalesce(jsonb_agg(x), '[]') from (select ref, count(*) c from public.events where kind = 'search' and ts > now() - make_interval(days => days) group by ref order by c desc limit 20) x),
    'daily', (select coalesce(jsonb_agg(x order by d), '[]') from (select date_trunc('day', ts)::date d, count(*) c from public.events where ts > now() - make_interval(days => days) group by 1) x)
  ) end;
$$;

-- retention: raw events older than 13 months
create or replace function public.purge_old_events() returns int language sql security definer set search_path = public as $$
  with d as (delete from public.events where ts < now() - interval '13 months' returning 1) select count(*)::int from d;
$$;
revoke execute on function public.purge_old_events() from public, anon, authenticated;

-- ───────────── account self-service ─────────────
create or replace function public.delete_me() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  update public.audit_log set actor = null where actor = auth.uid();
  delete from auth.users where id = auth.uid();
end $$;

create or replace function public.export_me() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'profile',   (select to_jsonb(p) from public.profiles p where p.id = auth.uid()),
    'favorites', (select coalesce(jsonb_agg(f), '[]') from public.favorites f where f.user_id = auth.uid()),
    'watches',   (select coalesce(jsonb_agg(w), '[]') from public.watches w where w.user_id = auth.uid()),
    'checks',    (select coalesce(jsonb_agg(c), '[]') from public.checks c where c.user_id = auth.uid()),
    'reports',   (select coalesce(jsonb_agg(r), '[]') from public.reports r where r.user_id = auth.uid())
  );
$$;

revoke execute on function public.apply_correction(text, text, jsonb, text, jsonb, text, uuid) from anon;
revoke execute on function public.revert_override(bigint, text) from anon;
revoke execute on function public.decide_report(uuid, text, text) from anon;
revoke execute on function public.set_role(uuid, text) from anon;
revoke execute on function public.delete_me() from anon;
