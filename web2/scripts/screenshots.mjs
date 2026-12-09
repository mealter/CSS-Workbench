// Captures the major layouts with a local Chrome. Usage: npm run shots [-- <baseUrl>] [screen...]
// Needs playwright-core (resolved from NODE_PATH or local node_modules) and CHROME_PATH.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const args = process.argv.slice(2);
const base = args[0]?.startsWith('http') ? args.shift() : 'http://localhost:5174/';
const only = new Set(args);
const OUT = '../docs/frontend-2/screenshots';
mkdirSync(OUT, { recursive: true });
const SHOTS = [
  ['01-home-a-ufq', 'desktop/a', 1920, 1080], ['02-home-b-kakemono', 'desktop/b', 1920, 1080], ['03-home-c-ma', 'desktop/c', 1920, 1080],
  ['04-home-a-ufq-laptop', 'desktop/a', 1366, 768], ['05-home-b-kakemono-laptop', 'desktop/b', 1366, 768], ['06-home-c-ma-laptop', 'desktop/c', 1366, 768],
  ['07-teacher', 'teacher', 1920, 1080], ['08-teacher-laptop', 'teacher', 1366, 768], ['09-stats', 'stats', 1920, 1080],
  ['10-workspace', 'workspace/text-shadow/glow', 1920, 1080], ['11-workspace-laptop', 'workspace/text-shadow/glow', 1366, 768],
  ['12-explorer', 'explorer/css/text-shadow', 1920, 1080], ['13-leaderboard', 'leaderboard', 1920, 1080], ['14-studio', 'studio', 1920, 1080],
  ['15-achievements', 'studio/achievements', 1920, 1080], ['16-weekly-test', 'quiz/weekly', 1920, 1080], ['17-login', 'login', 1920, 1080],
  ['18-home-b-mobile', 'desktop/b', 390, 844], ['19-home-b-solid-panels', 'desktop/b', 1920, 1080, { effects: { glass: false } }],
  ['20-home-a-sakura', 'desktop/a', 1920, 1080, { themeId: 'sakura' }], ['21-home-a-text-125', 'desktop/a', 1920, 1080, { effects: { fontScale: 1.25 } }],
  ['22-teacher-text-125-laptop', 'teacher', 1366, 768, { effects: { fontScale: 1.25 } }],
];
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
for (const [name, hash, w, h, look] of SHOTS) {
  if (only.size && !only.has(name)) continue;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  // Prototype appearance lives in localStorage; screenshots may seed it (themes are previews, unlock rules unchanged).
  const { tab, ...appearance } = look ?? {};
  await page.addInitScript(a => { const d = { themeId: 'serenity', wallpaperId: null, editorId: null, frameId: 'none', effects: { glass: true, motion: 'system', decor: true, particles: true, wallpaperDim: 0, fontScale: 1, contrast: 'normal' } }; localStorage.setItem('wb2-prototype-appearance', JSON.stringify({ state: { ...d, ...a, effects: { ...d.effects, ...(a.effects ?? {}) } }, version: 0 })); }, appearance);
  await page.goto(base + '#/' + hash);
  if (tab) await page.getByRole('button', { name: 'Fon rasmlari' }).click();
  await page.addStyleTag({ content: '[data-proto]{display:none!important}' }); // prototype-only variant switcher
  await page.waitForTimeout(2200);
  await page.screenshot({ path: `${OUT}/${name}.jpg`, type: "jpeg", quality: 88 });
  console.log(name, errors.length ? 'ERRORS: ' + errors.join(' | ') : 'ok');
  await ctx.close();
}
await browser.close();
