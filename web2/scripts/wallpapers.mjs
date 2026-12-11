// Converts the owner's wallpaper folder into the optimised files the teacher dashboard serves (development tool:
// needs ffmpeg on PATH; nothing here runs in the browser or on the server).
//   node scripts/wallpapers.mjs <source folder>      e.g. node scripts/wallpapers.mjs D:\wallpaper
//
// For every item in src/theme/wallpaper-catalog.json:
//   public/wallpapers/full/<id>.webp    the wallpaper, at most 2560 px wide (aspect ratio kept, never upscaled)
//   public/wallpapers/thumb/<id>.webp   a 480 px wide gallery thumbnail
// and records width, height, file sizes and the average colour (the placeholder shown while the image loads) in
// src/theme/wallpaper-assets.json. Original files are never copied into the repository.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const web2 = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = process.argv[2];
if (!source || !fs.existsSync(source)) { console.error('Usage: node scripts/wallpapers.mjs <wallpaper folder>'); process.exit(1); }
const catalog = JSON.parse(fs.readFileSync(path.join(web2, 'src/theme/wallpaper-catalog.json'), 'utf8'));
const out = path.join(web2, '..', 'public', 'wallpapers');
for (const d of ['full', 'thumb']) fs.mkdirSync(path.join(out, d), { recursive: true });

const ff = args => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26 });
const probe = file => execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file]).toString().trim().split(',').map(Number);

// ── Readability: the dimming each wallpaper needs ────────────────────────────────────────────────────────────────
// Text colours and surfaces of the Serenity theme (src/theme/themes.ts). The dashboard's overlay is the page colour at
// opacity d over the wallpaper; panels are the surface colour at 74 % over that. Secondary text (#bdb9a8, the lightest
// text the dashboard uses on dark surfaces after the integrated override) must keep WCAG AA 4.5:1:
//   dashboard  against 98 % of the dimmed wallpaper's pixels, even with no panel behind the text;
//   sign-in    against every pixel, behind the card's panel.
const PAGE = [0x16, 0x16, 0x1d], SURFACE = [0x1f, 0x1f, 0x28], MUTED = [0xbd, 0xb9, 0xa8], PANEL = 0.74;
const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const mix = (a, b, t) => a.map((v, i) => v * (1 - t) + b[i] * t);   // t = share of b
export function minimumDim(pixels, { share, panel }) {
  for (let d = 0.3; d <= 0.951; d += 0.05) {
    const ok = pixels.filter(p => { let bg = mix(p, PAGE, d); if (panel) bg = mix(bg, SURFACE, PANEL); return contrast(MUTED, bg) >= 4.5; }).length;
    if (ok / pixels.length >= share) return Math.round(d * 100) / 100;
  }
  return 0.95;
}
const pixelsOf = file => {
  const raw = ff(['-i', file, '-frames:v', '1', '-vf', 'scale=192:108:flags=area,format=rgb24', '-f', 'rawvideo', '-']), px = [];
  for (let i = 0; i + 2 < raw.length; i += 3) px.push([raw[i], raw[i + 1], raw[i + 2]]);
  return px;
};

const assets = {};
for (const item of catalog.items) {
  const src = path.join(source, item.source);
  if (!fs.existsSync(src)) throw new Error('Missing source for ' + item.id + ': ' + item.source);
  const full = path.join(out, 'full', item.id + '.webp'), thumb = path.join(out, 'thumb', item.id + '.webp');
  const scale = (w, flags) => `scale='min(${w},iw)':-1:flags=${flags}`;   // -1: exact aspect ratio (WebP allows odd sizes)
  const first = ['-i', src, '-frames:v', '1', '-an'];
  // Pixel art keeps hard edges (nearest neighbour, lossless); everything else: lossy WebP tuned for illustrations.
  if (item.pixelated) ff([...first, '-vf', scale(2560, 'neighbor'), '-c:v', 'libwebp', '-lossless', '1', '-compression_level', '6', full]);
  else ff([...first, '-vf', scale(2560, 'lanczos') + ',format=yuv420p', '-c:v', 'libwebp', '-quality', '80', '-compression_level', '6', '-preset', 'drawing', full]);
  ff([...first, '-vf', scale(480, item.pixelated ? 'neighbor' : 'lanczos') + ',format=yuv420p', '-c:v', 'libwebp', '-quality', '72', '-compression_level', '6', thumb]);
  const rgb = ff(['-i', src, '-frames:v', '1', '-vf', 'scale=1:1:flags=area,format=rgb24', '-f', 'rawvideo', '-']);
  const [w, h] = probe(full);
  assets[item.id] = {
    width: w, height: h, bytes: fs.statSync(full).size, thumbBytes: fs.statSync(thumb).size,
    color: '#' + [...rgb.subarray(0, 3)].map(v => v.toString(16).padStart(2, '0')).join(''),
  };
  const px = pixelsOf(full);
  assets[item.id].minDim = minimumDim(px, { share: 0.98, panel: false });
  assets[item.id].signInDim = minimumDim(px, { share: 1, panel: true });
  console.log(item.id.padEnd(20), w + '×' + h, Math.round(assets[item.id].bytes / 1024) + ' KB', Math.round(assets[item.id].thumbBytes / 1024) + ' KB thumb',
    'dim ≥ ' + assets[item.id].minDim, 'sign-in ≥ ' + assets[item.id].signInDim);
}
// Files of items no longer in the catalog are removed, so the folder holds exactly what the catalog lists.
for (const d of ['full', 'thumb']) for (const f of fs.readdirSync(path.join(out, d))) if (!assets[f.replace(/\.webp$/, '')]) fs.rmSync(path.join(out, d, f));
fs.writeFileSync(path.join(web2, 'src/theme/wallpaper-assets.json'), JSON.stringify(assets, null, 2) + '\n');
const total = Object.values(assets).reduce((s, a) => s + a.bytes + a.thumbBytes, 0);
console.log(Object.keys(assets).length + ' wallpapers, ' + (total / 1048576).toFixed(1) + ' MB in total');
