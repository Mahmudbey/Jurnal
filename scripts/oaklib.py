"""Shared helpers for the Jurnallar atlasi data pipeline.

Pure functions only (no network), so they can be unit-tested.
"""
from __future__ import annotations

import json
import re
import unicodedata

# ---------------------------------------------------------------- names
_HOMO = str.maketrans({'а': 'a', 'в': 'b', 'е': 'e', 'к': 'k', 'м': 'm', 'н': 'h', 'о': 'o', 'р': 'p',
                       'с': 'c', 'т': 't', 'у': 'y', 'х': 'x', 'і': 'i', 'ј': 'j', 'ѕ': 's', 'ё': 'e'})
TR = {'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ё': 'yo', 'ж': 'j', 'з': 'z', 'и': 'i',
      'й': 'y', 'к': 'k', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't',
      'у': 'u', 'ф': 'f', 'х': 'x', 'ц': 'ts', 'ч': 'ch', 'ш': 'sh', 'щ': 'sh', 'ъ': '', 'ы': 'i', 'ь': '',
      'э': 'e', 'ю': 'yu', 'я': 'ya', 'ў': 'o', 'қ': 'q', 'ғ': 'g', 'ҳ': 'h'}
_FILLER = re.compile(r'(jurnali|journal|журнали|jurnal|ilmiy|илмий|elektron|электрон)')


def clean_name(s: str) -> str:
    """Display name: drop embedded URLs and the '[Чиқарилган]' marker."""
    s = re.sub(r'\s*\(https?://[^)]*\)', '', s or '')
    s = re.sub(r'^\s*\[Чиқарилган\]\s*', '', s)
    return s.strip()


def key(s: str) -> str:
    """Strict key: NFKC, lower, Cyrillic homoglyphs -> Latin, no punctuation."""
    s = unicodedata.normalize('NFKC', s or '').lower()
    s = re.sub(r'\[чиқарилган\]', '', s)
    s = re.sub(r'\(https?://[^)]*\)', '', s)
    s = s.translate(_HOMO)
    return re.sub(r'[^\w]+', '', s)


def tkey(s: str) -> str:
    """Loose key: full Uzbek Cyrillic->Latin transliteration, filler words removed."""
    s = unicodedata.normalize('NFKC', s or '').lower()
    s = re.sub(r'\[чиқарилган\]|\(\d{4}\)', '', s)
    s = re.sub(r'\(https?://[^)]*\)', '', s)
    for ch in 'ʻ‘’\'`ʼ':
        s = s.replace(ch, '')
    s = ''.join(TR.get(c, c) for c in s)
    s = _FILLER.sub('', s)
    return re.sub(r'[^a-z0-9]+', '', s)


def nk(s: str) -> str:
    """Key for warning lists: drops parenthetical parts and a leading 'the'."""
    s = unicodedata.normalize('NFKC', s or '').lower()
    s = re.sub(r'\([^)]*\)', '', s)
    s = re.sub(r'^the\s+', '', s).replace('&', ' and ')
    return re.sub(r'[^a-z0-9а-яёўқғҳ]+', '', s)


def issn(s) -> str:
    s = re.sub(r'[^0-9Xx]', '', str(s) if s == s and s is not None else '')
    return (s[:4] + '-' + s[4:]).upper() if len(s) == 8 else ''


# ---------------------------------------------------------------- dates
MONTHS = {'январ': 1, 'феврал': 2, 'март': 3, 'апрел': 4, 'май': 5, 'мая': 5, 'июн': 6, 'июл': 7,
          'август': 8, 'сентябр': 9, 'октябр': 10, 'ноябр': 11, 'декабр': 12}


def pdate(s: str) -> str:
    """'24.09.2025', '8 май 2026 й,' -> ISO date; '' if not a full date."""
    s = (s or '').strip()
    m = re.match(r'(\d{1,2})\.(\d{1,2})\.(\d{4})', s)
    if m:
        return f'{m[3]}-{int(m[2]):02d}-{int(m[1]):02d}'
    m = re.match(r'(\d{1,2})\s+([а-яўқғҳ]+)\s+(\d{4})', s.lower())
    if m:
        for k, v in MONTHS.items():
            if m[2].startswith(k):
                return f'{m[3]}-{v:02d}-{int(m[1]):02d}'
    return ''


def iso_or_year(s: str) -> str:
    """Full date if present, else 'YYYY-01-01' for year-only values ('2019 йил')."""
    d = pdate(s)
    if d:
        return d
    m = re.match(r'^\s*(\d{4})', s or '')
    return m[1] + '-01-01' if m else ''


def validity(cd: list) -> list:
    """cd rows [code, status, added, removed, decision] -> [[code, from, to]]; to='?' = removed, date unknown."""
    out = []
    for c in cd:
        if not isinstance(c, list) or len(c) < 4:
            continue
        removed = bool(re.search('chiqar', c[1] or '', re.I))
        f = iso_or_year(c[2])
        t = (iso_or_year(c[3]) or '?') if removed else ''
        if t and t != '?' and f and t < f:
            f = ''
        out.append([c[0], f, t])
    return out


def status_at(iv: list, code: str, date: str) -> str:
    """'ok' | 'no' | 'unk' for an OAK-list journal on a date (mirrors the web app)."""
    rows = [r for r in iv if r[0] == code]
    if not rows:
        return 'no'
    best = None
    for _, f, t in rows:
        if t == '?':
            best = best or 'unk'
            continue
        if f and date < f:
            if re.fullmatch(r'\d{4}-01-01', f):
                best = best if best == 'ok' else 'unk'
            else:
                best = best or 'no'
            continue
        if t and date >= t:
            best = best or 'no'
            continue
        return 'ok'
    return best or 'unk'


# ---------------------------------------------------------------- decisions
def decision_key(s: str):
    """'Қарор № 219/5 (22.12.2015)' -> ('219', '219/5'); '10.06.2026 қарори' -> ('D2026-06-10', ...)."""
    s = s or ''
    m = re.search(r'(?<![\d.])(\d{3})(?!\d)(?:\s*/\s*([\d.]+))?', s)
    if m:
        return m[1], m[0].replace(' ', '')
    d = pdate(s)
    if d:
        return 'D' + d, s.strip()
    return None, None


DECISION_RE = re.compile(r'(\d{4})\s*йил\s*(\d{1,2})\s*([а-яўқғҳ]+)\w*\s*(?:даги)?\s*(\d{3})(?:/[\d.]+)?\s*-?\s*сон', re.I)


def decisions_in_text(txt: str):
    for y, d, mon, no in DECISION_RE.findall(txt or ''):
        for k, v in MONTHS.items():
            if mon.lower().startswith(k):
                yield no, f'{y}-{v:02d}-{int(d):02d}'
                break


# ---------------------------------------------------------------- OAK list payload
def parse_next_payload(html: str) -> dict:
    """Extract {"payload": {...}} from a Next.js page's self.__next_f.push chunks."""
    chunks = re.findall(r'self\.__next_f\.push\(\[1,"((?:\\.|[^"\\])*)"\]\)', html)
    s = ''.join(json.loads('"' + c + '"') for c in chunks)
    i = s.find('{"payload"')
    if i < 0:
        raise ValueError('payload not found in OAK list page')
    obj, _ = json.JSONDecoder().raw_decode(s[i:])
    return obj['payload']


def decode_rows(payload: dict) -> list:
    cols, dicts = payload['columns'], payload['dicts']
    return [{c: (dicts[c][v] if c in dicts else v) for c, v in zip(cols, r)} for r in payload['rows']]


STATUS = {'Актив': 'Aktiv', 'Қўшилди': 'Qo‘shildi', 'Олдин чиқарилган': 'Oldin chiqarilgan',
          'Чиқарилди': 'Chiqarildi', 'Ўзгартирилди': 'O‘zgartirildi'}
KIND = {'Миллий': 'M', 'МДҲ': 'R', 'Хорижий': 'X'}


def lat_title(s: str) -> str:
    return ''.join(TR.get(c.lower(), c) for c in s).title() if s else ''
