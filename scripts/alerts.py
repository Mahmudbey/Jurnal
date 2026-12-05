#!/usr/bin/env python3
"""Alert engine: diff the previous and the new catalog, store journal events, notify watchers on Telegram.

Events (public.journal_events):
  oak_added / oak_removed   an OAK field code became active / inactive for a journal (per code)
  oak_warned                the journal got a new OAK warning (predatory list, discontinued, ...)
  scopus_discontinued       Scopus coverage-ended flag switched on
  quartile_changed          SJR quartile changed (both known)
  apc_changed               APC in USD changed (both known) or the APC model changed
Recipients: users with a linked Telegram chat and notify_mode != 'off'
  * journal watchers get every event kind they enabled in notify_events
  * field-code watchers get oak_added for that code when 'new_in_code' is enabled
  * notify_mode 'weekly' is delivered only on the scheduled (Monday) run; 'instant' on every run
Deduplicated by public.notifications (user, event, channel).

Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, TELEGRAM_BOT_TOKEN.  Usage:
  python scripts/alerts.py --old /tmp/old.json [--new data/jurnal_data.json] [--scheduled] [--dry-run]
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SITE = os.environ.get('SITE_URL', 'https://mahmudbey.github.io/Jurnal/')
REMOVED = {'Chiqarildi', 'Oldin chiqarilgan'}
L = {
    'oak_added': ['OAK ro‘yxatiga kiritildi', 'Включён в перечень ВАК', 'Added to the OAK list'],
    'oak_removed': ['OAK ro‘yxatidan chiqarildi', 'Исключён из перечня ВАК', 'Removed from the OAK list'],
    'oak_warned': ['OAK ogohlantirishi', 'Предупреждение ВАК', 'OAK warning'],
    'scopus_discontinued': ['Scopus qamrovi to‘xtagan bo‘lishi mumkin', 'Индексирование Scopus могло прекратиться', 'Scopus coverage may have ended'],
    'quartile_changed': ['Kvartil o‘zgardi', 'Изменился квартиль', 'Quartile changed'],
    'index_changed': ['Indekslash holati o‘zgardi', 'Изменился статус индексации', 'Indexing status changed'],
    'apc_changed': ['APC o‘zgardi', 'Изменился APC', 'APC changed'],
    'head': ['🔔 <b>Jurnallar atlasi: kuzatuvingiz bo‘yicha yangiliklar</b>', '🔔 <b>Атлас журналов: изменения по вашим подпискам</b>', '🔔 <b>Journal Atlas: updates on your watch list</b>'],
    'code': ['shifr', 'шифр', 'code'],
    'foot': ['Yakuniy qaror OAK va ilmiy kengashda. Sozlamalar: /kuzatuv, /stop', 'Окончательное решение — ВАК и учёный совет. Настройки: /kuzatuv, /stop', 'Final decisions rest with the OAK. Settings: /kuzatuv, /stop'],
}
LI = {'uz': 0, 'ru': 1, 'en': 2}


def active_codes(j: dict) -> set:
    return {r[0] for r in j.get('cd') or [] if isinstance(r, list) and r and r[1] not in REMOVED and not (len(r) > 3 and r[3])}


def wos_eds(j: dict) -> list:
    return sorted(x[4:] for x in j.get('ix') or [] if str(x).startswith('WoS '))


def scl_state(j: dict):
    s = j.get('scl')
    return None if not s else 'discontinued' if s.get('d') else 'active' if s.get('a') else 'inactive'


def index_change(o: dict, j: dict) -> dict:
    """WoS editions / Scopus source-list status that changed between two runs.
    Only compared once the old record already came from the same official list (no flood on first import)."""
    ch = {}
    if o.get('wsrc') == 'mjl' and wos_eds(o) != wos_eds(j):
        ch['WoS'] = [', '.join(wos_eds(o)) or '—', ', '.join(wos_eds(j)) or '—']
    if o.get('scl') and scl_state(o) != scl_state(j):
        ch['Scopus'] = [scl_state(o), scl_state(j) or '—']
    return ch


def diff(old: dict, new: dict, date: str) -> list[dict]:
    O = {j['id']: j for j in old.get('j', [])}
    ev = []
    for j in new.get('j', []):
        o = O.get(j['id'], {})
        a, b = active_codes(o), active_codes(j)
        for c in sorted(b - a):
            ev.append({'journal_id': j['id'], 'kind': 'oak_added', 'code': c, 'payload': {'n': j['n']}})
        for c in sorted(a - b):
            ev.append({'journal_id': j['id'], 'kind': 'oak_removed', 'code': c, 'payload': {'n': j['n']}})
        ow_o = {json.dumps(w, sort_keys=True) for w in o.get('ow') or []}
        new_w = [w for w in j.get('ow') or [] if json.dumps(w, sort_keys=True) not in ow_o]
        if new_w and o:
            ev.append({'journal_id': j['id'], 'kind': 'oak_warned', 'code': None, 'payload': {'n': j['n'], 't': new_w[0].get('t'), 'u': new_w[0].get('u')}})
        if j.get('scd') and o and not o.get('scd') and o.get('scdt'):
            ev.append({'journal_id': j['id'], 'kind': 'scopus_discontinued', 'code': None, 'payload': {'n': j['n'], 'scv': j.get('scv')}})
        if o.get('q') and j.get('q') and o['q'] != j['q']:
            ev.append({'journal_id': j['id'], 'kind': 'quartile_changed', 'code': None, 'payload': {'n': j['n'], 'from': o['q'], 'to': j['q']}})
        for k, (a2, b2) in index_change(o, j).items():
            ev.append({'journal_id': j['id'], 'kind': 'index_changed', 'code': k, 'payload': {'n': j['n'], 'from': a2, 'to': b2}})
        uo, un = o.get('usd'), j.get('usd')
        if (isinstance(uo, (int, float)) and isinstance(un, (int, float)) and uo != un) or (o.get('apk') and j.get('apk') and o['apk'] != j['apk'] and 'unk' not in (o['apk'], j['apk'])):
            ev.append({'journal_id': j['id'], 'kind': 'apc_changed', 'code': None, 'payload': {'n': j['n'], 'from': uo, 'to': un, 'kfrom': o.get('apk'), 'kto': j.get('apk')}})
    for e in ev:
        e['sync_date'] = date
    return ev


class SB:
    def __init__(self, url: str, key: str):
        self.url, self.key = url.rstrip('/'), key
        self.h = {'apikey': key, 'Content-Type': 'application/json', **({} if key.startswith('sb_') else {'Authorization': f'Bearer {key}'})}

    def req(self, method: str, path: str, body=None, prefer: str | None = None):
        h = dict(self.h)
        if prefer:
            h['Prefer'] = prefer
        r = urllib.request.Request(self.url + '/rest/v1/' + path, method=method, headers=h,
                                   data=json.dumps(body, ensure_ascii=False).encode() if body is not None else None)
        with urllib.request.urlopen(r, timeout=60) as resp:
            raw = resp.read()
            return json.loads(raw) if raw else None

    def all(self, path: str, page: int = 1000) -> list:
        out, start = [], 0
        while True:
            sep = '&' if '?' in path else '?'
            rows = self.req('GET', f'{path}{sep}limit={page}&offset={start}') or []
            out += rows
            if len(rows) < page:
                return out
            start += page


def tg_send(token: str, chat: int, text: str) -> tuple[bool, str]:
    body = json.dumps({'chat_id': chat, 'text': text, 'parse_mode': 'HTML', 'disable_web_page_preview': True}).encode()
    r = urllib.request.Request(f'https://api.telegram.org/bot{token}/sendMessage', data=body, headers={'Content-Type': 'application/json'})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(r, timeout=30):
                return True, ''
        except urllib.error.HTTPError as e:
            msg = e.read().decode('utf-8', 'replace')[:300]
            if e.code == 429:
                try:
                    time.sleep(min(30, json.loads(msg).get('parameters', {}).get('retry_after', 3)))
                except Exception:
                    time.sleep(3)
                continue
            return False, f'{e.code} {msg}'
        except Exception as e:  # network
            time.sleep(2)
            last = str(e)
    return False, 'retries exhausted'


def esc(s) -> str:
    return str(s if s is not None else '').replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')


def line(e: dict, li: int) -> str:
    p = e.get('payload') or {}
    t = f"• <b>{esc(p.get('n', e['journal_id']))}</b> — {L[e['kind']][li]}"
    if e.get('code') and e['kind'] != 'index_changed':
        t += f" ({L['code'][li]} {esc(e['code'])})"
    if e['kind'] == 'quartile_changed':
        t += f": {esc(p.get('from'))} → {esc(p.get('to'))}"
    if e['kind'] == 'index_changed':
        t += f" ({esc(e.get('code'))}: {esc(p.get('from'))} → {esc(p.get('to'))})"
    if e['kind'] == 'apc_changed' and (p.get('from') is not None or p.get('to') is not None):
        t += f": ${esc(p.get('from'))} → ${esc(p.get('to'))}"
    if e['kind'] == 'oak_warned' and p.get('t'):
        t += f": {esc(p['t'])}"
    return t + f"\n  {SITE}#j-{urllib.parse.quote(e['journal_id'])}"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--old', required=True)
    ap.add_argument('--new', default=str(ROOT / 'data' / 'jurnal_data.json'))
    ap.add_argument('--date', default=dt.date.today().isoformat())
    ap.add_argument('--scheduled', action='store_true', help='weekly digests are delivered only on scheduled runs')
    ap.add_argument('--dry-run', action='store_true')
    a = ap.parse_args()
    old = json.loads(Path(a.old).read_text(encoding='utf-8')) if Path(a.old).exists() else {'j': []}
    new = json.loads(Path(a.new).read_text(encoding='utf-8'))
    if not old.get('j'):
        print('no previous snapshot - nothing to compare'); return
    ev = diff(old, new, a.date)
    kinds = {}
    for e in ev:
        kinds[e['kind']] = kinds.get(e['kind'], 0) + 1
    print(json.dumps({'events': len(ev), 'by_kind': kinds}, ensure_ascii=False))
    if a.dry_run or not ev:
        return
    url, key, tok = os.environ.get('SUPABASE_URL'), os.environ.get('SUPABASE_SERVICE_ROLE_KEY'), os.environ.get('TELEGRAM_BOT_TOKEN')
    if not (url and key):
        print('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY missing - events not stored'); return
    sb = SB(url, key)
    stored = []
    for k in range(0, len(ev), 500):
        stored += sb.req('POST', 'journal_events?on_conflict=journal_id,kind,code,sync_date&select=id,journal_id,kind,code,payload',
                         ev[k:k + 500], prefer='resolution=merge-duplicates,return=representation') or []
    print(f'stored {len(stored)} events')
    if not tok:
        print('TELEGRAM_BOT_TOKEN missing - no messages sent'); return
    profiles = [p for p in sb.all('profiles?select=id,tg_chat_id,lang,notify_mode,notify_events&tg_chat_id=not.is.null')
                if p['notify_mode'] == 'instant' or (p['notify_mode'] == 'weekly' and a.scheduled)]
    if not profiles:
        print('no recipients'); return
    watches = sb.all('watches?select=user_id,kind,ref')
    by_user: dict[str, list] = {}
    for w in watches:
        by_user.setdefault(w['user_id'], []).append(w)
    already = {(n['user_id'], n['event_id']) for n in sb.all(f"notifications?select=user_id,event_id&channel=eq.telegram&event_id=gte.{min(e['id'] for e in stored)}")}
    sent = failed = 0
    for p in profiles:
        ws = by_user.get(p['id'], [])
        if not ws:
            continue
        wj = {w['ref'] for w in ws if w['kind'] == 'journal'}
        wc = {w['ref'] for w in ws if w['kind'] == 'code'}
        prefs = set(p.get('notify_events') or [])
        mine = [e for e in stored if (p['id'], e['id']) not in already and (
            (e['journal_id'] in wj and e['kind'] in prefs) or
            (e['kind'] == 'oak_added' and 'new_in_code' in prefs and e.get('code') and (e['code'] in wc or e['code'][:2] in wc)))]
        if not mine:
            continue
        li = LI.get(p.get('lang') or 'uz', 0)
        body = '\n\n'.join(line(e, li) for e in mine[:25])
        more = f"\n\n… +{len(mine) - 25}" if len(mine) > 25 else ''
        ok, err = tg_send(tok, p['tg_chat_id'], f"{L['head'][li]}\n\n{body}{more}\n\n<i>{L['foot'][li]}</i>")
        rows = [{'user_id': p['id'], 'event_id': e['id'], 'channel': 'telegram', 'status': 'sent' if ok else 'failed',
                 'error': None if ok else err[:500], 'sent_at': dt.datetime.now(dt.timezone.utc).isoformat() if ok else None} for e in mine]
        sb.req('POST', 'notifications?on_conflict=user_id,event_id,channel', rows, prefer='resolution=ignore-duplicates,return=minimal')
        sent += ok
        failed += not ok
        time.sleep(0.05)
    print(json.dumps({'messages_sent': sent, 'failed': failed}))


if __name__ == '__main__':
    sys.exit(main())
