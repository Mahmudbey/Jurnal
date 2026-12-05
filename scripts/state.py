#!/usr/bin/env python3
"""Pipeline state in private Supabase Storage (replaces data/ in the public git repository).

  pull     download state/data.tar.gz and unpack it into the repo (data/... , raw/...)
  push     pack the state files and upload them to state/data.tar.gz
  inputs D upload operator-provided source lists from local folder D (MJL: SCIE/SSCI/AHCI/ESCI csv,
           Scopus ext_list csv) to state/inputs/{mjl,scopus}/ ; `pull` restores them to data/mjl, data/scopus.
           The same files can instead be dropped into the private `state` bucket in the Supabase dashboard.
  publish  upload the website copies to the private `catalog` bucket:
             catalog/data.json.gz   slim catalog (fields the UI needs)
             catalog/decisions.json.gz
             catalog/meta.json      {version, built, size, sha}
           The site reads them only through the `catalog` edge function.

Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
"""
from __future__ import annotations

import datetime as dt
import gzip
import hashlib
import io
import json
import os
import re
import sys
import tarfile
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
STATE = ['data/jurnal_data.json', 'data/decisions.json', 'data/last_sync.json', 'data/side', 'data/seed', 'data/changes', 'data/mjl', 'data/quality_history.json']  # raw/openalex.json stays in the Actions cache (50 MB object limit)
DROP = {'sct', 'sjrS', 'oafee_p', 'fen', 'fed', 'dep', 'pid', 'board', 'rvs'}  # never shipped to browsers


def env():
    url, key = os.environ.get('SUPABASE_URL', '').rstrip('/'), os.environ.get('SUPABASE_SERVICE_ROLE_KEY', '')
    if not (url and key):
        sys.exit('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required')
    h = {'apikey': key, **({} if key.startswith('sb_') else {'Authorization': f'Bearer {key}'})}
    return url, h


def put(bucket: str, name: str, body: bytes, ctype: str):
    url, h = env()
    req = urllib.request.Request(f'{url}/storage/v1/object/{bucket}/{name}', data=body, method='POST',
                                 headers={**h, 'Content-Type': ctype, 'x-upsert': 'true', 'Cache-Control': 'no-cache'})
    with urllib.request.urlopen(req, timeout=300) as r:
        r.read()
    print(f'uploaded {bucket}/{name} ({len(body) / 1e6:.1f} MB)')


def get(bucket: str, name: str) -> bytes | None:
    url, h = env()
    try:
        with urllib.request.urlopen(urllib.request.Request(f'{url}/storage/v1/object/{bucket}/{name}', headers=h), timeout=300) as r:
            return r.read()
    except urllib.error.HTTPError as e:
        if e.code in (400, 404):
            return None
        raise


def pull():
    b = get('state', 'data.tar.gz')
    if not b:
        print('no remote state yet'); return
    with tarfile.open(fileobj=io.BytesIO(b), mode='r:gz') as t:
        for m in t.getmembers():
            p = (ROOT / m.name).resolve()
            if not str(p).startswith(str(ROOT)) or m.issym() or m.islnk():
                sys.exit(f'unsafe path in state archive: {m.name}')
        t.extractall(ROOT, filter='data')
    print(f'state restored ({len(b) / 1e6:.1f} MB)')
    pull_inputs()


INPUTS = {'mjl': re.compile(r'(SCIE|SSCI|AHCI|ESCI).*\.csv$', re.I), 'scopus': re.compile(r'^ext_list.*\.csv$', re.I)}


def listing(prefix: str):
    url, h = env()
    req = urllib.request.Request(f'{url}/storage/v1/object/list/state', method='POST',
                                 data=json.dumps({'prefix': prefix, 'limit': 100}).encode(),
                                 headers={**h, 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return [o['name'] for o in json.load(r) if o.get('id')]


def pull_inputs():
    for kind, rx in INPUTS.items():
        for name in listing(f'inputs/{kind}/'):
            if not rx.search(name) or '/' in name or name.startswith('.'):
                continue
            b = get('state', f'inputs/{kind}/{urllib.parse.quote(name)}')
            if b:
                d = ROOT / 'data' / kind
                d.mkdir(parents=True, exist_ok=True)
                (d / name).write_bytes(b)
                print(f'input restored: {kind}/{name} ({len(b) / 1e6:.1f} MB)')


def stamp(f: Path) -> str:
    """Safe storage name; a list date is kept in the name (local file time if the name has none)."""
    stem = re.sub(r'[^A-Za-z0-9._-]+', '_', f.stem).strip('_')
    if not re.search(r'20\d\d', stem):
        stem += '_' + dt.date.fromtimestamp(f.stat().st_mtime).isoformat()
    return stem + f.suffix.lower()


def inputs(folder: str):
    n = 0
    for f in sorted(Path(folder).rglob('*.csv')):
        for kind, rx in INPUTS.items():
            if rx.search(f.name):
                put('state', f'inputs/{kind}/' + stamp(f), f.read_bytes(), 'text/csv'); n += 1
    print(f'{n} input files uploaded')


def push():
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode='w:gz', compresslevel=6) as t:
        for rel in STATE:
            p = ROOT / rel
            if p.exists():
                t.add(p, arcname=rel)
    put('state', 'data.tar.gz', buf.getvalue(), 'application/gzip')


def publish():
    D = json.loads((ROOT / 'data' / 'jurnal_data.json').read_text(encoding='utf-8'))
    for j in D['j']:
        for k in DROP & j.keys():
            del j[k]
        if isinstance(j.get('tl'), dict):
            j['tl'].pop('n', None)
    raw = json.dumps(D, ensure_ascii=False, separators=(',', ':')).encode()
    gz = gzip.compress(raw, 9)
    put('catalog', 'data.json.gz', gz, 'application/gzip')
    dec = ROOT / 'data' / 'decisions.json'
    if dec.exists():
        put('catalog', 'decisions.json.gz', gzip.compress(dec.read_bytes(), 9), 'application/gzip')
    rwd = ROOT / 'data' / 'side' / 'rw_dois.json'
    if rwd.exists():
        put('catalog', 'rwdoi.json.gz', gzip.compress(rwd.read_bytes(), 9), 'application/gzip')
    meta = {'version': D['meta'].get('version'), 'built': D['meta'].get('built'), 'size': len(gz), 'sha': hashlib.sha256(raw).hexdigest()[:16]}
    put('catalog', 'meta.json', json.dumps(meta).encode(), 'application/json')
    print(json.dumps(meta))


def ensure():
    """First run / recovery: restore remote state, or seed it from local files; publish the catalog if missing."""
    if get('state', 'data.tar.gz'):
        pull()
    elif (ROOT / 'data' / 'jurnal_data.json').exists():
        print('remote state empty - seeding from local files'); push()
    if get('catalog', 'meta.json') is None and (ROOT / 'data' / 'jurnal_data.json').exists():
        publish()


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    if cmd == 'inputs' and len(sys.argv) > 2:
        inputs(sys.argv[2]); sys.exit()
    {'pull': pull, 'push': push, 'publish': publish, 'ensure': ensure}.get(cmd, lambda: sys.exit('usage: state.py pull|push|publish|ensure|inputs DIR'))()
