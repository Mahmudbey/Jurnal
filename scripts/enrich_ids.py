#!/usr/bin/env python3
"""Fill missing ISSN / website for OAK-list journals from OpenAlex, with strict matching.

A journal is updated only when exactly one OpenAlex source has a title equal to the OAK title
(or its English title) after normalisation (case, punctuation, quotes, ё/е), and the country,
when both sides know it, agrees. Nothing is guessed; every filled value records its source:
  ip / ie   ISSN (print / electronic as OpenAlex lists them; first = ISSN-L)
  site      homepage_url (only if the journal had no site)
  ids       {'src': 'OpenAlex S…', 'd': date, 'f': [fields filled]}
Results cached in data/side/ids.json; already-checked journals are skipped for --stale-days.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import re
import sys
import unicodedata
import urllib.parse
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import nethttp  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
OUT = DATA / 'side' / 'ids.json'
CC = {'Uzbekistan': 'UZ', 'Russia': 'RU', 'Kazakhstan': 'KZ', 'Ukraine': 'UA', 'Belarus': 'BY', 'Kyrgyzstan': 'KG',
      'Tajikistan': 'TJ', 'Azerbaijan': 'AZ', 'Armenia': 'AM', 'Georgia': 'GE', 'Moldova': 'MD', 'Turkmenistan': 'TM',
      'Turkey': 'TR', 'Türkiye': 'TR', 'USA': 'US', 'United States': 'US', 'United Kingdom': 'GB', 'UK': 'GB', 'Germany': 'DE',
      'Netherlands': 'NL', 'Switzerland': 'CH', 'India': 'IN', 'China': 'CN', 'Poland': 'PL', 'Czech Republic': 'CZ',
      'Lithuania': 'LT', 'Latvia': 'LV', 'Estonia': 'EE', 'France': 'FR', 'Italy': 'IT', 'Spain': 'ES', 'Japan': 'JP', 'Korea': 'KR'}


def norm(s):
    s = unicodedata.normalize('NFKC', str(s or '')).casefold().replace('ё', 'е')
    s = re.sub(r'\(.*?\)|\[.*?\]', ' ', s)
    s = re.sub(r'[«»"“”„\'’‘ʻʼ`.,:;!?/\\|–—\-]+', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--stale-days', type=int, default=60)
    a = ap.parse_args()
    path = DATA / 'jurnal_data.json'
    D = json.loads(path.read_text(encoding='utf-8'))
    OUT.parent.mkdir(exist_ok=True)
    cache = json.loads(OUT.read_text(encoding='utf-8')) if OUT.exists() else {}
    today = dt.date.today().isoformat()
    stale = (dt.date.today() - dt.timedelta(days=a.stale_days)).isoformat()
    budget = nethttp.Budget(8)
    todo = [j for j in D['j'] if j['t'] != 'I' and not (j.get('ip') or j.get('ie')) and (cache.get(j['id'], {}).get('d') or '') < stale]
    print(f'ids: {len(todo)} OAK journals without ISSN', flush=True)
    filled = 0
    for n, j in enumerate(todo, 1):
        titles = {norm(t) for t in (j.get('n'), j.get('ne')) if t and len(norm(t)) >= 6}
        hits = {}
        for t in [x for x in (j.get('n'), j.get('ne')) if x][:2]:
            q = {'search': re.sub(r'\(.*?\)', ' ', t)[:200], 'per-page': '15',
                 'select': 'id,display_name,alternate_titles,issn_l,issn,homepage_url,country_code,type',
                 'mailto': 'jurnallar-atlasi@users.noreply.github.com'}
            r = nethttp.get('https://api.openalex.org/sources?' + urllib.parse.urlencode(q), rate=6, budget=budget)
            if budget.exhausted:
                break
            for s in (r or {}).get('results', []):
                names = {norm(s.get('display_name'))} | {norm(x) for x in s.get('alternate_titles') or []}
                if titles & names and s.get('issn'):
                    hits[s['id']] = s
        if budget.exhausted:
            print('  OpenAlex: stopping (quota)', flush=True)
            break
        want = CC.get(j.get('co') or '')
        cand = [s for s in hits.values() if not (want and s.get('country_code') and s['country_code'] != want)]
        rec = {'d': today}
        if len(cand) == 1:
            s = cand[0]
            iss = [s['issn_l']] + [i for i in s['issn'] if i != s['issn_l']] if s.get('issn_l') else list(s['issn'])
            rec.update({'oa': s['id'].rsplit('/', 1)[-1], 'issn': iss[:2], 'home': s.get('homepage_url')})
            filled += 1
        elif len(cand) > 1:
            rec['amb'] = len(cand)
        cache[j['id']] = rec
        if n % 100 == 0:
            OUT.write_text(json.dumps(cache, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
            print(f'  {n}/{len(todo)} matched {filled}', flush=True)
    OUT.write_text(json.dumps(cache, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    # apply
    applied = 0
    for j in D['j']:
        rec = cache.get(j['id']) or {}
        if not rec.get('issn') or j.get('ip') or j.get('ie'):
            continue
        f = []
        j['ip'] = rec['issn'][0]
        f.append('ip')
        if len(rec['issn']) > 1:
            j['ie'] = rec['issn'][1]
            f.append('ie')
        if rec.get('home') and not j.get('site'):
            j['site'] = rec['home']
            f.append('site')
        if not j.get('oax'):
            j['oax'] = rec['oa']
        j['ids'] = {'src': 'OpenAlex ' + rec['oa'], 'd': rec['d'], 'f': f}
        applied += 1
    path.write_text(json.dumps(D, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(json.dumps({'checked': len(todo), 'matched_now': filled, 'applied_total': applied}))


if __name__ == '__main__':
    main()
