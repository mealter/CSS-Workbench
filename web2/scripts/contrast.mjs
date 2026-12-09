// Checks text contrast of every theme (WCAG 2.x). Run: node scripts/contrast.mjs
import { build } from 'esbuild';
const out = await build({ entryPoints: ['src/theme/themes.ts'], bundle: true, write: false, format: 'esm', platform: 'node' });
const { THEMES, EDITOR_SCHEMES } = await import('data:text/javascript,' + encodeURIComponent(out.outputFiles[0].text));
const lum = h => { const v = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
let bad = 0;
const need = (name, a, b, min) => { const r = cr(a, b); if (r < min) { bad++; console.log('FAIL', name, r.toFixed(2), '<', min); } };
for (const t of THEMES) {
  const c = t.colors;
  for (const bg of ['surface', 'surfaceAlt']) {
    need(t.id + ' ink/' + bg, c.ink, c[bg], 7); need(t.id + ' inkMuted/' + bg, c.inkMuted, c[bg], 4.5); need(t.id + ' inkFaint/' + bg, c.inkFaint, c[bg], 3);
    for (const k of ['accent', 'success', 'warning', 'danger', 'info']) need(t.id + ' ' + k + '/' + bg, c[k], c[bg], 4.5);
  }
  need(t.id + ' accentInk/accent', c.accentInk, c.accent, 4.5);
}
for (const e of EDITOR_SCHEMES) for (const k of ['fg', 'keyword', 'property', 'string', 'number', 'comment', 'tag', 'attr', 'punct']) need('editor ' + e.id + ' ' + k, e[k], e.bg, k === 'comment' ? 4.5 : 4.5);
console.log(bad ? bad + ' failures' : 'all contrast checks pass');
