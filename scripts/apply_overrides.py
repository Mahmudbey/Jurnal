#!/usr/bin/env python3
"""Apply moderator corrections (public.overrides, active) to data/jurnal_data.json.

Each corrected field is recorded in j['ovr'] = [{'f': field, 'src': url, 'd': date}] so the UI can show
"edited by the moderators, source …". Overrides are re-applied on every sync (they win over upstream data
until a moderator reverts them). Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_ANON_KEY: overrides are public).
"""
from __future__ import annotations

import json
import os
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PROTECTED = {'id', 'cd', 'iv', 'ovr', 'pv'}  # identity and the OAK status history are never overridden by hand


def main():
    url = os.environ.get('SUPABASE_URL', '').rstrip('/')
    key = os.environ.get('SUPABASE_SERVICE_ROLE_KEY') or os.environ.get('SUPABASE_ANON_KEY') or ''
    if not (url and key):
        print('no Supabase credentials - overrides skipped'); return
    h = {'apikey': key, **({} if key.startswith('sb_') else {'Authorization': f'Bearer {key}'})}
    req = urllib.request.Request(f'{url}/rest/v1/overrides?select=journal_id,field,value,source_url,created_at&active=eq.true&order=created_at.asc&limit=10000', headers=h)
    rows = json.loads(urllib.request.urlopen(req, timeout=60).read())
    path = ROOT / 'data' / 'jurnal_data.json'
    D = json.loads(path.read_text(encoding='utf-8'))
    by = {j['id']: j for j in D['j']}
    for j in D['j']:
        j.pop('ovr', None)
    n = 0
    for r in rows:
        j = by.get(r['journal_id'])
        if not j or r['field'] in PROTECTED:
            continue
        if r['value'] is None:
            j.pop(r['field'], None)
        else:
            j[r['field']] = r['value']
        j.setdefault('ovr', []).append({'f': r['field'], 'src': r['source_url'], 'd': (r['created_at'] or '')[:10]})
        n += 1
    path.write_text(json.dumps(D, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(json.dumps({'overrides_applied': n, 'active_rows': len(rows)}))


if __name__ == '__main__':
    main()
