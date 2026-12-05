#!/usr/bin/env python3
"""Analytical snapshot of the catalog: flat, typed, versioned tables (a small data warehouse).

  python scripts/warehouse.py build     -> data/warehouse/*.csv.gz + manifest.json
  python scripts/warehouse.py upload    -> private bucket state/warehouse/<version>/ and state/warehouse/latest/

Tables (one row per ...):
  journals.csv.gz   journal: identifiers, status, publisher, country, metrics, APC, review, frequency
  indexes.csv.gz    (journal, index) pair: OAK, Scopus, WoS SCIE/SSCI/AHCI/ESCI, DOAJ, UzRes ...
  oak_codes.csv.gz  (journal, OAK field code): status, added, removed
  quality.csv.gz    (run, scope, field): filled count and share (from meta.quality history)
manifest.json lists every table with row count, sha256 and column schema, so a later snapshot can be
diffed or loaded (DuckDB: SELECT * FROM 'journals.csv.gz'). Nothing here is public; no personal data.
Clarivate JIF is never stored.
"""
from __future__ import annotations

import csv
import gzip
import hashlib
import io
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
OUT = DATA / 'warehouse'

JOURNAL_COLS = [  # (column, type, getter)
    ('id', 'str', lambda j: j['id']),
    ('name', 'str', lambda j: j.get('n')),
    ('name_en', 'str', lambda j: j.get('ne')),
    ('issn', 'str', lambda j: j.get('ip')),
    ('eissn', 'str', lambda j: j.get('ie')),
    ('status', 'str', lambda j: j.get('st')),
    ('oak', 'bool', lambda j: str(j['id']).startswith('oak')),
    ('publisher', 'str', lambda j: j.get('pub')),
    ('country', 'str', lambda j: j.get('co') or j.get('cn')),
    ('quartile', 'str', lambda j: j.get('q')),
    ('sjr', 'float', lambda j: j.get('sjr')),
    ('h_index', 'int', lambda j: j.get('h')),
    ('citescore', 'float', lambda j: j.get('cs')),
    ('snip', 'float', lambda j: j.get('snip')),
    ('scopus_id', 'int', lambda j: j.get('sc')),
    ('scopus_list', 'str', lambda j: None if not j.get('scl') else 'discontinued' if j['scl'].get('d') else 'active' if j['scl'].get('a') else 'inactive'),
    ('wos_editions', 'str', lambda j: ';'.join(x[4:] for x in j.get('ix') or [] if str(x).startswith('WoS ')) or None),
    ('apc', 'str', lambda j: j.get('apc')),
    ('apc_usd', 'float', lambda j: j.get('usd')),
    ('review', 'str', lambda j: j.get('rv')),
    ('issues_per_year', 'float', lambda j: j.get('f') if j.get('f') is not None else j.get('fe')),
    ('sub_to_pub_days', 'int', lambda j: (j.get('pt') or [None, None])[1]),
    ('open_access', 'bool', lambda j: j.get('oa')),
    ('verified', 'bool', lambda j: bool(j.get('vf'))),
    ('retractions', 'int', lambda j: (j.get('rw') or {}).get('n') if isinstance(j.get('rw'), dict) else None),
    ('site', 'str', lambda j: j.get('site')),
    ('email', 'str', lambda j: j.get('em')),
]


def cell(v, t):
    if v is None or v == '':
        return ''
    if t == 'bool':
        return 'true' if v else 'false'
    if t in ('int', 'float'):
        try:
            return str(int(v)) if t == 'int' else repr(float(v))
        except (TypeError, ValueError):
            return ''
    return str(v)


def table(cols, rows):
    """cols: [(name, type)], rows: iterable of lists -> (gz bytes, row count)"""
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator='\n')
    w.writerow([c for c, _ in cols])
    n = 0
    for r in rows:
        w.writerow([cell(v, t) for v, (_, t) in zip(r, cols)])
        n += 1
    return gzip.compress(buf.getvalue().encode('utf-8'), 9, mtime=0), n


def build(D: dict) -> dict:
    js = D['j']
    tabs = {}
    jc = [(c, t) for c, t, _ in JOURNAL_COLS]
    tabs['journals'] = (jc, ([g(j) for _, _, g in JOURNAL_COLS] for j in js))
    tabs['indexes'] = ([('journal_id', 'str'), ('index', 'str')],
                       ([j['id'], x] for j in js for x in sorted(set(j.get('ix') or []))))
    tabs['oak_codes'] = ([('journal_id', 'str'), ('code', 'str'), ('status', 'str'), ('added', 'str'), ('removed', 'str')],
                         ([j['id']] + (list(r) + ['', '', '', ''])[:4] for j in js for r in j.get('cd') or [] if isinstance(r, list) and r))
    hist = (D['meta'].get('quality') or {}).get('hist') or []
    tabs['quality'] = ([('run_date', 'str'), ('journals', 'int'), ('field', 'str'), ('share_pct', 'float')],
                       ([h['d'], h['n'], k, v] for h in hist for k, v in sorted(h.get('p', {}).items())))
    OUT.mkdir(parents=True, exist_ok=True)
    man = {'version': D['meta'].get('version'), 'built': D['meta'].get('built'), 'tables': {}}
    for name, (cols, rows) in tabs.items():
        gz, n = table(cols, rows)
        (OUT / f'{name}.csv.gz').write_bytes(gz)
        man['tables'][name] = {'file': f'{name}.csv.gz', 'rows': n, 'sha256': hashlib.sha256(gz).hexdigest(),
                               'columns': [{'name': c, 'type': t} for c, t in cols]}
    (OUT / 'manifest.json').write_text(json.dumps(man, ensure_ascii=False, indent=1), encoding='utf-8')
    return man


def upload():
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import state  # noqa: E402
    man = json.loads((OUT / 'manifest.json').read_text(encoding='utf-8'))
    ver = str(man.get('version') or 'unversioned').replace('/', '_')
    for prefix in (f'warehouse/{ver}', 'warehouse/latest'):
        for t in man['tables'].values():
            state.put('state', f"{prefix}/{t['file']}", (OUT / t['file']).read_bytes(), 'application/gzip')
        state.put('state', f'{prefix}/manifest.json', (OUT / 'manifest.json').read_bytes(), 'application/json')


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'build'
    if cmd == 'build':
        man = build(json.loads((DATA / 'jurnal_data.json').read_text(encoding='utf-8')))
        print(json.dumps({k: v['rows'] for k, v in man['tables'].items()}))
    elif cmd == 'upload':
        upload()
    else:
        sys.exit('usage: warehouse.py build|upload')


if __name__ == '__main__':
    main()
