#!/usr/bin/env python3
"""Empirical editorial timelines from Crossref article metadata.

For each journal (by ISSN) up to 150 recent articles (last ~2 years) are read with
`assertion` (received / revised / accepted / first_online, deposited by e.g. Springer Nature,
Taylor & Francis, Wiley, IOP, Pleiades, BMC) and `published-online` / `published-print`.

Stages (days), each stored as [p10, median, p90, n] when n >= 5:
  ra   received -> accepted       (peer review incl. revisions)
  rr   received -> first revision (≈ first decision round)
  ao   accepted -> online         (production)
  ro   received -> online         (total, submission to publication)
  op   online   -> print issue    (wait for an issue; only journals with print/issue dates)
p10..p90 is reported as the min-max range shown to users ("80% of articles fall in this range").
Output: data/side/timeline.json {journal_id: {stage: [...], 'n': items, 'd': date}}
Usage: python scripts/enrich_timeline.py [--max 4000] [--stale-days 90] [--workers 3] [--only-oak]
"""
from __future__ import annotations

import argparse
import concurrent.futures as cf
import datetime as dt
import json
import os
import statistics
import sys
import threading
import urllib.parse
from pathlib import Path

from dateutil import parser as dparse

sys.path.insert(0, str(Path(__file__).resolve().parent))
import nethttp  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
OUT = DATA / 'side' / 'timeline.json'
MAIL = os.environ.get('CROSSREF_MAILTO', 'jurnallar-atlasi@users.noreply.github.com')
NAMES = {'received': 'r', 'date_received': 'r', 'revised': 'v', 'date_revised': 'v',
         'accepted': 'a', 'date_accepted': 'a', 'first_online': 'o', 'published_online': 'o'}


def norm(i):
    i = (i or '').replace('-', '').strip().upper()
    return f'{i[:4]}-{i[4:]}' if len(i) == 8 else None


def pdate(s):
    try:
        d = dparse.parse(str(s), fuzzy=True, default=dt.datetime(1900, 1, 1)).date()
        return d if 1990 < d.year < 2100 else None
    except Exception:
        return None


def parts(p):
    try:
        dp = (p or {}).get('date-parts')[0]
        return dt.date(dp[0], dp[1] if len(dp) > 1 else 1, dp[2] if len(dp) > 2 else 1), len(dp)
    except Exception:
        return None, 0


def stats(xs):
    xs = sorted(x for x in xs if 0 <= x <= 1500)
    if len(xs) < 5:
        return None
    q = lambda f: xs[min(len(xs) - 1, max(0, round(f * (len(xs) - 1))))]
    return [q(0.1), int(statistics.median(xs)), q(0.9), len(xs)]


def journal(issn: str, since: str, budget):
    q = {'filter': f'from-pub-date:{since}', 'rows': '150',
         'select': 'assertion,published-online,published-print', 'mailto': MAIL}
    url = f'https://api.crossref.org/journals/{issn}/works?' + urllib.parse.urlencode(q, safe=':,')
    import time as _t
    t0 = _t.monotonic()
    r = nethttp.get(url, headers=nethttp.crossref_headers(MAIL), rate=nethttp.CROSSREF_LIST_RATE, budget=budget, timeout=20, retries=3, max_wait=20)
    if os.environ.get('TL_DEBUG') and _t.monotonic() - t0 > 8:
        print(f'  slow {issn} {_t.monotonic() - t0:.0f}s ok={r is not None}', flush=True)
    if r is None:
        return None
    S = {k: [] for k in ('ra', 'rr', 'ao', 'ro', 'op')}
    items = r.get('message', {}).get('items', [])
    for it in items:
        d = {}
        for a in it.get('assertion') or []:
            k = NAMES.get((a.get('name') or '').lower())
            if k and k not in d:
                v = pdate(a.get('value'))
                if v:
                    d[k] = v
        on, _ = parts(it.get('published-online'))
        pr, prn = parts(it.get('published-print'))
        d.setdefault('o', on)
        if 'r' in d and 'a' in d:
            S['ra'].append((d['a'] - d['r']).days)
        if 'r' in d and 'v' in d:
            S['rr'].append((d['v'] - d['r']).days)
        if 'a' in d and d.get('o'):
            S['ao'].append((d['o'] - d['a']).days)
        if 'r' in d and d.get('o'):
            S['ro'].append((d['o'] - d['r']).days)
        if d.get("o") and pr and prn >= 2:
            S['op'].append((pr - d['o']).days)
    res = {k: s for k, v in S.items() if (s := stats(v))}
    return res, len(items)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--max', type=int, default=4000)
    ap.add_argument('--stale-days', type=int, default=90)
    ap.add_argument('--workers', type=int, default=nethttp.CROSSREF_WORKERS)
    ap.add_argument('--only-oak', action='store_true')
    ap.add_argument('--codes', default='')
    ap.add_argument('--date', default=dt.date.today().isoformat())
    a = ap.parse_args()
    J = json.loads((DATA / 'jurnal_data.json').read_text(encoding='utf-8'))['j']
    OUT.parent.mkdir(exist_ok=True)
    out = json.loads(OUT.read_text(encoding='utf-8')) if OUT.exists() else {}
    today = dt.date.fromisoformat(a.date)
    stale = (today - dt.timedelta(days=a.stale_days)).isoformat()
    since = f'{today.year - 2}-01-01'
    codes = tuple(c.strip() for c in a.codes.split(',') if c.strip())

    def want(j):
        if not (norm(j.get('ip')) or norm(j.get('ie'))):
            return False
        if a.only_oak and not j['id'].startswith('oak'):
            return False
        if codes:
            cs = [(c[0] if isinstance(c, list) else c) for c in j.get('cd') or []]
            if not any(str(c).startswith(codes) for c in cs) and not j['id'].startswith('oak'):
                return False
        return (out.get(j['id'], {}).get('d') or '') < stale

    todo = sorted((j for j in J if want(j)), key=lambda j: (out.get(j['id'], {}).get('d') or '', not j['id'].startswith('oak'), -(j.get('wy') or 0)))[:a.max]
    print(f'timeline: {len(todo)} journals', flush=True)
    budget = nethttp.Budget(10)
    lock = threading.Lock()
    done = [0]

    def work(j):
        if budget.exhausted:
            return
        res = None
        for i in (norm(j.get('ip')), norm(j.get('ie'))):
            if i:
                res = journal(i, since, budget)
                if res and res[1]:
                    break
        with lock:
            if res is not None:
                st, n = res
                out[j['id']] = {**st, 'n': n, 'd': a.date}
            done[0] += 1
            if done[0] % 100 == 0:
                OUT.write_text(json.dumps(out, separators=(',', ':')), encoding='utf-8')
                print(f'  {done[0]}/{len(todo)}  with_review={sum(1 for v in out.values() if "ra" in v)}', flush=True)

    with cf.ThreadPoolExecutor(a.workers) as ex:
        list(ex.map(work, todo))
    OUT.write_text(json.dumps(out, separators=(',', ':')), encoding='utf-8')
    print(json.dumps({'journals': len(out), 'ra': sum(1 for v in out.values() if 'ra' in v),
                      'ao': sum(1 for v in out.values() if 'ao' in v), 'op': sum(1 for v in out.values() if 'op' in v)}))
    return 0


if __name__ == '__main__':
    sys.exit(main())
