#!/usr/bin/env python3
"""Assemble the static site into _site/ (used by GitHub Pages and for local preview).

Env: SUPABASE_URL, SUPABASE_ANON_KEY (public anon key; safe in the browser), MAX_UPLOAD_MB.
"""
import json, os, shutil, gzip
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / '_site'
if OUT.exists():
    shutil.rmtree(OUT)
shutil.copytree(ROOT / 'web', OUT, ignore=shutil.ignore_patterns('data'))
shutil.copy(ROOT / 'data' / 'jurnal_data.json', OUT / 'data.json')
shutil.copy(ROOT / 'data' / 'decisions.json', OUT / 'decisions.json')
cfg = {'supabaseUrl': os.environ.get('SUPABASE_URL', ''), 'supabaseAnonKey': os.environ.get('SUPABASE_ANON_KEY', ''),
       'maxUploadMB': int(os.environ.get('MAX_UPLOAD_MB', '20') or 20), 'siteName': 'Jurnallar atlasi'}
(OUT / 'config.js').write_text('window.ATLAS_CONFIG = ' + json.dumps(cfg, ensure_ascii=False, indent=1) + ';\n', encoding='utf-8')
meta = json.loads((OUT / 'data.json').read_text(encoding='utf-8'))['meta']
# small machine-readable endpoints for other systems
(OUT / 'api').mkdir(exist_ok=True)
(OUT / 'api' / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding='utf-8')
d = json.loads((OUT / 'data.json').read_text(encoding='utf-8'))
oak = [j for j in d['j'] if j['t'] in ('M', 'R', 'X')]
(OUT / 'api' / 'oak.json').write_text(json.dumps({'meta': meta, 'j': oak}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
(OUT / '.nojekyll').write_text('')
(OUT / '404.html').write_text((OUT / 'index.html').read_text(encoding='utf-8'), encoding='utf-8')
print('site built:', sum(f.stat().st_size for f in OUT.rglob('*') if f.is_file()) // 1024, 'KB; version', meta.get('version'))
