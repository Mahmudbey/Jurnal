-- 0004: private buckets. No storage policies -> only the service role (GitHub Actions, edge functions) can read/write.
--   state   : pipeline state (catalog, side files, caches) - replaces data/ in the git repository
--   catalog : slim catalog + decisions served to the website through the `catalog` edge function
insert into storage.buckets (id, name, public) values ('state', 'state', false) on conflict (id) do update set public = false;
insert into storage.buckets (id, name, public) values ('catalog', 'catalog', false) on conflict (id) do update set public = false;
-- the journals table is no longer world-readable: the bot and admin read it with the service role / editor role
drop policy if exists "journals readable" on public.journals;
drop policy if exists "public read journals" on public.journals;
drop policy if exists "editors read journals" on public.journals;
create policy "editors read journals" on public.journals for select using (public.is_editor());
drop policy if exists "read journals" on public.journals;
-- events and corrections are visible to signed-in users / editors only (no anonymous bulk reads)
drop policy if exists "read events" on public.journal_events;
create policy "read events" on public.journal_events for select to authenticated using (true);
drop policy if exists "read overrides" on public.overrides;
create policy "editors read overrides" on public.overrides for select using (public.is_editor());
revoke execute on function public.search_journals(text, text, boolean, int) from anon;
