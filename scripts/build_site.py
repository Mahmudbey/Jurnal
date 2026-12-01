#!/usr/bin/env python3
"""Assemble the static site into _site/ (used by GitHub Pages and for local preview).

Env: SUPABASE_URL, SUPABASE_ANON_KEY (public anon key; safe in the browser), MAX_UPLOAD_MB.
"""
import json, os, shutil, gzip, datetime as dt
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / '_site'
if OUT.exists():
    shutil.rmtree(OUT)
shutil.copytree(ROOT / 'web', OUT, ignore=shutil.ignore_patterns('data', 'src'))
_full = json.loads((ROOT / 'data' / 'jurnal_data.json').read_text(encoding='utf-8'))
# the site gets a slimmer copy: fields the UI never reads stay in the repo file only
_DROP = {'sct', 'sjrS', 'oafee_p', 'fen', 'fed', 'dep', 'pid', 'board', 'rvs'}
for _j in _full['j']:
    for _k in _DROP & _j.keys():
        del _j[_k]
    if isinstance(_j.get('tl'), dict):
        _j['tl'].pop('n', None)
(OUT / 'data.json').write_text(json.dumps(_full, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
shutil.copy(ROOT / 'data' / 'decisions.json', OUT / 'decisions.json')
# public values (safe in the browser; data is protected by RLS). Override with env for forks.
cfg = {'supabaseUrl': os.environ.get('SUPABASE_URL') or 'https://hxzuhsbdwnodqmaajxph.supabase.co',
       'supabaseAnonKey': os.environ.get('SUPABASE_ANON_KEY') or 'sb_publishable_3WH85fzLdrWsrzDXFaDCAQ_YBM5eNqk',
       'telegramBot': 'jurnal1bot',
       'maxUploadMB': int(os.environ.get('MAX_UPLOAD_MB', '20') or 20), 'siteName': 'Jurnallar atlasi'}
(OUT / 'config.js').write_text('window.ATLAS_CONFIG = ' + json.dumps(cfg, ensure_ascii=False, indent=1) + ';\n', encoding='utf-8')
meta = json.loads((OUT / 'data.json').read_text(encoding='utf-8'))['meta']
# small machine-readable endpoints for other systems
(OUT / 'api').mkdir(exist_ok=True)
(OUT / 'api' / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding='utf-8')
d = json.loads((OUT / 'data.json').read_text(encoding='utf-8'))
oak = [j for j in d['j'] if j['t'] in ('M', 'R', 'X')]
(OUT / 'api' / 'oak.json').write_text(json.dumps({'meta': meta, 'j': oak}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
# ---- SEO / social meta, PWA manifest, service worker, RSS of OAK decisions
SITE = os.environ.get('SITE_URL', 'https://mahmudbey.github.io/Jurnal/')
desc = ("OAK (O'zbekiston), Scopus va WoS jurnallari: kvartil, CiteScore, APC, chiqish chastotasi, "
        "qabul qilinadigan formatlar (Word/LaTeX), taqriz turi va topshirishdan nashrgacha muddat.")
head = (f'<meta name="description" content="{desc}">'
        f'<meta property="og:title" content="Jurnallar atlasi"><meta property="og:description" content="{desc}">'
        f'<meta property="og:type" content="website"><meta property="og:url" content="{SITE}">'
        '<meta name="twitter:card" content="summary"><link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon.svg" type="image/svg+xml">'
        '<meta name="theme-color" content="#0071e3"><link rel="alternate" type="application/rss+xml" title="OAK qarorlari" href="api/decisions.xml">'
        f'<link rel="canonical" href="{SITE}">')
idx = (OUT / 'index.html').read_text(encoding='utf-8')
idx = idx.replace('<meta charset=utf8>', '<meta charset=utf8>' + head, 1)
idx = idx.replace('<html>', '<html lang="uz">', 1)
SWREG = '<script>if("serviceWorker"in navigator&&location.protocol==="https:")navigator.serviceWorker.register("sw.js").catch(()=>{})</script>'
head_, sep, tail = idx.rpartition('</body>')
idx = (head_ + SWREG + sep + tail) if sep and '<script' not in tail and '`' not in tail else idx + SWREG
(OUT / 'index.html').write_text(idx, encoding='utf-8')
(OUT / 'manifest.webmanifest').write_text(json.dumps({'name': 'Jurnallar atlasi', 'short_name': 'Atlas', 'start_url': '.', 'display': 'standalone',
    'background_color': '#ffffff', 'theme_color': '#0071e3', 'lang': 'uz', 'description': desc,
    'icons': [{'src': 'icon.svg', 'sizes': 'any', 'type': 'image/svg+xml', 'purpose': 'any maskable'}]}, ensure_ascii=False, indent=1), encoding='utf-8')
(OUT / 'icon.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0071e3"/><stop offset="1" stop-color="#5e5ce6"/></linearGradient></defs><rect width="512" height="512" rx="112" fill="url(#g)"/><text x="256" y="318" font-family="Arial,Helvetica,sans-serif" font-size="200" font-weight="700" fill="#fff" text-anchor="middle">JA</text></svg>', encoding='utf-8')
ver = meta.get('version', '')
(OUT / 'sw.js').write_text(f"""const V='atlas-{ver}';
self.addEventListener('install',e=>{{self.skipWaiting();e.waitUntil(caches.open(V).then(c=>c.addAll(['./','index.html','cloud.js','config.js','manifest.webmanifest','icon.svg'])))}});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 // network first (fresh data), cache fallback for offline use
 e.respondWith(fetch(e.request).then(r=>{{if(r.ok){{const c=r.clone();caches.open(V).then(x=>x.put(e.request,c))}}return r}}).catch(()=>caches.match(e.request,{{ignoreSearch:true}})))}});
""", encoding='utf-8')
from xml.sax.saxutils import escape as xe
decs = json.loads((ROOT / 'data' / 'decisions.json').read_text(encoding='utf-8')).get('decisions', [])
decs = sorted((x for x in decs if x.get('date')), key=lambda x: x['date'], reverse=True)[:60]
items = []
for x in decs:
    names = '; '.join(k['n'] for k in x.get('j', [])[:15])
    link = x.get('url') or SITE
    items.append(f"<item><title>{xe('OAK qarori ' + str(x.get('no','')) + ' (' + x['date'] + '): +' + str(x.get('add',0)) + ' / -' + str(x.get('rm',0)))}</title>"
                 f"<link>{xe(link)}</link><guid isPermaLink=\"false\">oak-{xe(str(x.get('no','')))}-{x['date']}</guid><pubDate>{x['date']}</pubDate>"
                 f"<description>{xe(names)}</description></item>")
(OUT / 'api' / 'decisions.xml').write_text('<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Jurnallar atlasi — OAK qarorlari</title>'
    f'<link>{SITE}</link><description>OAK ro\'yxatiga kiritilgan / chiqarilgan jurnallar</description>' + ''.join(items) + '</channel></rss>', encoding='utf-8')
(OUT / 'robots.txt').write_text(f'User-agent: *\nAllow: /\nSitemap: {SITE}sitemap.xml\n', encoding='utf-8')
(OUT / 'sitemap.xml').write_text(f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>{SITE}</loc><lastmod>{dt.date.today().isoformat()}</lastmod></url>' + ''.join(f'<url><loc>{SITE}legal/{p}.html</loc></url>' for p in ('about', 'terms', 'privacy')) + '</urlset>', encoding='utf-8')
(OUT / '.nojekyll').write_text('')
(OUT / '404.html').write_text((OUT / 'index.html').read_text(encoding='utf-8'), encoding='utf-8')
print('site built:', sum(f.stat().st_size for f in OUT.rglob('*') if f.is_file()) // 1024, 'KB; version', meta.get('version'))
