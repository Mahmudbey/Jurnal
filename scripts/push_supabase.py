#!/usr/bin/env python3
"""Upsert the built data into Supabase (journals, decisions, patches, sync_meta).

Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (secret; GitHub Actions only — never in the browser).
Skips quietly when the variables are missing, so forks and local runs work without a backend.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'


def rows_journals(d: dict) -> list:
    ver = d['meta'].get('version')
    out = []
    for j in d['j']:
        out.append({'id': j['id'], 'n': j['n'], 't': j['t'], 'co': j.get('co'), 'rg': j.get('rg'), 'st': j.get('st'),
                    'ip': j.get('ip'), 'ie': j.get('ie'), 'q': j.get('q'),
                    'codes': sorted({(c if isinstance(c, str) else c[0]) for c in j.get('cd', []) if c}),
                    'warned': bool(j.get('ow')), 'data': j, 'version': ver})
    return out


def rows_decisions(dec: dict) -> list:
    return [{'no': x['no'], 'date': x['date'] or None, 'url': x.get('url') or None, 'data': x} for x in dec['decisions']]


def rows_patches() -> list:
    out = {}
    for f in sorted((DATA / 'changes').glob('*.json')) if (DATA / 'changes').exists() else []:
        for k, p in json.loads(f.read_text(encoding='utf-8')).items():
            out[k] = {'id': k, 'op': p['op'], 'date': p.get('date') or None, 'decision': p.get('decision'),
                      'note': p.get('note'), 'src': p.get('src'), 'fields': p.get('fields', {})}
    return list(out.values())


def post(url: str, key: str, table: str, rows: list, conflict: str):
    body = json.dumps(rows, ensure_ascii=False).encode('utf-8')
    req = urllib.request.Request(f'{url}/rest/v1/{table}?on_conflict={conflict}', data=body, method='POST', headers={
        'apikey': key, **({} if key.startswith('sb_') else {'Authorization': f'Bearer {key}'}),  # new sb_secret_ keys go in apikey only
        'Content-Type': 'application/json',
        'Prefer': 'resolution=merge-duplicates,return=minimal'})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                return r.status
        except urllib.error.HTTPError as e:
            msg = e.read().decode('utf-8', 'replace')[:500]
            if e.code >= 500 and attempt < 3:
                time.sleep(2 ** attempt); continue
            raise SystemExit(f'{table}: HTTP {e.code} {msg}')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--batch', type=int, default=500)
    a = ap.parse_args()
    url, key = os.environ.get('SUPABASE_URL', '').rstrip('/'), os.environ.get('SUPABASE_SERVICE_ROLE_KEY', '')
    d = json.loads((DATA / 'jurnal_data.json').read_text(encoding='utf-8'))
    dec = json.loads((DATA / 'decisions.json').read_text(encoding='utf-8'))
    last = json.loads((DATA / 'last_sync.json').read_text(encoding='utf-8')) if (DATA / 'last_sync.json').exists() else {}
    J, D, P = rows_journals(d), rows_decisions(dec), rows_patches()
    meta = {'id': 'meta', 'data': {'lastChecked': dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'),
                                   'oakDate': d['meta'].get('oak_date'), 'version': d['meta'].get('version'),
                                   'notes': [{'date': last.get('date', ''), 'title': f"Sinxronlash: {last.get('patches', 0)} ta o‘zgarish, {len(last.get('merged', []))} ta birlashtirish",
                                              'text': ', '.join(last.get('added', [])[:10]), 'url': 'https://oak.uz/pages/31738'}] if last else []}}
    print(f'journals={len(J)} decisions={len(D)} patches={len(P)}')
    if a.dry_run or not url or not key:
        if not a.dry_run:
            print('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set — skipping push.')
        return
    for i in range(0, len(J), a.batch):
        post(url, key, 'journals', J[i:i + a.batch], 'id')
        print(f'  journals {min(i + a.batch, len(J))}/{len(J)}', flush=True)
    for i in range(0, len(D), a.batch):
        post(url, key, 'decisions', D[i:i + a.batch], 'no')
    if P:
        post(url, key, 'patches', P, 'id')
    post(url, key, 'sync_meta', [meta], 'id')
    print('pushed.')


if __name__ == '__main__':
    sys.exit(main())
