#!/usr/bin/env python3
"""Submission facts from the DOAJ public journal CSV (https://doaj.org/csv, CC0).

Writes data/side/doaj.json  {journal_id: {...}}  with, when DOAJ states them:
  rvD   review process (e.g. 'Double anonymous peer review')
  wkD   average weeks from submission to publication
  guide URL of the journal's instructions for authors
  rvU   URL describing the review process      apcU  APC information URL
  lic   licence (e.g. 'CC BY')    cpy  author retains copyright (bool)
  plag  plagiarism screening (bool)   wav  waiver policy (bool)   ofee other fees (bool)
  pres  preservation services    dep  deposit policy directory    pid  persistent ids
  lgs   languages accepted for manuscripts    doajU  DOAJ record URL
  apcD  APC as stated by DOAJ (text)
Usage: python scripts/enrich_doaj.py [--csv raw/doaj.csv]   (downloads when the file is missing)
"""
from __future__ import annotations

import argparse
import csv
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import nethttp  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
csv.field_size_limit(10 ** 8)


def norm(i):
    i = (i or '').replace('-', '').strip().upper()
    return f'{i[:4]}-{i[4:]}' if len(i) == 8 else None


def yes(v):
    v = (v or '').strip().lower()
    return True if v == 'yes' else False if v == 'no' else None


def url(v):
    v = (v or '').strip()
    return v if v.startswith('http') else None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--csv', default=str(ROOT / 'raw' / 'doaj.csv'))
    a = ap.parse_args()
    p = Path(a.csv)
    if not p.exists():
        p.parent.mkdir(parents=True, exist_ok=True)
        body = nethttp.get('https://doaj.org/csv', raw=True, timeout=300, rate=1)
        if not body:
            print('DOAJ CSV unavailable - skipping')
            return 0
        p.write_bytes(body)
    J = json.loads((DATA / 'jurnal_data.json').read_text(encoding='utf-8'))['j']
    by = {}
    for j in J:
        for i in (norm(j.get('ip')), norm(j.get('ie'))):
            if i:
                by.setdefault(i, j['id'])
    out = {}
    with p.open(encoding='utf-8-sig', newline='') as f:
        for r in csv.DictReader(f):
            jid = by.get(norm(r.get('Journal ISSN (print version)'))) or by.get(norm(r.get('Journal EISSN (online version)')))
            if not jid:
                continue
            wk = (r.get('Average number of weeks between article submission and publication') or '').strip()
            rec = {
                'rvD': (r.get('Review process') or '').strip() or None,
                'wkD': int(wk) if wk.isdigit() and 0 < int(wk) < 260 else None,
                'guide': url(r.get("URL for journal's instructions for authors")),
                'rvU': url(r.get('Review process information URL')),
                'apcU': url(r.get('APC information URL')),
                'apcD': (r.get('APC amount') or '').strip() or None,
                'lic': (r.get('Journal license') or '').strip() or None,
                'cpy': yes(r.get('Author holds copyright without restrictions')),
                'plag': yes(r.get('Journal plagiarism screening policy')),
                'wav': yes(r.get('Journal waiver policy (for developing country authors etc)')),
                'ofee': yes(r.get('Has other fees')),
                'pres': (r.get('Preservation Services') or '').strip() or None,
                'dep': (r.get('Deposit policy directory') or '').strip() or None,
                'pid': (r.get('Persistent article identifiers') or '').strip() or None,
                'lgs': (r.get('Languages in which the journal accepts manuscripts') or '').strip() or None,
                'doajU': url(r.get('URL in DOAJ')),
                'aims': url(r.get("URL for journal's aims & scope")),
                'board': url(r.get('URL for the Editorial Board page')),
            }
            out[jid] = {k: v for k, v in rec.items() if v is not None}
    (DATA / 'side').mkdir(exist_ok=True)
    (DATA / 'side' / 'doaj.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(json.dumps({'doaj_matched': len(out), 'with_weeks': sum(1 for v in out.values() if 'wkD' in v),
                      'with_guide': sum(1 for v in out.values() if 'guide' in v)}))
    return 0


if __name__ == '__main__':
    sys.exit(main())
