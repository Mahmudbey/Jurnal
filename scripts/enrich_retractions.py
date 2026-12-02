#!/usr/bin/env python3
"""Retraction Watch (Crossref open dataset) -> per-journal retraction statistics + country/institution aggregates.

Source: https://gitlab.com/crossref/retraction-watch-data (Crossref made the database publicly available, Sept 2023).
Only RetractionNature == "Retraction" is counted (corrections / expressions of concern are listed separately as "eoc").
Journal matching: normalised journal title against atlas titles (n, ne, Scopus title sct); ambiguous titles
(matching more than one atlas journal) are skipped.
Author-level statistics are deliberately NOT produced (individual reputations; names are not normalised).

Output: data/side/retractions.json
  {journal_id: {"n": retractions, "eoc": expressions of concern, "y": {year: n}, "r": [[reason, n] x5], "last": "YYYY-MM-DD"},
   "_meta": {date, total, matched, countries: [[c, n]], uz_inst: [[inst, n]], reasons: [[r, n]], by_year: {y: n}}}
"""
from __future__ import annotations

import collections
import csv
import datetime as dt
import io
import json
import re
import sys
import unicodedata
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
URL = 'https://gitlab.com/crossref/retraction-watch-data/-/raw/main/retraction_watch.csv'
csv.field_size_limit(10 ** 8)


def norm(s):
    s = unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode().lower()
    s = re.sub(r'\(.*?\)', ' ', s).replace('&', ' and ')
    s = re.sub(r'^the\s+', '', re.sub(r'[^a-z0-9]+', ' ', s)).strip()
    return s


def date(s):
    m = re.match(r'(\d+)/(\d+)/(\d{4})', s or '')
    return f'{m.group(3)}-{int(m.group(1)):02d}-{int(m.group(2)):02d}' if m else ''


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else None
    raw = Path(src).read_bytes() if src else urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'JurnallarAtlasi/1.0'}), timeout=300).read()
    rows = list(csv.DictReader(io.StringIO(raw.decode('utf-8', 'ignore'))))
    D = json.loads((DATA / 'jurnal_data.json').read_text(encoding='utf-8'))
    title = collections.defaultdict(set)
    for j in D['j']:
        for k in (j.get('n'), j.get('ne'), j.get('sct')):
            if k and len(norm(k)) >= 6:
                title[norm(k)].add(j['id'])
    per = collections.defaultdict(lambda: {'n': 0, 'eoc': 0, 'y': collections.Counter(), 'r': collections.Counter(), 'last': ''})
    countries, uz_inst, reasons, by_year = collections.Counter(), collections.Counter(), collections.Counter(), collections.Counter()
    total = 0
    doimap = {}
    for r in rows:
        nature = (r.get('RetractionNature') or '').strip()
        is_ret = nature == 'Retraction'
        od = (r.get('OriginalPaperDOI') or '').strip().lower()
        if od.startswith('10.') and nature in ('Retraction', 'Expression of concern'):
            doimap[od] = ('R' if is_ret else 'E') + (date(r.get('RetractionDate')) or '')[:4]
        d = date(r.get('RetractionDate'))
        if is_ret:
            total += 1
            if d:
                by_year[d[:4]] += 1
            rs = [x.strip().lstrip('+') for x in (r.get('Reason') or '').split(';') if x.strip()]
            for x in rs:
                reasons[x] += 1
            cs = sorted({c.strip() for c in (r.get('Country') or '').split(';') if c.strip() and c.strip() != 'Unknown'})
            for c in cs:
                countries[c] += 1
            if 'Uzbekistan' in cs:
                for inst in (r.get('Institution') or '').split(';'):
                    if 'uzbekistan' in inst.lower():
                        segs = [x.strip() for x in inst.split(',')]
                        name = next((x for x in segs if re.search(r'Universit|Institut|Academ|Cent(er|re)|College|School|Hospital', x, re.I)), segs[0])
                        if name:
                            uz_inst[name[:120]] += 1
        ids = title.get(norm(r.get('Journal')))
        if not ids or len(ids) != 1:
            continue
        p = per[next(iter(ids))]
        if is_ret:
            p['n'] += 1
            if d:
                p['y'][d[:4]] += 1
                p['last'] = max(p['last'], d)
            for x in [x.strip().lstrip('+') for x in (r.get('Reason') or '').split(';') if x.strip()]:
                p['r'][x] += 1
        elif nature == 'Expression of concern':
            p['eoc'] += 1
    out = {}
    for jid, p in per.items():
        if p['n'] or p['eoc']:
            out[jid] = {'n': p['n'], 'eoc': p['eoc'], 'y': dict(sorted(p['y'].items())), 'r': p['r'].most_common(5), 'last': p['last']}
    out['_meta'] = {'date': dt.date.today().isoformat(), 'total': total, 'matched': len(out),
                    'countries': countries.most_common(40), 'uz_total': countries.get('Uzbekistan', 0),
                    'uz_inst': uz_inst.most_common(40), 'reasons': reasons.most_common(15),
                    'by_year': dict(sorted(by_year.items())[-25:]),
                    'src': URL, 'note': 'Retraction Watch database, made openly available by Crossref'}
    (DATA / 'side').mkdir(exist_ok=True)
    (DATA / 'side' / 'retractions.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    (DATA / 'side' / 'rw_dois.json').write_text(json.dumps(doimap, separators=(',', ':')), encoding='utf-8')
    print(f'retractions: DOIs {len(doimap)}; ', end='')
    print(f'retractions: {total} retractions, matched {len(out) - 1} atlas journals; Uzbekistan {countries.get("Uzbekistan", 0)}')


if __name__ == '__main__':
    main()
