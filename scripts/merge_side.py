#!/usr/bin/env python3
"""Merge side enrichment files into data/jurnal_data.json and derive submission facts.

Inputs: data/side/{doaj,timeline,mdpi}.json, data/publishers.json
Adds per journal:
  DOAJ fields (rvD, wkD, guide, rvU, apcU, apcD, lic, cpy, plag, wav, ofee, pres, dep, pid, lgs, doajU, aims, board)
  rv   normalised review type when the journal had none ('double-blind'|'single-blind'|'open'|'blind'|'editorial')
  tl   Crossref stage timelines {ra, rr, ao, ro, op: [p10, median, p90, n], n, d}
  md   MDPI official medians {fdM, apM, src}
  pk   publisher policy key (data/publishers.json)
  pt   submission -> publication, days: [low, median, high, source]  source: 'cr' Crossref | 'doaj' | 'cr2' (review+production)
  ps   speed class from pt median: 'f' fast <=90d, 'a' average <=180d, 's' slow <=365d, 'v' very slow >365d
meta.pubs = publisher policy table; meta.side = provenance/dates.
"""
from __future__ import annotations

import datetime as dt
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
SIDE = DATA / 'side'
DOAJ_KEYS = ('rvD', 'wkD', 'guide', 'rvU', 'apcU', 'apcD', 'lic', 'cpy', 'plag', 'wav', 'ofee', 'pres', 'dep', 'pid', 'lgs', 'doajU', 'aims', 'board')


def load(p, default):
    return json.loads(p.read_text(encoding='utf-8')) if p.exists() else default


def rv_norm(s):
    s = (s or '').lower()
    if 'double' in s:
        return 'double-blind'
    if 'open' in s:
        return 'open'
    if 'single' in s or s.strip() in ('anonymous peer review', 'anonymous'):
        return 'single-blind'
    if 'blind' in s:
        return 'blind'
    if 'editorial' in s:
        return 'editorial'
    return None


def speed(d):
    return 'f' if d <= 90 else 'a' if d <= 180 else 's' if d <= 365 else 'v'


def main():
    path = DATA / 'jurnal_data.json'
    D = json.loads(path.read_text(encoding='utf-8'))
    doaj, tl, md = load(SIDE / 'doaj.json', {}), load(SIDE / 'timeline.json', {}), load(SIDE / 'mdpi.json', {})
    mjl = load(SIDE / 'mjl.json', {})
    mjl_meta = mjl.pop('_meta', None)
    rtw = load(SIDE / 'retractions.json', {})
    rtw_meta = rtw.pop('_meta', None)
    spr = load(SIDE / 'springer.json', {})
    spr.pop('_meta', None)
    uzr = load(SIDE / 'uzres.json', {})
    uzr_meta = uzr.pop('_meta', None)
    scl = load(SIDE / 'scopuslist.json', {})
    scl_meta = scl.pop('_meta', None)
    exa = load(SIDE / 'exaly.json', {})
    exa_meta = exa.pop('_meta', None)
    pubs = load(DATA / 'publishers.json', {'p': []})
    pre = [(p['k'], re.compile(p['re'], re.I)) for p in pubs['p']]
    cnt = dict(scl=0, doaj=0, tl=0, md=0, pk=0, pt=0, wos=0, ex=0, uzr=0, fd=0, rw=0)
    for j in D['j']:
        for k in DOAJ_KEYS + ('tl', 'md', 'pk', 'pt', 'ps'):
            if k in j and k not in ('rv',):
                j.pop(k, None)
        if (r := doaj.get(j['id'])):
            j.update({k: r[k] for k in DOAJ_KEYS if k in r})
            cnt['doaj'] += 1
            n = rv_norm(r.get('rvD'))
            if n and (not j.get('rv') or j.get('rv') == '?' or j.get('rvs') == 'doaj'):
                j['rv'], j['rvs'] = n, 'doaj'
        if mjl_meta:  # official MJL lists present: they replace earlier auto WoS tags; hand-sourced tags stay
            ix = [x for x in j.get('ix', []) if not (x.startswith('WoS') and j.get('wsrc') == 'mjl')]
            j.pop('wsrc', None)
            j.pop('wcat', None)
            if (w := mjl.get(j['id'])):
                ix = [x for x in ix if not x.startswith('WoS')] + ['WoS ' + e for e in w['e']]
                j['wsrc'], j['wcat'] = 'mjl', w['c']
                cnt['wos'] += 1
            if ix:
                j['ix'] = ix
            else:
                j.pop('ix', None)
        j.pop('rw', None)
        if (rw := rtw.get(j['id'])):
            j['rw'] = rw; cnt['rw'] += 1
        j.pop('fd', None)
        if (sp := spr.get(j['id'])) and 'fd' in sp:
            j['fd'] = {'d': sp['fd'], **({'a': sp['ta']} if 'ta' in sp else {}), 's': 'springer', 'u': sp['u']}
            cnt['fd'] += 1
        j.pop('uzr', None)
        if uzr_meta is not None:
            ix = [x for x in j.get('ix', []) if x != 'UzRes']
            if (u := uzr.get(j['id'])):
                ix.append('UzRes'); j['uzr'] = u['u']; cnt['uzr'] += 1
            if ix: j['ix'] = ix
            else: j.pop('ix', None)
        j.pop('scl', None)
        if scl_meta and (r := scl.get(j['id'])):  # official Scopus source list: status, and the id if the API had none
            j['scl'] = {k: r[k] for k in ('a', 'd', 'y') if k in r}
            if not j.get('sc'):
                j['sc'] = r['s']
            if r['a'] and not r.get('d') and 'Scopus' not in j.get('ix', []):
                j['ix'] = j.get('ix', []) + ['Scopus']
            cnt['scl'] += 1
        j.pop('ex', None)
        if (x := exa.get(j['id'])) and x.get('x') != 'none':
            j['ex'] = {k: v for k, v in x.items() if k not in ('x', 'dv')}
            cnt['ex'] += 1
        if (t := tl.get(j['id'])) and any(k in t for k in ('ra', 'ao', 'ro', 'op', 'rr')):
            j['tl'] = t
            cnt['tl'] += 1
        if (m := md.get(j['id'])):
            j['md'] = m
            cnt['md'] += 1
        pub = j.get('pub') or ''
        for k, rx in pre:
            if pub and rx.search(pub):
                j['pk'] = k
                cnt['pk'] += 1
                break
        # submission -> publication estimate
        t = j.get('tl') or {}
        pt = None
        if 'ro' in t and t['ro'][3] >= 8:
            pt = [t['ro'][0], t['ro'][1], t['ro'][2], 'cr']
        elif 'ra' in t and 'ao' in t:
            pt = [t['ra'][0] + t['ao'][0], t['ra'][1] + t['ao'][1], t['ra'][2] + t['ao'][2], 'cr2']
        elif j.get('wkD'):
            w = j['wkD'] * 7
            pt = [w, w, w, 'doaj']
        if pt:
            j['pt'], j['ps'] = pt, speed(pt[1])
            cnt['pt'] += 1
    D['meta']['pubs'] = pubs
    D['meta']['side'] = {'date': dt.date.today().isoformat(), **cnt,
                         'sources': {'doaj': 'https://doaj.org/csv (CC0)', 'timeline': 'Crossref REST API article assertions',
                                     'mdpi': 'MDPI journal home pages', 'scopus': 'Elsevier Scopus Serial Title API',
                                     'wos': 'Clarivate Master Journal List collection downloads'}}
    if mjl_meta:
        D['meta']['side']['mjl'] = mjl_meta
    if scl_meta:
        D['meta']['side']['scl'] = scl_meta
    if rtw_meta:
        D['meta']['side']['rw'] = rtw_meta
    if uzr_meta:
        D['meta']['side']['uzres'] = uzr_meta
    cap = load(SIDE / 'capacity.json', None)
    if cap:
        D['meta']['side']['capacity'] = cap
    if exa_meta:
        D['meta']['side']['exaly'] = exa_meta
        D['meta']['side']['sources']['exaly'] = 'exaly.com (CC BY-SA 4.0)'
    path.write_text(json.dumps(D, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(json.dumps(cnt))


if __name__ == '__main__':
    main()
