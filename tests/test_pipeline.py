import json, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import oaklib as L
import sync


def test_pdate():
    assert L.pdate('24.09.2025') == '2025-09-24'
    assert L.pdate('8 май 2026 й,') == '2026-05-08'
    assert L.pdate('30 сентябрь 2022 йил') == '2022-09-30'
    assert L.pdate('2019 йил') == ''
    assert L.iso_or_year('2019 йил') == '2019-01-01'


def test_keys_merge_scripts():
    assert L.tkey('Бухоро давлат университети илмий ахбороти') == L.tkey('Buxoro davlat universiteti ilmiy axboroti')
    assert L.key('Вoпрoсы') == L.key('Вопросы')  # Latin 'o' homoglyph
    assert L.clean_name('Termiz ... xabarnomasi (https://xabarnoma.terdpi.uz)') == 'Termiz ... xabarnomasi'


def test_validity_and_status():
    cd = [['02', 'Chiqarildi', '27.09.2024', '10.06.2026', ''], ['01', 'Aktiv', '2019 йил', '', ''],
          ['03', 'Oldin chiqarilgan', '2019 йил', '22.12.2015', '219/5'], ['04', 'Chiqarildi', '2019 йил', '', '']]
    iv = L.validity(cd)
    assert iv[0] == ['02', '2024-09-27', '2026-06-10']
    assert iv[2] == ['03', '', '2015-12-22']          # removal before the 2019 list
    assert iv[3] == ['04', '2019-01-01', '?']
    assert L.status_at(iv, '02', '2026-05-01') == 'ok'
    assert L.status_at(iv, '02', '2026-06-10') == 'no'  # removal day itself no longer counts
    assert L.status_at(iv, '02', '2024-01-01') == 'no'
    assert L.status_at(iv, '01', '2018-03-01') == 'unk'  # before an approximate start
    assert L.status_at(iv, '03', '2014-01-01') == 'ok'
    assert L.status_at(iv, '04', '2025-01-01') == 'unk'
    assert L.status_at(iv, '09', '2025-01-01') == 'no'


def test_decision_keys():
    assert L.decision_key('Қарор № 219/5 (22.12.2015)') == ('219', '219/5')
    assert L.decision_key('№ 388/5') == ('388', '388/5')
    assert L.decision_key('10.06.2026 қарори')[0] == 'D2026-06-10'
    assert L.decision_key('') == (None, None)
    assert list(L.decisions_in_text('ОАК Раёсатининг 2026 йил 5 мартдаги 382/5-сон қарори')) == [('382', '2026-03-05')]


def test_payload_parse():
    payload = {"payload": {"total": 1, "columns": ["name", "code"], "dicts": {"name": ["A"]}, "rows": [[0, "01.00.00"]]}}
    inner = json.dumps('4:["$","$Le",null,' + json.dumps(payload) + ']')[1:-1]
    html = f'<script>self.__next_f.push([1,"{inner}"])</script>'
    p = L.parse_next_payload(html)
    assert L.decode_rows(p) == [{'name': 'A', 'code': '01.00.00'}]


def _row(name, code, status='Актив', added='2019 йил', removed='', decision='', kind='Миллий'):
    return {'name': name, 'place': 'Тошкент', 'org': 'Org', 'code': code, 'area': '', 'note': '', 'kind': kind,
            'status': status, 'added': added, 'year': 2019, 'removed': removed, 'decision': decision, 'src': '', 'link': ''}


def test_diff_and_merge():
    J = [{'id': 'oak1', 'n': 'Mexanika muammolari jurnali', 't': 'M', 'cd': [['01', 'Aktiv', '2019 йил', '', '']]},
         {'id': 'oak2', 'n': 'Уголь', 't': 'R', 'cd': [['04', 'Aktiv', '2019 йил', '', '']]},
         {'id': 'oak3', 'n': 'Уголь', 't': 'R', 'cd': [['05', 'Aktiv', '2019 йил', '', '']]}]
    merged = sync.merge_duplicates(J, {})
    assert merged == [('oak2', 'oak3')] and len(J) == 2 and J[1]['aliases'] == ['oak3']
    rows = [_row('Mexanika muammolari jurnali', '01.00.00'), _row('Mexanika muammolari jurnali', '05.00.00', 'Қўшилди', '10.04.2026', '', '№384'),
            _row('Yangi jurnal', '13.00.00', 'Қўшилди', '26.08.2026', '', '№ 388/5'),
            _row('Уголь', '04.00.00', 'Чиқарилди', '2019 йил', '10.06.2026', '10.06.2026 қарори', 'МДҲ')]
    patches, _ = sync.diff_oak(J, rows, '2026-11-29', {})
    assert patches['oak1']['op'] == 'update' and ['05', 'Qo‘shildi', '10.04.2026', '', '№384'] in patches['oak1']['fields']['cd']
    assert patches['oak2']['fields']['cd'][0][1] == 'Chiqarildi'
    new = [p for k, p in patches.items() if p['op'] == 'add']
    assert len(new) == 1 and new[0]['fields']['n'] == 'Yangi jurnal' and new[0]['date'] == '2026-08-26'
    sync.apply(J, patches)
    assert any(j['n'] == 'Yangi jurnal' for j in J)


def test_data_file_integrity():
    p = Path(__file__).resolve().parents[1] / 'data' / 'jurnal_data.json'
    if not p.exists():
        import pytest
        pytest.skip('catalog lives in private storage; run scripts/state.py pull first')
    d = json.loads(p.read_text(encoding='utf-8'))
    ids = [j['id'] for j in d['j']]
    assert len(ids) == len(set(ids))
    aliases = {a for j in d['j'] for a in j.get('aliases', [])}
    assert not aliases & set(ids)
    for j in d['j']:
        assert j['t'] in ('M', 'R', 'X', 'I') and j['n']
        if j['t'] != 'I':
            assert isinstance(j.get('iv'), list)


def test_openalex_apc_rules():
    import enrich_openalex as E
    J = [{'id': 'a', 'n': 'Gold', 't': 'I', 'ip': '1111-1111', 'cd': ['01']},
         {'id': 'b', 'n': 'Hybrid', 't': 'I', 'ip': '2222-2222', 'cd': ['01'], 'apc': 'free', 'hy': 1},
         {'id': 'e', 'n': 'NoEvidence', 't': 'I', 'cd': ['01'], 'apc': 'free', 'hy': 1, 'oa': False, 'pub': 'Small Press'},
         {'id': 'c', 'n': 'Uncovered', 't': 'M', 'ip': '3333-3333', 'cd': [['01', 'Aktiv', '2019 йил', '', '']]},
         {'id': 'd', 'n': 'Verified', 't': 'I', 'ip': '4444-4444', 'cd': ['05'], 'apc': 'paid', 'apa': 100, 'apcur': 'USD'}]
    S = lambda **k: {'id': 'https://openalex.org/S1', 'issn': [], 'counts_by_year': [], **k}
    oa = {'1111-1111': S(is_oa=True, is_in_doaj=True, apc_usd=2000, apc_prices=[{'price': 1800, 'currency': 'EUR'}],
                         counts_by_year=[{'year': 2025, 'works_count': 300}, {'year': 2024, 'works_count': 240}, {'year': 2023, 'works_count': 210}]),
          '2222-2222': S(is_oa=False, is_in_doaj=False, apc_usd=3500),
          '3333-3333': S(counts_by_year=[{'year': 2025, 'works_count': 0}]),
          '4444-4444': S(is_oa=True, is_in_doaj=True, apc_usd=999)}
    E.apply(J, oa, '2026-11-29')
    g, h, u, v, e = J[0], J[1], J[3], J[4], J[2]
    assert e['apk'] == 'unk' and e['apc'] == '?'
    assert (g['apc'], g['apk'], g['usd'], g['apa'], g['apcur'], g['wy'], g['wy3']) == ('paid', 'gold', 2000, 1800, 'EUR', 300, 250)
    assert (h['apc'], h['apk'], h['usd'], h['oafee']) == ('free', 'hybrid', 0, 3500)   # optional OA fee is not an APC
    assert 'wy' not in u                                                                # zero coverage ≠ zero articles
    assert v['apa'] == 100 and v.get('usd') is None                                     # hand-verified amount kept


def test_merge_side_helpers():
    import merge_side as M
    assert M.rv_norm('Double anonymous peer review') == 'double-blind'
    assert M.rv_norm('Anonymous peer review') == 'single-blind'
    assert M.rv_norm('Open peer review') == 'open'
    assert M.rv_norm('Blind peer review') == 'blind'
    assert M.speed(60) == 'f' and M.speed(150) == 'a' and M.speed(300) == 's' and M.speed(400) == 'v'


def test_scopus_parse():
    import enrich_scopus as S
    e = {'source-id': '130128', 'citeScoreYearInfoList': {'citeScoreCurrentMetric': '0.8', 'citeScoreCurrentMetricYear': '2025', 'citeScoreTracker': '0.9'},
         'SNIPList': {'SNIP': [{'@year': '2025', '$': '0.518'}]}, 'SJRList': {'SJR': [{'@year': '2025', '$': '0.253'}]},
         'coverageStartYear': '1994', 'coverageEndYear': '2026', 'subject-area': [{'$': 'Applied Mathematics'}], 'dc:title': 'JMS'}
    r = S.parse(e, 2026)
    assert r['sc'] == 130128 and r['cs'] == 0.8 and r['cst'] == 0.9 and r['snip'] == 0.518 and r['scv'] == [1994, 2026] and r['scd'] is False
    assert S.parse({**e, 'coverageEndYear': '2019'}, 2026)['scd'] is True


def test_timeline_stats_and_dates():
    import enrich_timeline as T
    assert T.pdate('9 March 2024').isoformat() == '2024-03-09'
    assert T.pdate('2024-03-09').isoformat() == '2024-03-09'
    assert T.stats([1, 2, 3]) is None
    s = T.stats(list(range(10, 110, 10)))
    assert s[3] == 10 and s[0] <= s[1] <= s[2]


def test_ids_norm_strict():
    import enrich_ids as I
    assert I.norm('«Вычислительные технологии»') == I.norm('Вычислительные Технологии')
    assert I.norm('Ёлка (Russia)') == 'елка'
    assert I.norm('Journal A') != I.norm('Journal B')


def test_alerts_diff():
    import alerts as A
    old = {'j': [{'id': 'x', 'n': 'X', 'cd': [['01', 'Aktiv', '2019', '', '']], 'q': 'Q2', 'usd': 1000},
                 {'id': 'y', 'n': 'Y', 'cd': [['05', 'Aktiv', '2019', '', '']]}]}
    new = {'j': [{'id': 'x', 'n': 'X', 'cd': [['01', 'Aktiv', '2019', '', ''], ['05', 'Qo‘shildi', '2026', '', '']], 'q': 'Q1', 'usd': 1200,
                  'ow': [{'k': 'pred', 't': 'list'}]},
                 {'id': 'y', 'n': 'Y', 'cd': [['05', 'Chiqarildi', '2019', '2026', '']]}]}
    ev = {(e['journal_id'], e['kind'], e['code']) for e in A.diff(old, new, '2026-12-07')}
    assert ('x', 'oak_added', '05') in ev and ('y', 'oak_removed', '05') in ev
    assert ('x', 'quartile_changed', None) in ev and ('x', 'apc_changed', None) in ev and ('x', 'oak_warned', None) in ev
    assert A.diff(new, new, '2026-12-07') == []


def test_ann_conflicts_and_blank_fill():
    import sync
    J = [{'id': 'oak1', 'n': 'A J', 't': 'X', 'cd': [['05', 'Aktiv', '2019 йил', '', '']]},
         {'id': 'oak2', 'n': 'B J', 't': 'X', 'cd': [['06', 'Chiqarildi', '2019 йил', '10.06.2026', '']]}]
    ov = {'ann_conflicts': {'oak1': {'code': '05', 'date': '13.06.2026', 'url': 'https://oak.uz/pages/30601'},
                            'oak2': {'code': '06', 'date': '13.06.2026', 'url': 'https://oak.uz/pages/30601'}}}
    assert sync.ann_conflicts(J, ov) == 1
    assert J[0]['ow'][0]['k'] == 'oc' and 'ow' not in J[1]
    rows = [{'name': 'B J', 'code': '06.00.00', 'status': 'Чиқарилди', 'added': '2019 йил',
             'removed': '10.06.2026', 'decision': '№386', 'kind': 'Хорижий'}]
    patches, _ = sync.diff_oak(J, rows, '2026-12-03', {})
    assert patches['oak2']['fields']['cd'][0][4] == '№386'


def test_server_rate_and_cap():
    import nethttp
    assert nethttp.server_rate({'X-Rate-Limit-Limit': '3', 'X-Rate-Limit-Interval': '1s'}) == 3.0
    assert nethttp.server_rate({'X-Rate-Limit-Limit': '50', 'X-Rate-Limit-Interval': '10s'}) == 5.0
    assert nethttp.server_rate({}) is None and nethttp.server_rate({'X-Rate-Limit-Limit': 'x'}) is None
    nethttp._learn('h.test', {'X-Rate-Limit-Limit': '1', 'X-Rate-Limit-Interval': '1s'})
    assert abs(nethttp._cap['h.test'] - 0.8) < 1e-9


def test_quality_measure_and_gate():
    import quality as Q
    js = [{'id': 'oak1', 'ip': '1234-5678', 'em': 'a@b', 'apc': '?', 'ix': ['WoS ESCI']},
          {'id': 'x2', 'site': 'http://s', 'apc': 'free', 'sc': 1}]
    m = Q.measure(js)
    assert m['n'] == 2 and m['f']['issn'] == [1, 50.0] and m['f']['apc'] == [1, 50.0]
    assert m['f']['scopus'][0] == 1 and m['f']['wos'][0] == 1
    cur = {'groups': {'all': m}}
    assert Q.gate(cur, None) == []
    prev = {'groups': {'all': {'n': 100, 'f': {'issn': [90, 90.0]}}}}
    bad = Q.gate(cur, prev)
    assert any('journals' in b for b in bad) and any('issn' in b for b in bad)


def test_index_change_events():
    import alerts as A
    old = {'j': [{'id': 'a', 'n': 'A', 'wsrc': 'mjl', 'ix': ['WoS ESCI'], 'scl': {'a': 1}},
                 {'id': 'b', 'n': 'B', 'ix': []}]}
    new = {'j': [{'id': 'a', 'n': 'A', 'wsrc': 'mjl', 'ix': ['WoS SCIE'], 'scl': {'a': 1, 'd': 1}},
                 {'id': 'b', 'n': 'B', 'wsrc': 'mjl', 'ix': ['WoS ESCI'], 'scl': {'a': 1}}]}
    ev = [e for e in A.diff(old, new, '2026-12-07') if e['kind'] == 'index_changed']
    assert {(e['journal_id'], e['code']) for e in ev} == {('a', 'WoS'), ('a', 'Scopus')}  # no event for first import of b
    e = next(x for x in ev if x['code'] == 'Scopus')
    assert e['payload']['from'] == 'active' and e['payload']['to'] == 'discontinued'
    assert 'shifr' not in A.line(e, 0) and 'Scopus: active → discontinued' in A.line(e, 0)


def test_warehouse_tables(tmp_path, monkeypatch):
    import gzip as G, csv as C, io as I
    import warehouse as W
    monkeypatch.setattr(W, 'OUT', tmp_path)
    D = {'meta': {'version': 'v1', 'quality': {'hist': [{'d': '2026-12-07', 'n': 2, 'p': {'issn': 50.0}}]}},
         'j': [{'id': 'oak1', 'n': 'A', 'ip': '1234-5678', 'ix': ['WoS ESCI', 'UzRes'], 'cd': [['05', 'Aktiv', '2019', '']],
                'scl': {'a': 1, 'd': 1}, 'pt': [30, 60, 90, 'cr'], 'usd': 'n/a'},
               {'id': 'x', 'n': 'B, "quoted"', 'oa': False}]}
    man = W.build(D)
    assert {k: v['rows'] for k, v in man['tables'].items()} == {'journals': 2, 'indexes': 2, 'oak_codes': 1, 'quality': 1}
    rows = list(C.DictReader(I.StringIO(G.decompress((tmp_path / 'journals.csv.gz').read_bytes()).decode())))
    a, b = rows
    assert a['oak'] == 'true' and a['wos_editions'] == 'ESCI' and a['scopus_list'] == 'discontinued'
    assert a['sub_to_pub_days'] == '60' and a['apc_usd'] == '' and b['name'] == 'B, "quoted"' and b['open_access'] == 'false'
    assert W.build(D)['tables']['journals']['sha256'] == man['tables']['journals']['sha256']  # deterministic
