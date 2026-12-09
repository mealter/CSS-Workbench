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
  ['01-login', 'login', 1920, 1080], ['02-desktop', 'desktop', 1920, 1080], ['03-workspace', 'workspace/text-shadow/glow', 1920, 1080],
  ['04-explorer', 'explorer/css/text-shadow', 1920, 1080], ['05-studio', 'studio', 1920, 1080], ['06-achievements', 'studio/achievements', 1920, 1080],
  ['07-leaderboard', 'leaderboard', 1920, 1080], ['08-teacher', 'teacher', 1920, 1080], ['09-quiz', 'quiz/borders/quiz-basics', 1920, 1080],
  ['10-weekly-test', 'quiz/weekly', 1920, 1080], ['11-desktop-laptop', 'desktop', 1366, 768], ['12-workspace-laptop', 'workspace/text-shadow/glow', 1366, 768],
  ['13-desktop-mobile', 'desktop', 390, 844], ['14-workspace-mobile', 'workspace/text-shadow/glow', 390, 844],
  ['15-desktop-solid-panels', 'desktop', 1920, 1080, { effects: { glass: false } }], ['16-desktop-theme-sakura', 'desktop', 1920, 1080, { themeId: 'sakura' }],
  ['17-desktop-theme-tokyo', 'desktop', 1920, 1080, { themeId: 'tokyo' }], ['18-workspace-theme-ronin', 'workspace/text-shadow/glow', 1920, 1080, { themeId: 'ronin' }],
  ['19-studio-wallpapers', 'studio', 1920, 1080, { tab: 'wallpapers' }],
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
  await page.waitForTimeout(2200);
  await page.screenshot({ path: `${OUT}/${name}.jpg`, type: "jpeg", quality: 88 });
  console.log(name, errors.length ? 'ERRORS: ' + errors.join(' | ') : 'ok');
  await ctx.close();
}
await browser.close();
