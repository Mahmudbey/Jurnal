#!/usr/bin/env python3
"""Enrich journals with OpenAlex source data (CC0): articles per year, APC (DOAJ/OpenAPC via OpenAlex),
open-access status, homepage. Matching is by ISSN only — no name guessing.

Usage: python scripts/enrich_openalex.py [--cache raw/openalex.json] [--offline]
Env:   OPENALEX_MAILTO (polite pool), OPENALEX_API_KEY (optional)
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import nethttp  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
FIELDS = 'id,display_name,issn_l,issn,works_count,counts_by_year,apc_usd,apc_prices,is_oa,is_in_doaj,homepage_url,host_organization_name,type'


def fetch(issns: list[str], cache: Path, offline: bool) -> dict:
    seed = ROOT / 'data' / 'seed' / 'openalex.json.gz'
    if cache.exists():
        got = json.loads(cache.read_text(encoding='utf-8'))
    elif seed.exists():  # committed slim snapshot: CI then only asks OpenAlex about new ISSNs
        import gzip
        got = json.loads(gzip.decompress(seed.read_bytes()))
    else:
        got = {}
    todo = [i for i in issns if i not in got]
    if offline or not todo:
        return got
    mail = os.environ.get('OPENALEX_MAILTO', 'jurnallar-atlasi@users.noreply.github.com')
    key = os.environ.get('OPENALEX_API_KEY', '')
    budget = nethttp.Budget(6)
    for k in range(0, len(todo), 50):
        chunk = todo[k:k + 50]
        q = {'filter': 'issn:' + '|'.join(chunk), 'select': FIELDS, 'per-page': '200', 'mailto': mail}
        if key:
            q['api_key'] = key
        url = 'https://api.openalex.org/sources?' + urllib.parse.urlencode(q, safe=':|,')
        res = nethttp.get(url, rate=8, budget=budget)
        if res is None:
            if budget.exhausted:
                print('  OpenAlex: too many failures (quota?) - keeping cached/partial data', flush=True)
                break
            continue  # leave chunk unresolved; retried next run
        res = res.get('results', [])
        for i in chunk:
            got.setdefault(i, None)
        cset = set(chunk)
        for s in res:
            for i in s.get('issn') or []:
                if i in cset:
                    got[i] = s
        if k // 50 % 20 == 0:
            cache.write_text(json.dumps(got, ensure_ascii=False), encoding='utf-8')
            print(f'  {k + len(chunk)}/{len(todo)}', flush=True)
    cache.write_text(json.dumps(got, ensure_ascii=False), encoding='utf-8')
    return got


def apply(J: list, oa: dict, today: str) -> dict:
    year = int(today[:4])
    last, three = year - 1, (year - 3, year - 2, year - 1)
    stats = {'matched': 0, 'apc_paid': 0, 'apc_diamond': 0, 'wy': 0, 'site': 0}
    for j in J:
        s = None
        for k in ('ip', 'ie'):
            v = j.get(k)
            if v and oa.get(v.upper()):
                s = oa[v.upper()]
                break
        if not s:
            continue
        stats['matched'] += 1
        j['oax'] = s['id'].rsplit('/', 1)[-1]
        cby = {c['year']: c['works_count'] for c in s.get('counts_by_year') or []}
        if any(cby.get(y, 0) for y in three):  # all-zero = not covered by OpenAlex, not "no articles"
            j['wy'] = cby.get(last, 0)                                  # articles in the last full year
            j['wy3'] = round(sum(cby.get(y, 0) for y in three) / 3)     # 3-year mean
            stats['wy'] += 1
        full_oa = bool(s.get('is_in_doaj') or s.get('is_oa'))
        if s.get('apc_usd') is not None and (j.get('apa') is None or str(j.get('apsrc', '')).startswith('OpenAlex')):  # keep amounts verified by hand
            usd = int(s['apc_usd'])
            pr = (s.get('apc_prices') or [{}])[0]
            if full_oa:                       # gold / diamond open access: the fee is what authors pay
                j['usd'] = usd
                j['apc'] = 'paid' if usd > 0 else 'free'
                j['apk'] = 'gold' if usd > 0 else 'diamond'
                if pr.get('price') is not None:
                    j['apa'], j['apcur'] = pr['price'], pr.get('currency') or 'USD'
                stats['apc_paid' if usd > 0 else 'apc_diamond'] += 1
            elif usd > 0:                     # subscription/hybrid: free to publish, fee only for optional OA
                j['apc'], j['apk'], j['usd'] = 'free', 'hybrid', 0
                j['oafee'] = usd
                if pr.get('price') is not None:
                    j['oafee_p'] = [pr['price'], pr.get('currency') or 'USD']
                stats['hybrid'] = stats.get('hybrid', 0) + 1
            j['apsrc'] = 'OpenAlex (DOAJ / OpenAPC)'
        if s.get('is_oa') is not None and j.get('oa') is None:
            j['oa'] = bool(s['is_oa'])
        if s.get('is_in_doaj'):
            j['doaj'] = True
            if not isinstance(j.get('ix'), list) or not j['ix']:
                j['ix'] = ['Scopus'] if j.get('sc') else []
            if 'DOAJ' not in j['ix']:
                j['ix'].append('DOAJ')
        if s.get('homepage_url') and not j.get('site'):
            j['site'] = s['homepage_url']
            stats['site'] += 1
        if s.get('host_organization_name') and not j.get('pub'):
            j['pub'] = s['host_organization_name']
    # classify the remaining APC states without inventing amounts
    SUBS = ('elsevier', 'springer', 'wiley', 'taylor', 'ieee', 'american chemical', 'iop', 'american physical',
            'aip', 'oxford university', 'cambridge university', 'sage', 'emerald', 'de gruyter', 'world scientific',
            'american mathematical', 'siam', 'society for industrial', 'ios press', 'thieme', 'karger', 'brill',
            'asme', 'american society of civil', 'institution of engineering', 'royal society of chemistry', 'pleiades', 'maik')
    for j in J:
        if j.get('apk') in ('gold', 'diamond') or (j.get('apk') == 'hybrid' and j.get('oafee')):
            continue
        pub = (j.get('pub') or '').lower()
        note = (j.get('apn') or '').lower()
        if j.get('apa') is not None:                      # hand-verified amount
            j['apk'] = 'gold' if j.get('apc') == 'paid' else 'diamond'
        elif 'diamond' in note or (j.get('doaj') and j.get('apc') == 'free'):
            j['apk'] = 'diamond'
        elif j.get('oa') is False and ('subscription' in note or 'hybrid' in note or any(x in pub for x in SUBS)):
            j['apk'] = 'hybrid'                           # subscription journal of a known publisher: free to publish
        elif j.get('apc') == 'paid':
            j['apk'] = 'gold'
        else:                                             # no evidence either way: do not claim "free"
            j['apk'] = 'unk'
            if j.get('apc') == 'free' and not j.get('en'):
                j['apc'], j['usd'] = '?', None
    return stats


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--cache', default=str(ROOT / 'raw' / 'openalex.json'))
    ap.add_argument('--offline', action='store_true')
    ap.add_argument('--date', default=dt.date.today().isoformat())
    a = ap.parse_args()
    cache = Path(a.cache); cache.parent.mkdir(parents=True, exist_ok=True)
    d = json.loads((DATA / 'jurnal_data.json').read_text(encoding='utf-8'))
    issns = sorted({j[k].upper() for j in d['j'] for k in ('ip', 'ie') if j.get(k)})
    oa = fetch(issns, cache, a.offline)
    st = apply(d['j'], oa, a.date)
    d['meta']['openalex'] = {'date': a.date, **st}
    src = [s for s in d['meta'].get('sources', []) if s.get('k') != 'openalex']
    src.append({'k': 'openalex', 'n': 'OpenAlex (yillik maqolalar, APC, OA)', 'u': 'https://openalex.org', 'd': a.date})
    d['meta']['sources'] = src
    (DATA / 'jurnal_data.json').write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(json.dumps(st))


if __name__ == '__main__':
    sys.exit(main())
