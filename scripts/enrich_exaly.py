#!/usr/bin/env python3
"""Open journal metrics from exaly.com (CC BY-SA 4.0; robots.txt allows all crawlers).

exaly is an independent citation index: its "2-year impact" is NOT Clarivate's Journal Impact Factor.
Matching: exaly journal sitemaps give id + title slug; a candidate is accepted only when the page's
schema.org Periodical ISSN equals the atlas journal's print or e-ISSN.

Rotating and polite: --max journals per run (default 1500), ~1.2 s between requests, entries refreshed
after --stale-days. Output data/side/exaly.json {journal_id: {...}, "_meta": {...}}; merge_side.py -> j.ex
  x   exaly journal id          u   page path
  h   h-index      hp  top %    i2  latest 2-year impact   i2p top %   i2y year
  e   e-Score      ep  top %    sp  publication speed, days            spp top %
  np  publications              nc  citations               dv  exaly data version   d checked date
Contact for the User-Agent comes from env CROSSREF_MAILTO (optional).
"""
from __future__ import annotations

import argparse
import datetime as dt
import html
import json
import os
import re
import time
import unicodedata
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
OUT = DATA / 'side' / 'exaly.json'
BASE = 'https://exaly.com'
_c = os.environ.get('CROSSREF_MAILTO', '').strip()
UA = 'JurnallarAtlasi/1.0 (+https://mahmudbey.github.io/Jurnal/' + ('; ' + _c if _c else '') + ')'
NOMATCH = 'none'


def get(url, tries=3):
    for k in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.read().decode('utf-8', 'ignore')
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            time.sleep(5 * (k + 1))
        except Exception:
            time.sleep(5 * (k + 1))
    return None


def slug(s):
    s = unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode().lower()
    s = s.replace('&', ' and ')
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


def issn(s):
    s = re.sub(r'[^0-9Xx]', '', s or '').upper()
    return f'{s[:4]}-{s[4:]}' if len(s) == 8 else None


def num(s):
    s = s.strip().replace(',', '')
    m = re.match(r'([\d.]+)\s*([KM]?)', s)
    if not m:
        return None
    v = float(m.group(1)) * {'': 1, 'K': 1e3, 'M': 1e6}[m.group(2)]
    return int(v) if v >= 100 or v == int(v) else v


def parse(page):
    m = re.search(r'"@type":"Periodical".*?"issn":\[([^\]]*)\]', page)
    iss = set(re.findall(r'\d{4}-\d{3}[\dX]', m.group(1))) if m else set()
    r = {}
    for blk in re.findall(r'<div class="num"[^>]*>(.*?)</div></div>', page, re.S):
        val = re.search(r'num1 gfont2">(?:<a[^>]*>)?([^<]+)', blk)
        top = re.search(r'\(top (\d+)%\)', blk)
        lab = html.unescape(re.sub(r'<[^>]+>', '', blk.split('num2')[-1])).lower()
        if not val:
            continue
        v, tp = val.group(1), int(top.group(1)) if top else None
        if 'publications' in lab:
            r['np'] = num(v)
        elif 'citations' in lab:
            r['nc'] = num(v)
        elif 'index' in lab:
            r['h'], r['hp'] = num(v), tp
        elif 'e-score' in lab:
            r['e'], r['ep'] = num(v), tp
        elif '2-year' in lab:
            r['i2'], r['i2p'] = num(v), tp
        elif 'speed' in lab:
            r['sp'], r['spp'] = num(v.replace('days', '')), tp
    dv = re.search(r'data version (\d{4}-\d\d-\d\d)', page)
    if dv:
        r['dv'] = dv.group(1)
    return iss, {k: v for k, v in r.items() if v is not None}


def sitemap():
    idx = {}
    for i in range(1, 50):
        x = get(f'{BASE}/sitemaps/journals-{i}.xml')
        if not x:
            break
        for jid, sl in re.findall(r'<loc>https://exaly\.com/journal/(\d+)/([^<]+)</loc>', x):
            idx.setdefault(sl, []).append(jid)
        time.sleep(1)
    return idx


def save(old, today):
    out = dict(old)
    out['_meta'] = {'date': today.isoformat(), 'matched': sum(1 for r in old.values() if r.get('x') != NOMATCH),
                    'checked': len(old), 'src': BASE, 'license': 'CC BY-SA 4.0'}
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--max', type=int, default=1500)
    ap.add_argument('--stale-days', type=int, default=120)
    ap.add_argument('--delay', type=float, default=1.2)
    a = ap.parse_args()
    D = json.loads((DATA / 'jurnal_data.json').read_text(encoding='utf-8'))
    old = json.loads(OUT.read_text(encoding='utf-8')) if OUT.exists() else {}
    old.pop('_meta', None)
    today = dt.date.today()
    idx = sitemap()
    if not idx:
        print('exaly sitemap unavailable - skipped')
        return

    def due(j):
        r = old.get(j['id'])
        if not r:
            return 0
        if r.get('x') not in (None, NOMATCH) and 'hist' not in r:
            return 1  # backfill the yearly series
        age = (today - dt.date.fromisoformat(r.get('d', '2000-01-01'))).days
        return age if age >= a.stale_days * (3 if r.get('x') == NOMATCH else 1) else None

    # priority: never checked, OAK list, Scopus-indexed, then oldest
    todo = [j for j in D['j'] if (j.get('ip') or j.get('ie')) and due(j) is not None]
    todo.sort(key=lambda j: (j['id'] in old, j.get('pv') is None, not j.get('sc'), -(due(j) or 0)))
    done = hit = 0
    for j in todo[:a.max]:
        want = {x for x in (issn(j.get('ip')), issn(j.get('ie'))) if x}
        cands = []
        for t in (j.get('sct'), j.get('ne'), j.get('n')):
            for jid in idx.get(slug(t), []):
                if all(jid != c[0] for c in cands):
                    cands.append((jid, slug(t)))
        rec = {'x': NOMATCH, 'd': today.isoformat()}
        for jid, sl in cands[:3]:
            page = get(f'{BASE}/journal/{jid}/{sl}')
            time.sleep(a.delay)
            if not page:
                continue
            iss, m = parse(page)
            if iss & want:
                rec = {'x': jid, 'u': f'/journal/{jid}/{sl}', **m, 'd': today.isoformat()}
                try:
                    g = json.loads(get(f'{BASE}/journal/{jid}/2-year-impact/graph-data.json') or '[]')
                    if g:
                        rec['i2y'] = g[-1].get('Year')
                        rec['hist'] = [[x.get('Year'), x.get('2-Year Impact'), x.get('Percentile')] for x in g[-12:]]
                except ValueError:
                    pass
                time.sleep(a.delay)
                hit += 1
                break
        old[j['id']] = rec
        done += 1
        if done % 100 == 0:
            print(f'{done}/{min(len(todo), a.max)} checked, {hit} matched', flush=True)
            save(old, today)
    save(old, today)
    tot = sum(1 for r in old.values() if r.get('x') != NOMATCH)
    print(f'exaly: checked {done}, matched {hit} this run; {tot} journals with exaly metrics')


if __name__ == '__main__':
    main()
