#!/usr/bin/env python3
"""Scientific capacity ("Ilmiy salohiyat") from official open registries — aggregates only, no personal data stored.

1. OAK open data (oak.uz/ochiq-malumotlar): degree registries (PhD, DSc) and rank registries (dotsent, professor,
   katta ilmiy xodim) via the site's public JSON endpoint /api/ochiq-malumotlar/<kind>/<n>?sahifa=<p>.
   Registries: 1 = received, 2 = suspended, 3 = rejected, 4 = approved. Coverage: from 04.01.2025 (registry start).
   Columns: No, full name, type, field of science, date. Names are read only to count and are never written out.
2. Academy of Sciences (academy.uz): full members (akademiklar) — counts by election year and speciality.

Output data/side/capacity.json:
 {"oak": {"degree": {"4": {"total", "by_type", "by_field", "by_field_type", "by_month", "by_month_type"}, "1": {...}, ...},
          "rank": {...}}, "academy": {"total", "by_year", "by_spec"}, "date", "src"}
"""
from __future__ import annotations

import collections
import datetime as dt
import html
import json
import re
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'data' / 'side' / 'capacity.json'
UA = 'Mozilla/5.0 (compatible; JurnallarAtlasi/1.0; +https://mahmudbey.github.io/Jurnal/)'


def get(url, as_json=True):
    for k in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=40) as r:
                b = r.read().decode('utf-8', 'ignore')
                return json.loads(b) if as_json else b
        except Exception:
            time.sleep(3 * (k + 1))
    return None


def oak_registry(kind, n):
    first = get(f'https://oak.uz/api/ochiq-malumotlar/{kind}/{n}?sahifa=1')
    if not first or 'rows' not in first:
        return None
    last = int(first.get('lastPage') or 1)
    by_type, by_field, by_ft, by_month = collections.Counter(), collections.Counter(), collections.Counter(), collections.Counter()
    by_mt = collections.Counter()  # 'YYYY-MM|type' for stacked monthly charts
    seen = 0
    for p in range(1, last + 1):
        d = first if p == 1 else get(f'https://oak.uz/api/ochiq-malumotlar/{kind}/{n}?sahifa={p}')
        if not d:
            continue
        for row in d.get('rows', []):
            if len(row) < 5:
                continue
            typ, field, date = row[2].strip(), row[3].strip(), row[4].strip()
            by_type[typ] += 1
            by_field[field] += 1
            by_ft[f'{field}|{typ}'] += 1
            m = re.match(r'(\d{2})\.(\d{2})\.(\d{4})', date)
            if m:
                by_month[f'{m.group(3)}-{m.group(2)}'] += 1
                by_mt[f'{m.group(3)}-{m.group(2)}|{typ}'] += 1
            seen += 1
        time.sleep(0.4)
    return {'total': int(first.get('total') or seen), 'counted': seen, 'by_type': dict(by_type.most_common()),
            'by_field': dict(by_field.most_common()), 'by_field_type': dict(by_ft), 'by_month': dict(sorted(by_month.items())),
            'by_month_type': dict(sorted(by_mt.items())),
            'columns': first.get('columns')}


def academy():
    by_year, by_spec, total, seen = collections.Counter(), collections.Counter(), 0, set()
    for p in range(1, 15):
        t = get(f'https://academy.uz/uz/academics?page={p}', as_json=False)
        if not t:
            break
        x = html.unescape(re.sub(r'<[^>]+>', '|', re.sub(r'<script.*?</script>|<style.*?</style>', '', t, flags=re.S)))
        x = re.sub(r'[\s|]*\|[\s|]*', '|', x)
        items = re.findall(r'\|([^|]{5,80})\|Tug.ilgan kun[^|]*\|[^|]*\|Saylov yili\s*:\s*(\d{4})\s*y\.\|Mutaxassisligi:\s*([^|]*)', x)
        new = [(n, y, sp) for n, y, sp in items if n not in seen]
        if not new:
            break
        for name, y, spec in new:
            seen.add(name)
            total += 1
            by_year[y] += 1
            spec = spec.strip().rstrip('.').strip().capitalize()
            by_spec[spec or '—'] += 1
        time.sleep(0.5)
    return {'total': total, 'by_year': dict(sorted(by_year.items())), 'by_spec': dict(by_spec.most_common(40)),
            'src': 'https://academy.uz/uz/academics/members'}


def main():
    res = {'oak': {'degree': {}, 'rank': {}}, 'date': dt.date.today().isoformat(),
           'src': {'oak': 'https://oak.uz/ochiq-malumotlar', 'academy': 'https://academy.uz/uz/academics/members'},
           'note': 'OAK registries start on 04.01.2025; counts are approvals in that period, not the whole national stock.'}
    for kind in ('degree', 'rank'):
        for n in ('4', '1', '2', '3'):
            r = oak_registry(kind, n)
            if r:
                res['oak'][kind][n] = r
                print(kind, n, r['total'], r['by_type'])
    res['academy'] = academy()
    print('academy', res['academy']['total'])
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(res, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')


if __name__ == '__main__':
    main()
