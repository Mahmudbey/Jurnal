// Build web/index.html from modular sources in web/src/.
//   web/src/index.template.html  markup with /*@@CSS@@*/ and /*@@JS@@*/ slots
//   web/src/styles.css           all styles
//   web/src/js/NN-name.js        classic scripts, concatenated in NN order (shared global scope)
// Flags: --no-minify (readable output), --check (exit 1 if web/index.html is stale)
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'web', 'src');
const OUT = join(ROOT, 'web', 'index.html');
const args = new Set(process.argv.slice(2));
const minify = !args.has('--no-minify');

const files = readdirSync(join(SRC, 'js')).filter(f => /^\d{2}-.+\.js$/.test(f)).sort();
let js = files.map(f => readFileSync(join(SRC, 'js', f), 'utf8')).join('');
let css = readFileSync(join(SRC, 'styles.css'), 'utf8');
if (css.endsWith('\n')) css = css.slice(0, -1);
if (minify) {
  const esbuild = await import('esbuild');
  js = (await esbuild.transform(js, { loader: 'js', minify: true, target: 'es2020', legalComments: 'none', charset: 'utf8' })).code;
  css = (await esbuild.transform(css, { loader: 'css', minify: true, charset: 'utf8' })).code.trim();
  js = js.replace(/<\/script/gi, '<\\/script'); // never close the inline script early
} else if (js.endsWith('\n')) js = js.slice(0, -1);
const tpl = readFileSync(join(SRC, 'index.template.html'), 'utf8');
const html = tpl.replace('/*@@CSS@@*/', () => css).replace('/*@@JS@@*/', () => js);

if (args.has('--check')) {
  const cur = existsSync(OUT) ? readFileSync(OUT, 'utf8') : '';
  if (cur !== html) { console.error('web/index.html is stale: run `npm run build`'); process.exit(1); }
  console.log('web/index.html up to date');
} else {
  writeFileSync(OUT, html);
  console.log(`web/index.html: ${files.length} modules, ${(html.length / 1024).toFixed(0)} KB${minify ? ' (minified)' : ''}`);
}
