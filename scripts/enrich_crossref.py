#!/usr/bin/env python3
"""Estimate issues per year from Crossref metadata (works published in the last full year).

Method, per journal (matched by ISSN):
  * journals with <= 800 articles/yr (OpenAlex) -> all works of the year (rows=1000), count distinct (volume, issue)
  * larger journals -> a random sample of 100 works; distinct issues in the sample (a lower bound; for
    monthly journals the chance of missing an issue is < 1%)
  * if most works carry no issue number -> continuous publication ('fc': true)
Results are stored as fe (estimate), fem ('all'|'sample'), fc, fed (date). Hand-entered `f` is never overwritten.

Crossref polite pool allows 10 req/s with 3 concurrent requests; this script stays under that.
Usage: python scripts/enrich_crossref.py [--codes 01,05] [--max 5000] [--stale-days 120]
"""
from __future__ import annotations

import argparse
import concurrent.futures as cf
import datetime as dt
import json
import os
import sys
import threading
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
MAIL = os.environ.get('CROSSREF_MAILTO', 'jurnallar-atlasi@users.noreply.github.com')
_lock = threading.Lock()
_last = [0.0]


def _throttle(rate=7.0):
    with _lock:
        wait = _last[0] + 1.0 / rate - time.monotonic()
        if wait > 0:
            time.sleep(wait)
        _last[0] = time.monotonic()


def query(issn: str, year: int, sample: bool):
    q = {'filter': f'from-pub-date:{year}-01-01,until-pub-date:{year}-12-31', 'select': 'issue,volume,published-print', 'mailto': MAIL}
    q['sample' if sample else 'rows'] = '100' if sample else '1000'
    url = f'https://api.crossref.org/journals/{issn}/works?' + urllib.parse.urlencode(q, safe=':,')
    for attempt in range(4):
        _throttle()
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': f'jurnallar-atlasi/1.0 (mailto:{MAIL})'}), timeout=60) as r:
                m = json.loads(r.read())['message']
            return m.get('total-results', 0), m.get('items', [])
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None, []
            time.sleep(2 ** attempt)
        except Exception:
            time.sleep(2 ** attempt)
    return None, []


def estimate(j: dict, year: int):
    issns = [j[k] for k in ('ip', 'ie') if j.get(k)]
    big = (j.get('wy') or 0) > 800
    for issn in issns:
        total, items = query(issn, year, big)
        if total:
            py = lambda x: ((x.get('published-print') or {}).get('date-parts') or [[None]])[0][0]
            printed = [x for x in items if py(x)]
            if len(printed) >= 0.5 * len(items):   # count issues by print year: online-first papers of next year's issues are excluded
                items = [x for x in printed if py(x) == year] or items
            with_issue = [(x.get('volume'), x.get('issue')) for x in items if x.get('issue')]
            res = {'fen': total, 'fem': 'sample' if big else 'all'}
            if len(with_issue) < 0.5 * len(items):
                res.update(fc=True, fe=None)
            else:
                n = len(set(with_issue))
                # one 'issue' per volume with hundreds of papers = continuous publication (e.g. Scientific Reports)
                if n <= 2 and (j.get('wy') or total) > 400:
                    res.update(fc=True, fe=None)
                else:
                    res.update(fc=False, fe=n, fvol=len({v for v, _ in with_issue if v}))
            return res
    return {'fen': 0}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--codes', default='', help='only journals with these field codes, e.g. 01,05')
    ap.add_argument('--max', type=int, default=6000, help='max journals per run (rotating, oldest first)')
    ap.add_argument('--stale-days', type=int, default=120)
    ap.add_argument('--workers', type=int, default=3)
    ap.add_argument('--budget', type=int, default=0, help='stop after N seconds and save (0 = no limit)')
    ap.add_argument('--date', default=dt.date.today().isoformat())
    a = ap.parse_args()
    year = int(a.date[:4]) - 1
    d = json.loads((DATA / 'jurnal_data.json').read_text(encoding='utf-8'))
    J = d['j']
    codes = set(filter(None, a.codes.split(',')))
    cut = (dt.date.fromisoformat(a.date) - dt.timedelta(days=a.stale_days)).isoformat()
    code_of = lambda j: {c if isinstance(c, str) else c[0] for c in j.get('cd', []) if c}
    todo = [j for j in J if (j.get('ip') or j.get('ie')) and (j.get('fed') or '') < cut
            and (not codes or code_of(j) & codes) and (j.get('wy') or j['t'] != 'I')]
    todo.sort(key=lambda j: (j.get('fed') or '', -(j.get('wy') or 0)))
    todo = todo[:a.max]
    print(f'journals to check: {len(todo)} (year {year})', flush=True)
    done = 0
    t0 = time.time()
    with cf.ThreadPoolExecutor(a.workers) as ex:
        futs = {ex.submit(estimate, j, year): j for j in todo}
        for f in cf.as_completed(futs):
            if a.budget and time.time() - t0 > a.budget:
                print(f'budget reached after {done}', flush=True)
                for g in futs: g.cancel()
                break
            j = futs[f]
            try:
                r = f.result()
            except Exception as e:
                print('err', j['id'], e, file=sys.stderr); continue
            for k in ('fe', 'fem', 'fc', 'fen', 'fvol'):
                j.pop(k, None)
            j.update({k: v for k, v in r.items() if v is not None})
            j['fed'] = a.date
            done += 1
            if done % 500 == 0:
                print(f'  {done}/{len(todo)} {time.time() - t0:.0f}s', flush=True)
                (DATA / 'jurnal_data.json').write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    st = {'checked': done, 'with_estimate': sum(1 for j in J if j.get('fe')), 'continuous': sum(1 for j in J if j.get('fc'))}
    d['meta']['crossref'] = {'date': a.date, 'year': year, **st}
    src = [s for s in d['meta'].get('sources', []) if s.get('k') != 'crossref']
    src.append({'k': 'crossref', 'n': 'Crossref (yillik sonlar soni bahosi)', 'u': 'https://www.crossref.org', 'd': a.date})
    d['meta']['sources'] = src
    (DATA / 'jurnal_data.json').write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(json.dumps(st))


if __name__ == '__main__':
    import urllib.error  # noqa: F401
    sys.exit(main())
