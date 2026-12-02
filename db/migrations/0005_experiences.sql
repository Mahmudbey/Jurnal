-- Author review experiences (SciRev-style). Signed-in users report their own submission timeline;
-- moderators approve; the public sees only aggregate numbers (dates/rounds/outcome), never free text
-- or the reporter's identity.

create table if not exists public.experiences (
  id bigint generated always as identity primary key,
  journal_id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  submitted date not null,
  first_response date,
  final_decision date,
  published date,
  rounds smallint check (rounds between 0 and 10),
  reports smallint check (reports between 0 and 10),
  outcome text not null check (outcome in ('accepted','rejected','desk_rejected','withdrawn')),
  report_quality smallint check (report_quality between 1 and 5),
  overall smallint check (overall between 1 and 5),
  apc_paid numeric check (apc_paid >= 0),
  apc_currency text check (apc_currency ~ '^[A-Z]{3}$'),
  comment text check (char_length(comment) <= 1500),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  editor_note text,
  created_at timestamptz not null default now(),
  check (first_response is null or first_response >= submitted),
  check (final_decision is null or final_decision >= submitted),
  check (published is null or published >= submitted),
  check (submitted <= current_date)
);
create index if not exists experiences_journal on public.experiences (journal_id) where status = 'approved';
create unique index if not exists experiences_one_per_user on public.experiences (user_id, journal_id, submitted);

alter table public.experiences enable row level security;
drop policy if exists "own experiences read" on public.experiences;
create policy "own experiences read" on public.experiences for select using (user_id = auth.uid() or public.is_editor());
drop policy if exists "own experiences insert" on public.experiences;
create policy "own experiences insert" on public.experiences for insert with check (user_id = auth.uid() and status = 'pending' and editor_note is null);
drop policy if exists "own experiences delete" on public.experiences;
create policy "own experiences delete" on public.experiences for delete using (user_id = auth.uid());

-- public aggregate (approved only); medians in days
create or replace function public.experience_stats(p_journal text)
returns jsonb language sql stable security definer set search_path = public as $$
  with e as (select * from public.experiences where journal_id = p_journal and status = 'approved')
  select case when count(*) = 0 then null else jsonb_build_object(
    'n', count(*),
    'first', percentile_cont(0.5) within group (order by first_response - submitted) filter (where first_response is not null),
    'final', percentile_cont(0.5) within group (order by final_decision - submitted) filter (where final_decision is not null),
    'pub', percentile_cont(0.5) within group (order by published - submitted) filter (where published is not null),
    'rounds', percentile_cont(0.5) within group (order by rounds) filter (where rounds is not null),
    'acc', count(*) filter (where outcome = 'accepted'),
    'rej', count(*) filter (where outcome in ('rejected','desk_rejected')),
    'desk', count(*) filter (where outcome = 'desk_rejected'),
    'quality', round(avg(report_quality)::numeric, 1),
    'overall', round(avg(overall)::numeric, 1)) end
  from e;
$$;
grant execute on function public.experience_stats(text) to anon, authenticated;

create or replace function public.decide_experience(p_id bigint, p_status text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_editor() then raise exception 'not allowed'; end if;
  if p_status not in ('approved','rejected','pending') then raise exception 'bad status'; end if;
  update public.experiences set status = p_status, editor_note = p_note where id = p_id;
  insert into public.audit_log (actor, action, journal_id, field, new_value)
  select auth.uid(), 'experience_' || p_status, journal_id, 'experience', to_jsonb(p_id) from public.experiences where id = p_id;
end $$;
revoke all on function public.decide_experience(bigint, text, text) from public, anon;
grant execute on function public.decide_experience(bigint, text, text) to authenticated;

-- journal requests ("add this journal")
create table if not exists public.journal_requests (
  id bigint generated always as identity primary key,
  user_id uuid default auth.uid() references auth.users(id) on delete set null,
  title text not null check (char_length(title) between 3 and 300),
  issn text check (issn ~ '^\d{4}-\d{3}[\dX]$'),
  url text check (url ~ '^https?://'),
  note text check (char_length(note) <= 1000),
  status text not null default 'open' check (status in ('open','added','rejected')),
  created_at timestamptz not null default now()
);
alter table public.journal_requests enable row level security;
drop policy if exists "req insert" on public.journal_requests;
create policy "req insert" on public.journal_requests for insert with check (user_id = auth.uid() and status = 'open');
drop policy if exists "req read" on public.journal_requests;
create policy "req read" on public.journal_requests for select using (user_id = auth.uid() or public.is_editor());
drop policy if exists "req update" on public.journal_requests;
create policy "req update" on public.journal_requests for update using (public.is_editor());
