#!/usr/bin/env python3
"""Uzbekistan Research Online (uzjournals.edu.uz, Elsevier Digital Commons) membership -> ix tag "UzRes".

Why it matters: by the OAK Presidium decision of 30.07.2020, English-language articles reviewed by foreign
scholars in the platform's university journals are equated with articles in foreign journals.

Discovery: the platform's journal index pages (peer_review_list.html, communities.html, home page) give
/<slug>/ links; every journal home page is then read for its title and ISSN(s). A seed list of journals
confirmed by search (2026-12-02) is used if the site cannot be reached. Matching to the atlas is by ISSN
first, then by normalised title. Output: data/side/uzres.json {journal_id: {"u": url, "t": title}, "_meta": {...}}
"""
from __future__ import annotations

import datetime as dt
import html
import json
import re
import unicodedata
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
BASE = 'https://uzjournals.edu.uz/'
UA = 'Mozilla/5.0 (compatible; JurnallarAtlasi/1.0; +https://mahmudbey.github.io/Jurnal/)'
SEED = {  # slug: title (confirmed on uzjournals.edu.uz, 2026-12-02)
    'pediatrics': 'Central Asian Journal of Pediatrics', 'btstu': 'Technical science and innovation',
    'ferpi': 'Scientific-technical journal', 'ndpi': 'Science and Society',
    'mns_nuu': 'Bulletin of National University of Uzbekistan: Mathematics and Natural Sciences',
    'tziuj': 'Mental Enlightenment', 'samdu': 'Scientific Journal of Samarkand University',
    'or_stud': 'Oriental studies', 'namdu': 'Scientific Bulletin of Namangan State University'}
SEED_IDS = {'btstu': 'oak155', 'samdu': 'oak596', 'or_stud': 'oak704', 'namdu': 'oak128'}  # checked by hand: same journal
SKIP = {'about', 'faq', 'communities', 'peer_review_list', 'do', 'cgi', 'assets', 'ir', 'submit', 'policies', 'help', 'announcements'}


def get(url):
    try:
        req = urllib.request.Request(url, headers={'User-Agent': UA})
        with urllib.request.urlopen(req, timeout=40) as r:
            return r.read().decode('utf-8', 'ignore')
    except Exception:
        return None


def norm(s):
    s = unicodedata.normalize('NFKD', html.unescape(s or '')).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()


def issns(text):
    return {m.upper() for m in re.findall(r'\b(\d{4}-\d{3}[\dXx])\b', text or '')}


def discover():
    found = {}
    for path in ('peer_review_list.html', 'communities.html', ''):
        page = get(BASE + path)
        if not page:
            continue
        for slug, title in re.findall(r'href="(?:https?://uzjournals\.edu\.uz)?/([a-z0-9_]+)/?"[^>]*>([^<]{4,200})<', page):
            if slug not in SKIP:
                found.setdefault(slug, html.unescape(title).strip())
    return found


def main():
    slugs = discover()
    live = bool(slugs)
    for k, v in SEED.items():
        slugs.setdefault(k, v)
    recs = []
    for slug, title in slugs.items():
        page = get(BASE + slug + '/') if live else None
        t = title
        if page:
            m = re.search(r'<title>([^<]+)</title>', page)
            if m:
                t = html.unescape(m.group(1)).split('|')[0].strip() or title
        recs.append({'slug': slug, 't': t, 'u': BASE + slug + '/', 'issn': sorted(issns(page))})
    D = json.loads((DATA / 'jurnal_data.json').read_text(encoding='utf-8'))
    by_issn, by_title = {}, {}
    for j in D['j']:
        for k in (j.get('ip'), j.get('ie')):
            if k:
                by_issn.setdefault(k.upper(), j['id'])
        for k in (j.get('n'), j.get('ne')) if j.get('co') == 'Uzbekistan' else ():  # titles are generic: UZ only
            if k:
                by_title.setdefault(norm(k), j['id'])
    out = {}
    for j in D['j']:  # journal site hosted on the platform = strongest evidence
        m = re.search(r'uzjournals\.edu\.uz/([a-z0-9_]+)', j.get('site') or '')
        if m:
            out[j['id']] = {'u': BASE + m.group(1) + '/', 't': j.get('ne') or j['n']}
    for r in recs:
        if r['slug'] in SEED_IDS:
            out.setdefault(SEED_IDS[r['slug']], {'u': r['u'], 't': r['t']}); continue
        jid = next((by_issn[i] for i in r['issn'] if i in by_issn), None) or by_title.get(norm(r['t']))
        if jid:
            out[jid] = {'u': r['u'], 't': r['t']}
    out['_meta'] = {'date': dt.date.today().isoformat(), 'platform_journals': len(recs), 'matched': len(out),
                    'live': live, 'src': BASE,
                    'basis': 'OAK Presidium decision of 30.07.2020 (English articles reviewed by foreign scholars)'}
    (DATA / 'side').mkdir(exist_ok=True)
    (DATA / 'side' / 'uzres.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f'UzRes: {len(recs)} platform journals (live={live}), matched {out['_meta']['matched']} atlas journals')


if __name__ == '__main__':
    main()
