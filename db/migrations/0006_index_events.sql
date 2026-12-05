-- WoS edition / Scopus source-list status changes become journal events ('index_changed').
alter table public.journal_events drop constraint if exists journal_events_kind_check;
alter table public.journal_events add constraint journal_events_kind_check check (kind in
  ('oak_added','oak_removed','oak_warned','scopus_discontinued','quartile_changed','apc_changed','new_in_code','index_changed'));
alter table public.profiles alter column notify_events
  set default array['oak_added','oak_removed','oak_warned','scopus_discontinued','new_in_code','index_changed']::text[];
-- users who follow Scopus coverage get index changes too (they can untick it in the account panel)
update public.profiles set notify_events = array_append(notify_events, 'index_changed')
 where 'scopus_discontinued' = any(notify_events) and not ('index_changed' = any(notify_events));
