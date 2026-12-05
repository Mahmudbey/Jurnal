#!/usr/bin/env python3
"""Web of Science Core Collection membership from the official Master Journal List downloads.

Input: data/mjl/*.csv - the collection lists a signed-in (free) MJL user downloads at
https://mjl.clarivate.com/collection-list-downloads (SCIE, SSCI, AHCI, ESCI).
The edition is taken from the file name (e.g. "wos-core_ESCI 2026-November-18.csv").
No scraping: Clarivate's site is never queried by this script.

Output: data/side/mjl.json  {journal_id: {"e": ["SCIE", ...], "c": [WoS categories]}, "_meta": {...}}
merge_side.py turns "e" into ix tags "WoS SCIE" | "WoS SSCI" | "WoS AHCI" | "WoS ESCI".
"""
from __future__ import annotations

import csv
import datetime as dt
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
EDS = ('SCIE', 'SSCI', 'AHCI', 'ESCI')


def norm_issn(s):
    s = re.sub(r'[^0-9Xx]', '', s or '').upper()
    return f'{s[:4]}-{s[4:]}' if len(s) == 8 else None


def col(row, *names):
    low = {k.strip().lower(): v for k, v in row.items() if k}
    for n in names:
        if n in low and low[n]:
            return low[n].strip()
    return ''


def main():
    files = sorted((DATA / 'mjl').glob('*.csv'))
    if not files:
        print('no MJL downloads in data/mjl - skipped')
        return
    by_issn, dates = {}, {}
    for f in files:
        ed = next((e for e in EDS if re.search(rf'\b{e}\b', f.name.replace('_', ' '), re.I)), None)
        if not ed:
            print('skip (edition not in file name):', f.name)
            continue
        m = re.search(r'(20\d\d)[-_ ]?([A-Za-z]+|\d\d)?', f.name)
        dates[ed] = m.group(0) if m else dt.date.fromtimestamp(f.stat().st_mtime).isoformat()  # no date in name: file time
        n = 0
        with f.open(encoding='utf-8-sig', newline='') as fh:
            for row in csv.DictReader(fh):
                cats = [c.strip() for c in re.split(r'\s*\|\s*|;', col(row, 'web of science categories')) if c.strip()]
                for k in (col(row, 'issn'), col(row, 'eissn', 'e-issn')):
                    if (i := norm_issn(k)):
                        r = by_issn.setdefault(i, {'e': set(), 'c': set()})
                        r['e'].add(ed)
                        r['c'].update(cats)
                n += 1
        print(f'{ed}: {n} titles from {f.name}')
    D = json.loads((DATA / 'jurnal_data.json').read_text(encoding='utf-8'))
    out, hit = {}, 0
    for j in D['j']:
        e, c = set(), set()
        for k in (j.get('ip'), j.get('ie')):
            if (i := norm_issn(k)) and i in by_issn:
                e |= by_issn[i]['e']
                c |= by_issn[i]['c']
        if e:
            out[j['id']] = {'e': [x for x in EDS if x in e], 'c': sorted(c)}
            hit += 1
    out['_meta'] = {'date': dt.date.today().isoformat(), 'lists': dates, 'matched': hit,
                    'src': 'https://mjl.clarivate.com/collection-list-downloads'}
    (DATA / 'side').mkdir(exist_ok=True)
    (DATA / 'side' / 'mjl.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f'matched {hit} atlas journals to WoS Core Collection')


if __name__ == '__main__':
    main()
