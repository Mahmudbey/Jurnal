#!/usr/bin/env python3
"""Enrich journals from the Elsevier Scopus Serial Title API.

Adds per journal (matched by ISSN / eISSN, 25 ISSNs per request):
  sc     Scopus source-id (also the SCImago id -> live links to scopus.com and scimagojr.com)
  cs     CiteScore (current, with year csy) and cst (CiteScore Tracker, year cty)
  snip   SNIP (latest year)       sjrS  SJR as reported by Scopus (cross-check)
  scv    [coverageStartYear, coverageEndYear]
  sca    Scopus subject areas (ASJC labels)
  scd    'discontinued?' heuristic: coverage ended before last year -> True
  scdt   date of the check

The key is read ONLY from the environment variable SCOPUS_API_KEY and sent only in the
X-ELS-APIKey header. It is never written to data, logs or the site.
Usage: SCOPUS_API_KEY=... python scripts/enrich_scopus.py [--max 40000] [--stale-days 25]
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import sys
import urllib.parse
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import nethttp  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
API = 'https://api.elsevier.com/content/serial/title'


def norm(i):
    i = (i or '').replace('-', '').strip().upper()
    return f'{i[:4]}-{i[4:]}' if len(i) == 8 else None


def latest(lst, key):
    try:
        v = (lst or {}).get(key) or []
        v = v if isinstance(v, list) else [v]
        v = [x for x in v if x.get('$') not in (None, '', 'null')]
        if not v:
            return None, None
        x = max(v, key=lambda x: int(x.get('@year') or 0))
        return float(x['$']), int(x.get('@year') or 0) or None
    except Exception:
        return None, None


def parse(e: dict, year: int) -> dict:
    out = {'sc': int(e['source-id']) if str(e.get('source-id', '')).isdigit() else None}
    cy = e.get('citeScoreYearInfoList') or {}
    for src, dst in (('citeScoreCurrentMetric', 'cs'), ('citeScoreTracker', 'cst')):
        try:
            out[dst] = float(cy[src]) if cy.get(src) not in (None, '') else None
        except (TypeError, ValueError):
            out[dst] = None
    out['csy'] = int(cy['citeScoreCurrentMetricYear']) if str(cy.get('citeScoreCurrentMetricYear', '')).isdigit() else None
    out['snip'], _ = latest(e.get('SNIPList'), 'SNIP')
    out['sjrS'], _ = latest(e.get('SJRList'), 'SJR')
    s, en = e.get('coverageStartYear'), e.get('coverageEndYear')
    out['scv'] = [int(s) if str(s).isdigit() else None, int(en) if str(en).isdigit() else None]
    out['sca'] = [a.get('$') for a in (e.get('subject-area') or []) if a.get('$')][:6]
    out['scd'] = bool(out['scv'][1] and out['scv'][1] < year - 1)
    out['sct'] = e.get('dc:title')
    return {k: v for k, v in out.items() if v not in (None, [], '')} | {'scd': out['scd']}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--max', type=int, default=40000)
    ap.add_argument('--stale-days', type=int, default=25)
    ap.add_argument('--date', default=dt.date.today().isoformat())
    a = ap.parse_args()
    key = os.environ.get('SCOPUS_API_KEY', '').strip()
    if not key:
        print('SCOPUS_API_KEY not set - skipping Scopus enrichment')
        return 0
    path = DATA / 'jurnal_data.json'
    D = json.loads(path.read_text(encoding='utf-8'))
    J = D['j']
    today = dt.date.fromisoformat(a.date)
    stale = (today - dt.timedelta(days=a.stale_days)).isoformat()
    todo = [j for j in J if (norm(j.get('ip')) or norm(j.get('ie'))) and (j.get('scdt') or '') < stale]
    todo.sort(key=lambda j: (j.get('scdt') or '', not j['id'].startswith('oak')))
    todo = todo[:a.max]
    print(f'Scopus: {len(todo)} journals to check')
    hdr = {'X-ELS-APIKey': key, 'Accept': 'application/json'}
    budget = nethttp.Budget(5)
    found = done = 0
    for k in range(0, len(todo), 25):
        chunk = todo[k:k + 25]
        idx = {}
        for j in chunk:
            for i in (norm(j.get('ip')), norm(j.get('ie'))):
                if i:
                    idx.setdefault(i, j)
        url = API + '?' + urllib.parse.urlencode({'issn': ','.join(idx), 'count': '200'}, safe=',')
        r = nethttp.get(url, headers=hdr, rate=6, budget=budget)
        if r is None:
            if budget.exhausted:
                print('  Scopus: quota/authorisation problem - stopping, data kept')
                break
            continue
        cand = {}
        for e in (r.get('serial-metadata-response') or {}).get('entry') or []:
            if 'error' in e:
                continue
            for i in {norm(e.get('prism:issn')), norm(e.get('prism:eIssn'))} - {None}:
                j = idx.get(i)
                if j is not None:
                    cand.setdefault(j['id'], (j, []))[1].append(e)
        for jid, (j, es) in cand.items():
            # one ISSN can map to several Scopus records (original + translation, old title):
            # prefer the record whose source-id equals the SCImago id, else the most recent coverage
            pick = [e for e in es if str(e.get('source-id')) == str(j.get('sid'))] if j.get('sid') else []
            e = pick[0] if pick else max(es, key=lambda e: int(e.get('coverageEndYear') or 0))
            for kk in ('sc', 'cs', 'cst', 'csy', 'snip', 'sjrS', 'scv', 'sca', 'scd', 'sct'):
                j.pop(kk, None)
            j.update(parse(e, today.year))
            if j.get('q') and j.get('scd'):
                j['scd'] = False  # listed with a current SJR quartile -> still covered
            found += 1
        for j in chunk:
            j['scdt'] = a.date
        done += len(chunk)
        if k // 25 % 40 == 0:
            print(f'  {done}/{len(todo)} matched {found}', flush=True)
            path.write_text(json.dumps(D, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    path.write_text(json.dumps(D, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(json.dumps({'checked': done, 'matched': found}))
    return 0


if __name__ == '__main__':
    sys.exit(main())
