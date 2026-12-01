#!/usr/bin/env python3
"""Apply db/migrations/*.sql to the Supabase project through the Management API.

Env: SUPABASE_ACCESS_TOKEN (personal access token, GitHub secret), SUPABASE_URL (https://<ref>.supabase.co).
Applied migrations are recorded in public._migrations (name, sha256, applied_at); a file is applied once.
A changed file that was already applied is reported and NOT re-applied (write a new migration instead).
Also: --auth-config sets Site URL and redirect allow-list for e-mail links.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
API = 'https://api.supabase.com/v1/projects/{ref}'


def ref_from_env() -> str:
    url = os.environ.get('SUPABASE_URL', '')
    m = re.match(r'https://([a-z0-9]{20})\.supabase\.co', url)
    if not m:
        sys.exit('SUPABASE_URL must look like https://<20-char-ref>.supabase.co')
    return m.group(1)


def call(method: str, path: str, token: str, body: dict | None = None):
    req = urllib.request.Request(API.format(ref=ref_from_env()) + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={'Authorization': f'Bearer {token}', 'Content-Type': 'application/json',
                                          'User-Agent': 'jurnallar-atlasi-migrate'})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            raw = r.read()
            return json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        msg = e.read().decode('utf-8', 'replace')[:2000]
        raise SystemExit(f'{method} {path} -> HTTP {e.code}: {msg}')


def sql(token: str, q: str):
    return call('POST', '/database/query', token, {'query': q})


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dir', default=str(ROOT / 'db' / 'migrations'))
    ap.add_argument('--auth-config', action='store_true')
    ap.add_argument('--site-url', default='https://mahmudbey.github.io/Jurnal/')
    a = ap.parse_args()
    token = os.environ.get('SUPABASE_ACCESS_TOKEN', '').strip()
    if not token:
        sys.exit('SUPABASE_ACCESS_TOKEN not set')
    sql(token, 'create table if not exists public._migrations (name text primary key, sha256 text not null, applied_at timestamptz not null default now());'
               ' alter table public._migrations enable row level security;')
    done = {r['name']: r['sha256'] for r in (sql(token, 'select name, sha256 from public._migrations') or [])}
    applied = 0
    for f in sorted(Path(a.dir).glob('*.sql')):
        body = f.read_text(encoding='utf-8')
        h = hashlib.sha256(body.encode()).hexdigest()
        if f.name in done:
            if done[f.name] != h:
                print(f'WARNING {f.name} changed after it was applied - not re-applied; add a new migration')
            continue
        print(f'applying {f.name} ...', flush=True)
        sql(token, body)
        sql(token, f"insert into public._migrations (name, sha256) values ('{f.name}', '{h}')")
        applied += 1
    print(f'migrations: {applied} applied, {len(done)} already present')
    if a.auth_config:
        site = a.site_url.rstrip('/') + '/'
        call('PATCH', '/config/auth', token, {
            'site_url': site,
            'uri_allow_list': ','.join([site + '**', 'https://claude.ai/**', 'http://localhost:8765/**']),
            'external_email_enabled': True,
            'mailer_otp_exp': 3600,
        })
        print('auth config: site URL and redirect allow-list set')


if __name__ == '__main__':
    main()
