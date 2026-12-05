#!/usr/bin/env python3
"""Scopus status from Elsevier's official Scopus source list (ext_list_*.csv / .xlsx export).

Input: data/scopus/ext_list_*.csv - the "Scopus Source List" that Elsevier publishes for download
(https://www.elsevier.com/products/scopus/content/content-policy-and-selection). Newest file wins.
No scraping and no API key: the file is placed in private storage by the operator (state.py inputs).

Output: data/side/scopuslist.json
  {journal_id: {"s": source_id, "a": 1|0 (Active), "d": 1 if "Discontinued by Scopus",
                "y": last coverage year, "t": source type}, "_meta": {...}}
Match: print ISSN or eISSN, exact 8-digit compare. Ambiguous matches (one atlas journal -> several
source ids) are dropped and counted, never guessed.
"""
from __future__ import annotations

import csv
import datetime as dt
import io
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
SRC = 'https://www.elsevier.com/products/scopus/content/content-policy-and-selection'


def norm_issn(s):
    s = re.sub(r'[^0-9Xx]', '', s or '').upper()
    return s if len(s) == 8 else None


def read_text(p: Path) -> str:
    b = p.read_bytes()
    try:
        return b.decode('utf-8-sig')
    except UnicodeDecodeError:  # Elsevier exports are often Windows-1252
        return b.decode('cp1252', errors='replace')


def col(row, *names):
    low = {(k or '').strip().lower(): v for k, v in row.items()}
    for n in names:
        if low.get(n):
            return low[n].strip()
    return ''


def last_year(cov: str):
    ys = [int(y) for y in re.findall(r'(?:19|20)\d\d', cov or '')]
    return max(ys) if ys else None


def load_list(f: Path):
    by_issn, rows = {}, 0
    for row in csv.DictReader(io.StringIO(read_text(f), newline='')):
        sid = col(row, 'sourcerecord id', 'source id')
        if not sid.isdigit():
            continue
        rows += 1
        rec = {'s': int(sid), 'a': 1 if col(row, 'active or inactive').lower() == 'active' else 0,
               't': col(row, 'source type')}
        if 'discontinued' in col(row, 'titles discontinued by scopus').lower():
            rec['d'] = 1
        if (y := last_year(col(row, 'coverage'))):
            rec['y'] = y
        for k in (col(row, 'issn'), col(row, 'eissn', 'e-issn')):
            if (i := norm_issn(k)):
                by_issn.setdefault(i, {})[rec['s']] = rec
    return by_issn, rows


def main():
    files = sorted((DATA / 'scopus').glob('ext_list*.csv'), key=lambda p: p.stat().st_mtime)
    if not files:
        print('no Scopus source list in data/scopus - skipped')
        return
    f = files[-1]
    by_issn, rows = load_list(f)
    D = json.loads((DATA / 'jurnal_data.json').read_text(encoding='utf-8'))
    out, hit, amb = {}, 0, 0
    for j in D['j']:
        cand = {}
        for k in (j.get('ip'), j.get('ie')):
            if (i := norm_issn(k)):
                cand.update(by_issn.get(i, {}))
        if len(cand) == 1:
            out[j['id']] = next(iter(cand.values()))
            hit += 1
        elif len(cand) > 1:
            amb += 1
    m = re.search(r'([A-Za-z]{3})[a-z]*[_ -]?(20\d\d)', f.stem)
    out['_meta'] = {'date': dt.date.today().isoformat(), 'file': f.name, 'list': ' '.join(m.groups()) if m else '',
                    'rows': rows, 'matched': hit, 'ambiguous': amb, 'src': SRC}
    (DATA / 'side').mkdir(exist_ok=True)
    (DATA / 'side' / 'scopuslist.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f'Scopus list {f.name}: {rows} sources; matched {hit}, ambiguous {amb}')


if __name__ == '__main__':
    main()
