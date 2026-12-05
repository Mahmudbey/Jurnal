#!/usr/bin/env python3
"""Data-quality gate and completeness report (runs after merge/overrides, before publish).

Writes D.meta.quality = {date, n, groups: {all|oak: {n, f: {field: [count, pct]}}}, prev, hist}
and keeps a 52-run history in data/quality_history.json (part of the private state).
Gate (exit 1 -> publish step is skipped, the last good catalog stays live):
  * journal count drops by more than MAX_DROP_N (3%), or
  * any field's coverage over all journals drops by more than MAX_DROP_PP (10 percentage points).
Override for a known, intended change: QUALITY_FORCE=1.
Every number is a plain count over the published catalog; the UI shows the formula next to it.
"""
from __future__ import annotations

import datetime as dt
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
HIST = DATA / 'quality_history.json'
MAX_DROP_N, MAX_DROP_PP = 0.03, 10.0

# field -> predicate over one journal record (what "filled" means; shown in the UI basis dialog)
FIELDS = {
    'issn': lambda j: bool(j.get('ip') or j.get('ie')),
    'site': lambda j: bool(j.get('site')),
    'email': lambda j: bool(j.get('em')),
    'apc': lambda j: j.get('apc') not in (None, '', '?'),
    'review': lambda j: j.get('rv') not in (None, '', '?'),
    'freq': lambda j: any(j.get(k) is not None for k in ('f', 'fe')) or bool(j.get('fc')),
    'time': lambda j: bool(j.get('pt')),
    'quartile': lambda j: bool(j.get('q')),
    'scopus': lambda j: bool(j.get('sc')) or 'Scopus' in (j.get('ix') or []),
    'wos': lambda j: any(str(x).startswith('WoS') for x in (j.get('ix') or [])),
}


def is_oak(j):
    return str(j.get('id', '')).startswith('oak') and j.get('st') != 'r'


def measure(js):
    n = len(js)
    f = {}
    for k, p in FIELDS.items():
        c = sum(1 for j in js if p(j))
        f[k] = [c, round(100 * c / n, 1) if n else 0.0]
    return {'n': n, 'f': f}


def gate(cur, prev):
    """Return a list of human-readable regressions (empty = pass)."""
    if not prev:
        return []
    bad = []
    pn, cn = prev['groups']['all']['n'], cur['groups']['all']['n']
    if pn and (pn - cn) / pn > MAX_DROP_N:
        bad.append(f'journals {pn} -> {cn} ({100 * (cn - pn) / pn:.1f}%)')
    for k, (_, pp) in prev['groups']['all']['f'].items():
        cp = cur['groups']['all']['f'].get(k, [0, 0.0])[1]
        if pp - cp > MAX_DROP_PP:
            bad.append(f'{k} coverage {pp}% -> {cp}%')
    return bad


def main():
    path = DATA / 'jurnal_data.json'
    D = json.loads(path.read_text(encoding='utf-8'))
    js = D['j']
    cur = {'date': dt.date.today().isoformat(), 'version': D['meta'].get('version'),
           'groups': {'all': measure(js), 'oak': measure([j for j in js if is_oak(j)])}}
    hist = json.loads(HIST.read_text(encoding='utf-8')) if HIST.exists() else []
    prev = hist[-1] if hist else None
    bad = gate(cur, prev)
    if bad and os.environ.get('QUALITY_FORCE') != '1':
        print('QUALITY GATE FAILED:\n  ' + '\n  '.join(bad))
        sys.exit(1)
    hist = (hist + [cur])[-52:]
    HIST.write_text(json.dumps(hist, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    D['meta']['quality'] = {**cur, 'prev': prev and {'date': prev['date'], 'groups': prev['groups']},
                            'hist': [{'d': h['date'], 'n': h['groups']['all']['n'],
                                      'p': {k: v[1] for k, v in h['groups']['all']['f'].items()}} for h in hist]}
    path.write_text(json.dumps(D, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    a = cur['groups']['all']
    print(f"quality ok: {a['n']} journals; " + ', '.join(f'{k} {v[1]}%' for k, v in a['f'].items()))


if __name__ == '__main__':
    main()
