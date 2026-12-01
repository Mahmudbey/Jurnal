#!/usr/bin/env python3
"""MDPI journal home pages state official medians:
   "<N> days Submission to First Decision"  and  "<N> days Acceptance to Publication".
Writes data/side/mdpi.json {journal_id: {'fdM': days, 'apM': days, 'src': url, 'd': date}}
"""
from __future__ import annotations

import datetime as dt
import html
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import nethttp  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'


def main():
    J = json.loads((DATA / 'jurnal_data.json').read_text(encoding='utf-8'))['j']
    out = {}
    budget = nethttp.Budget(8)
    for j in J:
        m = re.search(r'mdpi\.com/journal/([a-z0-9-]+)', j.get('site') or '', re.I)
        if not m:
            continue
        u = f'https://www.mdpi.com/journal/{m.group(1).lower()}'
        b = nethttp.get(u, raw=True, rate=1.5, budget=budget, headers={'User-Agent': 'Mozilla/5.0 (compatible; jurnallar-atlasi)'})
        if budget.exhausted:
            break
        if not b:
            continue
        t = html.unescape(re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', b.decode('utf-8', 'ignore'))))
        fd = re.search(r'([\d.]+)\s*days\s*Submission to First Decision', t)
        apub = re.search(r'([\d.]+)\s*days\s*Acceptance to Publication', t)
        if fd or apub:
            out[j['id']] = {k: v for k, v in {'fdM': float(fd.group(1)) if fd else None,
                                              'apM': float(apub.group(1)) if apub else None,
                                              'src': u, 'd': dt.date.today().isoformat()}.items() if v is not None}
    (DATA / 'side').mkdir(exist_ok=True)
    (DATA / 'side' / 'mdpi.json').write_text(json.dumps(out, separators=(',', ':')), encoding='utf-8')
    print(json.dumps({'mdpi': len(out)}))


if __name__ == '__main__':
    main()
