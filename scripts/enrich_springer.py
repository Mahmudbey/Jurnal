#!/usr/bin/env python3
"""Publisher-stated editorial speed from Springer Nature journal pages (link.springer.com/journal/<id>).

Takes only "Submission to first decision (median)" (and "Submission to acceptance" if a page shows it).
The Journal Impact Factor shown on those pages is Clarivate-licensed and is deliberately NOT collected.
robots.txt of link.springer.com allows /journal*. Polite: --max per run, ~1.5 s between requests,
refreshed after --stale-days. Output data/side/springer.json {journal_id: {"fd": days, "ta": days?, "u": url, "d": date}}.
"""
from __future__ import annotations

import argparse
import datetime as dt
import html
import json
import os
import re
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
OUT = DATA / 'side' / 'springer.json'
_c = os.environ.get('CROSSREF_MAILTO', '').strip()
UA = 'JurnallarAtlasi/1.0 (+https://mahmudbey.github.io/Jurnal/' + ('; ' + _c if _c else '') + ')'


def get(url):
    for k in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=30) as r:
                return r.read().decode('utf-8', 'ignore')
        except urllib.error.HTTPError as e:
            if e.code in (403, 404, 410):
                return None
            time.sleep(5 * (k + 1))
        except Exception:
            time.sleep(5 * (k + 1))
    return None


def parse(page):
    t = re.sub(r'<script.*?</script>|<style.*?</style>', '', page, flags=re.S)
    t = re.sub(r'\|[\s|]*', '|', html.unescape(re.sub(r'<[^>]+>', '|', t)))
    r = {}
    m = re.search(r'Submission to first decision \(median\)\|(\d+)\s*days', t)
    if m:
        r['fd'] = int(m.group(1))
    m = re.search(r'Submission to acceptance \(median\)\|(\d+)\s*days', t)
    if m:
        r['ta'] = int(m.group(1))
    return r


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--max', type=int, default=800)
    ap.add_argument('--stale-days', type=int, default=90)
    ap.add_argument('--delay', type=float, default=1.5)
    ap.add_argument('--budget', type=int, default=1500, help='seconds; stop and save before the CI timeout')
    a = ap.parse_args()
    D = json.loads((DATA / 'jurnal_data.json').read_text(encoding='utf-8'))
    old = json.loads(OUT.read_text(encoding='utf-8')) if OUT.exists() else {}
    old.pop('_meta', None)
    today = dt.date.today()
    todo = []
    for j in D['j']:
        m = re.search(r'(?:link\.)?springer\.com/journal/(\d+)', j.get('site') or '')
        if not m:
            continue
        r = old.get(j['id'])
        if r and (today - dt.date.fromisoformat(r['d'])).days < a.stale_days:
            continue
        todo.append((0 if not r else 1, j['id'], f'https://link.springer.com/journal/{m.group(1)}'))
    todo.sort()
    hit = 0
    def save():
        out = dict(old)
        out['_meta'] = {'date': today.isoformat(), 'with_fd': sum(1 for v in old.values() if 'fd' in v), 'checked': len(old),
                        'src': 'link.springer.com journal pages (publisher-stated medians)'}
        OUT.parent.mkdir(exist_ok=True)
        OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        return out
    t0 = time.time()
    for i, (_, jid, url) in enumerate(todo[:a.max]):
        if time.time() - t0 > a.budget:
            break
        if i % 50 == 0:
            save()
        page = get(url)
        time.sleep(a.delay)
        rec = {'u': url, 'd': today.isoformat(), **(parse(page) if page else {})}
        old[jid] = rec
        hit += 'fd' in rec
    out = save()
    print(f'springer: checked {min(len(todo), a.max)}, with first-decision {hit}; total {out["_meta"]["with_fd"]}')


if __name__ == '__main__':
    main()
