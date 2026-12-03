#!/usr/bin/env python3
"""Fetch official OAK sources and rebuild data/jurnal_data.json + data/decisions.json.

Usage:
  python scripts/sync.py                 # fetch from the network, rebuild, write files
  python scripts/sync.py --raw raw/      # reuse files already in raw/ (offline / CI replay)
  python scripts/sync.py --dry-run       # report only

Exit code 0 always on success; writes `changed=true|false` to $GITHUB_OUTPUT when set.
Nothing is invented: every change comes from the official list or an oak.uz notice.
"""
from __future__ import annotations

import argparse
import collections
import datetime as dt
import difflib
import json
import os
import re
import sys
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import oaklib as L  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
OAK_LIST = 'https://journal-statistics-oak.vercel.app/'
OAK_SITE = 'https://oak.uz/api/public/site'
OAK_MAT = 'https://oak.uz/api/materiallar/{}'
OAK_LIST_PAGE = 'https://oak.uz/pages/31738'
UA = {'User-Agent': 'jurnallar-atlasi-sync/1.0 (+https://github.com/Mahmudbey/Jurnal)'}


def get(url: str, binary=False, timeout=60):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        b = r.read()
    return b if binary else b.decode('utf-8')


# ---------------------------------------------------------------- fetch
def fetch(raw: Path, offline: bool):
    raw.mkdir(parents=True, exist_ok=True)
    (raw / 'mat').mkdir(exist_ok=True)
    if not offline:
        (raw / 'oak_list.html').write_text(get(OAK_LIST), encoding='utf-8')
        (raw / 'site.json').write_text(get(OAK_SITE), encoding='utf-8')
    site = json.loads((raw / 'site.json').read_text(encoding='utf-8'))
    ann = site['press']['23']
    for a in ann:
        mid = a['href'].rstrip('/').split('/')[-1]
        f = raw / 'mat' / f'{mid}.json'
        if not offline and not f.exists():
            try:
                f.write_text(get(OAK_MAT.format(mid)), encoding='utf-8')
            except Exception as e:  # keep going; the notice summary is still in site.json
                print('warn: material', mid, e, file=sys.stderr)
    # latest "Discontinued sources from Scopus" spreadsheet linked in a notice
    xlsx = None
    for a in ann:
        mid = a['href'].rstrip('/').split('/')[-1]
        f = raw / 'mat' / f'{mid}.json'
        if not f.exists():
            continue
        m = re.search(r'\((/oak-fayl/[^)]*Discontinued[^)]*\.xlsx)\)', f.read_text(encoding='utf-8'))
        if m:
            xlsx = ('https://oak.uz' + m[1].replace(' ', '%20'), a['date'], a['href'])
            break  # announcements are newest first
    if xlsx and not offline:
        try:
            (raw / 'scopus_discontinued.xlsx').write_bytes(get(xlsx[0], binary=True))
        except Exception as e:
            print('warn: xlsx', e, file=sys.stderr)
    rows = L.decode_rows(L.parse_next_payload((raw / 'oak_list.html').read_text(encoding='utf-8')))
    return rows, ann, xlsx


def material(raw: Path, mid: str) -> dict:
    f = raw / 'mat' / f'{mid}.json'
    return json.loads(f.read_text(encoding='utf-8')) if f.exists() else {}


# ---------------------------------------------------------------- diff
def diff_oak(J: list, rows: list, today: str, overrides: dict):
    """Return patches derived from the official list (new journals, new field codes, removals)."""
    skip_ids = set(overrides.get('skip_ids', []))
    ignore = {L.tkey(x) for x in overrides.get('ignore_live_names', [])}
    oak = [j for j in J if j['t'] in ('M', 'R', 'X')]
    by = {}
    for j in oak:
        for n in [j['n'], j.get('ne') or '', *j.get('nv', [])]:
            if n:
                by.setdefault(L.key(n), j)
                by.setdefault(L.tkey(n), j)
    tkeys = [k for k in by if k]
    live = collections.OrderedDict()
    for r in rows:
        if r['status'] not in L.STATUS:
            continue
        live.setdefault(L.tkey(r['name']), []).append(r)
    patches, variants = {}, collections.defaultdict(set)
    for tk, rs in live.items():
        if tk in ignore or not tk:
            continue
        name = L.clean_name(rs[0]['name'])
        j = by.get(L.key(rs[0]['name'])) or by.get(tk)
        if not j:
            near = difflib.get_close_matches(tk, tkeys, 1, 0.9)
            if near:
                j = by[near[0]]
                variants[j['id']].add(name)
        if not j:
            r0 = rs[0]
            cd = [[r['code'][:2], 'Qo‘shildi' if L.STATUS[r['status']] in ('Aktiv', 'Qo‘shildi') else L.STATUS[r['status']],
                   r['added'], r['removed'], r['decision']] for r in rs]
            d = max((L.pdate(r['added']) for r in rs), default='') or today
            m = re.search(r'\((https?://[^)]*)\)', r0['name'])
            fields = {'n': name, 't': L.KIND.get(r0['kind'], 'M'), 'co': 'Uzbekistan' if r0['kind'] == 'Миллий' else '?',
                      'rg': 'UZ' if r0['kind'] == 'Миллий' else ('CIS' if r0['kind'] == 'МДҲ' else '?'),
                      'st': 'a', 'cd': cd, 'city': L.lat_title(r0['place']), 'pub': r0['org']}
            if r0.get('link') or m:
                fields['site'] = r0.get('link') or m[1]
            pid = 'new-' + tk[:40]
            patches[pid] = {'op': 'add', 'date': d, 'decision': ', '.join(sorted({r['decision'] for r in rs if r['decision']})),
                            'note': 'OAK rasmiy ro‘yxatida bor, bazada yo‘q edi.', 'src': OAK_LIST_PAGE, 'fields': fields}
            continue
        if j['id'] in skip_ids:
            continue
        if L.key(name) != L.key(j['n']):
            variants[j['id']].add(name)
        cd = [list(c) for c in j['cd'] if isinstance(c, list)]
        idx = {c[0]: i for i, c in enumerate(cd)}
        ch, dates, decs = [], [], set()
        for r in rs:
            c2, st = r['code'][:2], L.STATUS[r['status']]
            new = [c2, st, r['added'], r['removed'], r['decision']]
            if c2 not in idx:
                cd.append(new); idx[c2] = len(cd) - 1; ch.append(f'{c2}: {st} (+)')
            elif st in ('Chiqarildi', 'Oldin chiqarilgan') and cd[idx[c2]][1] in ('Aktiv', 'Qo‘shildi'):
                ch.append(f'{c2}: {cd[idx[c2]][1]}→{st}'); cd[idx[c2]] = new
            elif st == cd[idx[c2]][1] and len(cd[idx[c2]]) >= 5 and any(
                    not cd[idx[c2]][k] and new[k] for k in (3, 4)):
                old_row = cd[idx[c2]]  # same status: only fill blanks (removal date, decision) from the official list
                cd[idx[c2]] = [old_row[0], old_row[1], old_row[2] or new[2], old_row[3] or new[3], old_row[4] or new[4]]
                ch.append(f'{c2}: rekvizit to‘ldirildi')
            else:
                continue
            dates.append(L.pdate(r['removed']) or L.pdate(r['added']))
            if r['decision']:
                decs.add(r['decision'])
        if ch:
            f = {'cd': cd}
            if not any(c[1] in ('Aktiv', 'Qo‘shildi', 'O‘zgartirildi') for c in cd):
                f['st'] = 'r'
            patches[j['id']] = {'op': 'update', 'date': max([d for d in dates if d] or [today]),
                                'decision': ', '.join(sorted(decs)),
                                'note': 'OAK rasmiy ro‘yxati bilan solishtirildi: ' + '; '.join(ch),
                                'src': OAK_LIST_PAGE, 'fields': f}
    return patches, variants


def apply(J: list, patches: dict):
    idx = {j['id']: i for i, j in enumerate(J)}
    for pid, p in patches.items():
        if p['op'] == 'add' and pid not in idx:
            J.append({'id': pid, **p['fields'], 'ld': p['date']})
        elif pid in idx:
            j = J[idx[pid]]
            if p['op'] == 'remove':
                j['st'] = 'r'
                j['cd'] = [[c[0], 'Chiqarildi', c[2], p['date'], p.get('decision', '')] for c in j['cd']]
            else:
                j.update(p['fields'])
            j['chg'] = p['date'][:7]


def merge_duplicates(J: list, overrides: dict):
    """Merge records that are one journal (same loose key, or listed in overrides['merge']).
    The first id survives; the others become 'aliases' so old links keep working."""
    groups = collections.defaultdict(list)
    for j in J:
        if j['t'] in ('M', 'R', 'X'):
            groups[L.tkey(j['n'])].append(j['id'])
    pairs = [g for g in groups.values() if len(g) > 1] + [list(g) for g in overrides.get('merge', [])]
    byid = {j['id']: j for j in J}
    gone, merged = set(), []
    for g in pairs:
        g = [x for x in g if x in byid and x not in gone]
        if len(g) < 2:
            continue
        p = byid[g[0]]
        for sid in g[1:]:
            s = byid[sid]
            have = {c[0] for c in p['cd']}
            p['cd'] += [c for c in s['cd'] if c[0] not in have]
            p['nv'] = sorted(set(p.get('nv', [])) | {s['n'], *s.get('nv', [])} - {p['n']})
            p['aliases'] = sorted(set(p.get('aliases', [])) | {sid, *s.get('aliases', [])})
            for k, v in s.items():
                if k not in p or p[k] in (None, '', [], '?'):
                    p[k] = v
            if any(c[1] in ('Aktiv', 'Qo‘shildi', 'O‘zgartirildi') for c in p['cd']):
                p['st'] = 'a'
            gone.add(sid)
            merged.append((p['id'], sid))
    J[:] = [j for j in J if j['id'] not in gone]
    return merged


def ann_conflicts(J: list, overrides: dict) -> int:
    """OAK announced a removal but its own official list still shows the field code as active.
    Status is never changed here; the journal gets an 'oc' warning that disappears once the list catches up."""
    byid = {j['id']: j for j in J}
    n = 0
    for jid, c in (overrides.get('ann_conflicts') or {}).items():
        j = byid.get(jid)
        if not j:
            continue
        row = next((r for r in j.get('cd', []) if r[0] == c['code']), None)
        if row and row[1] in ('Aktiv', 'Qo‘shildi'):
            j.setdefault('ow', []).append({'k': 'oc', 't': c['date'], 'c': c['code'], 'u': c['url']})
            n += 1
    return n


# ---------------------------------------------------------------- enrichment
def warnings(J: list, raw: Path, ann: list, xlsx):
    by_issn = collections.defaultdict(list)
    by_name = collections.defaultdict(list)
    for j in J:
        j.pop('ow', None)
        for k in ('ip', 'ie'):
            if j.get(k):
                by_issn[j[k].upper()].append(j)
        for n in (j['n'], j.get('ne')):
            if n:
                by_name[L.nk(n)].append(j)
    W = collections.defaultdict(list)
    # predatory lists in the 18.05.2021 notice (pages/6395)
    pred_url = 'https://oak.uz/pages/6395'
    m = material(raw, '6395')
    mode = None
    par = lambda s: {x.strip().lower() for x in re.findall(r'\(([^)]*)\)', s or '')}
    for b in m.get('blocks', [])[4:]:
        t = (b.get('text') or '').strip()
        if t.startswith('СПИСОК САМЫХ'):
            mode = 'agr'; continue
        if not t or t.startswith(('1. https', 'https', '("')) or len(t) <= 1:
            continue
        if mode == 'agr':
            mm = re.match(r'\d+\.\s*(.+?)(?:\s*\[(.+?)\])?\.?$', t)
            if mm:
                for j in by_name.get(L.nk(mm[1]), []):
                    W[j['id']].append({'k': 'agr', 'd': '2021-05-18', 'u': pred_url, 't': mm[1].strip()})
            continue
        name = re.split(r'\s+[–-]\s+hijacker| \(connected| \(published| \(also', t)[0].strip()
        if name.endswith('|') or len(L.nk(name)) < 6:
            continue
        for j in by_name.get(L.nk(name), []):
            pn, pj = par(name), par(j['n'])
            if pn and pj and not (pn & pj):
                continue
            W[j['id']].append({'k': 'pred', 'd': '2021-05-18', 'u': pred_url, 't': name})
    # Scopus discontinued spreadsheet published by OAK
    xf = raw / 'scopus_discontinued.xlsx'
    if xf.exists():
        from openpyxl import load_workbook
        ws = load_workbook(xf, read_only=True).active
        date = (xlsx[1] if xlsx else '')
        url = (xlsx[2] if xlsx else 'https://oak.uz/page/23')
        for i, row in enumerate(ws.iter_rows(values_only=True)):
            if i < 2 or not row or len(row) < 7:
                continue
            hit = set()
            for v in (row[2], row[3]):
                s = L.issn(v)
                if s:
                    hit |= {x['id'] for x in by_issn.get(s, [])}
            for jid in hit:
                W[jid].append({'k': 'disc', 'd': L.pdate(date)[:7] if date else '', 'u': url,
                               't': f'Scopus: {row[5]}; oxirgi qamrov {row[6]}'})
    for j in J:
        if j['id'] in W:
            seen = set()
            j['ow'] = [w for w in W[j['id']] if not (w['k'] in seen or seen.add(w['k']))]
    return sum(1 for j in J if j.get('ow'))


def enrich(J: list, rows: list, variants: dict, today: str):
    live = collections.defaultdict(set)
    for r in rows:
        live[L.tkey(r['name'])].add(L.clean_name(r['name']))
    for j in J:
        if j['t'] == 'I':
            j.pop('iv', None)
            continue
        vs = set(live.get(L.tkey(j['n']), set())) | variants.get(j['id'], set()) | set(j.get('nv', []))
        nv = sorted(x for x in vs if x and x != j['n'])
        if nv:
            j['nv'] = nv[:8]
        matched = bool(live.get(L.tkey(j['n']))) or j['id'] in variants or any(live.get(L.tkey(v)) for v in nv)
        j['pv'] = {'oak': today if matched else (j.get('pv') or {}).get('oak', ''), 'lvl': 'A' if matched else ('B' if j.get('src') else 'C')}
        j['iv'] = L.validity(j['cd'])


def decisions(J: list, rows: list, ann: list, raw: Path, overrides: dict | None = None):
    src = {}
    for a in ann:
        mid = a['href'].rstrip('/').split('/')[-1]
        m = material(raw, mid)
        txt = ' '.join((b.get('text') or '') for b in m.get('blocks', [])) + ' ' + a.get('text', '')
        for no, d in L.decisions_in_text(txt):
            src.setdefault(no, {'date': d, 'url': a['href'], 'ann': a['title'][:120]})
    idx = {}
    for j in J:
        if j['t'] in ('M', 'R', 'X'):
            for n in [j['n'], *j.get('nv', [])]:
                idx.setdefault(L.tkey(n), j['id'])
    reg = collections.defaultdict(lambda: {'v': set(), 'rows': [], 'dates': collections.Counter()})
    for r in rows:
        k, v = L.decision_key(r['decision'])
        if not k:
            continue
        e = reg[k]; e['v'].add(v)
        kind = 'remove' if r['status'] in ('Чиқарилди', 'Олдин чиқарилган') and r['removed'] else 'add'
        e['rows'].append((L.clean_name(r['name']), r['code'][:2], kind))
        d = L.pdate(r['removed'] if kind == 'remove' else r['added'])
        if d:
            e['dates'][d] += 1
    out = []
    for k, e in reg.items():
        s = src.get(k, {})
        date = s.get('date') or (e['dates'].most_common(1)[0][0] if e['dates'] else '')
        js = collections.OrderedDict()
        for n, c, kind in e['rows']:
            js.setdefault((n, kind), set()).add(c)
        years = {x[:4] for x in e['dates']}
        out.append({'no': k, 'v': sorted(e['v']), 'date': date,
                    'dsrc': "oak.uz e'loni" if s else "ro'yxatdagi sana", 'url': s.get('url', ''), 'ann': s.get('ann', ''),
                    'add': sum(1 for (_, kd) in js if kd == 'add'), 'rm': sum(1 for (_, kd) in js if kd == 'remove'),
                    'j': [{'n': n, 'k': kd, 'c': sorted(cs), 'id': idx.get(L.tkey(n), '')} for (n, kd), cs in js.items()],
                    'dconf': len(years) <= 1 and (not date or not years or date[:4] in years)})
        if k.startswith('D'):
            out[-1]['label'] = sorted(e['v'])[0]
    for k, s in src.items():
        if k not in reg:
            out.append({'no': k, 'v': [k], 'date': s['date'], 'dsrc': "oak.uz e'loni", 'url': s['url'], 'ann': s['ann'],
                        'add': 0, 'rm': 0, 'j': [], 'dconf': True})
    for o in out:
        u = (overrides or {}).get('decision_urls', {}).get(o['no'])
        if u and not o['url']:
            o['url'], o['dsrc'] = u, "oak.uz e'loni"
    out.sort(key=lambda x: (x['date'] or '0000', x['no']), reverse=True)
    return {'built': dt.date.today().isoformat(), 'src': f'{OAK_SITE} (press 23), {OAK_MAT.format("*")}, {OAK_LIST}',
            'decisions': out,
            'announcements': [{'id': a['href'].rstrip('/').split('/')[-1], 'date': a['date'], 'title': a['title'],
                               'summary': a.get('text', ''), 'url': a['href']} for a in ann]}


# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--raw', default=str(ROOT / 'raw'))
    ap.add_argument('--offline', action='store_true', help='do not fetch; use files in --raw')
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--date', default=dt.date.today().isoformat())
    a = ap.parse_args()
    raw = Path(a.raw)
    rows, ann, xlsx = fetch(raw, a.offline)
    data = json.loads((DATA / 'jurnal_data.json').read_text(encoding='utf-8'))
    overrides = json.loads((DATA / 'overrides.json').read_text(encoding='utf-8')) if (DATA / 'overrides.json').exists() else {}
    J = data['j']
    merged = merge_duplicates(J, overrides)
    patches, variants = diff_oak(J, rows, a.date, overrides)
    apply(J, patches)
    nw = warnings(J, raw, ann, xlsx)
    nw += ann_conflicts(J, overrides)
    for jid, names in (overrides.get('aliases') or {}).items():  # official renames announced by OAK
        variants[jid] = set(variants.get(jid, set())) | set(names)
    enrich(J, rows, variants, a.date)
    dec = decisions(J, rows, ann, raw, overrides)
    latest = max((L.pdate(x['date']) for x in ann), default='')
    for k in ('synced', 'patches', 'artifact'):
        data['meta'].pop(k, None)
    data['meta'].update({'version': a.date.replace('-', '.'), 'built': a.date, 'oak_checked': a.date,
                         'oak_date': latest or data['meta'].get('oak_date', ''), 'count': len(J), 'oak_live_total': len({L.tkey(r['name']) for r in rows})})
    summary = {'date': a.date, 'oak_rows': len(rows), 'patches': len(patches), 'merged': merged,
               'added': sorted(p['fields']['n'] for p in patches.values() if p['op'] == 'add'),
               'updated': sorted(k for k, p in patches.items() if p['op'] == 'update'),
               'warned_journals': nw, 'decisions': len(dec['decisions']), 'announcements': len(ann), 'oak_date': data['meta']['oak_date']}
    print(json.dumps(summary, ensure_ascii=False, indent=1))
    if a.dry_run:
        return
    (DATA / 'jurnal_data.json').write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    (DATA / 'decisions.json').write_text(json.dumps(dec, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    if patches:
        (DATA / 'changes').mkdir(exist_ok=True)
        (DATA / 'changes' / f'{a.date}.json').write_text(json.dumps(patches, ensure_ascii=False, indent=1), encoding='utf-8')
    (DATA / 'last_sync.json').write_text(json.dumps(summary, ensure_ascii=False, indent=1), encoding='utf-8')
    if os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'], 'a') as f:
            f.write(f"changed={'true' if (patches or merged) else 'false'}\npatches={len(patches)}\n")


if __name__ == '__main__':
    main()
