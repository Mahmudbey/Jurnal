-- 0003: sign-in through the bot (no Telegram Login Widget domain needed).
-- /start login in the bot creates a one-time code; the site exchanges it in the tg-auth function.
create table if not exists public.tg_login_codes (
  code        text primary key check (code ~ '^[A-Za-z0-9]{24,48}$'),
  telegram_id bigint not null,
  username    text,
  name        text,
  expires_at  timestamptz not null default now() + interval '10 minutes'
);
alter table public.tg_login_codes enable row level security;  -- no policies: service role only
create index if not exists tg_login_codes_exp on public.tg_login_codes (expires_at);
