// Interaction smoke test + rough responsiveness measurements against a local build.
// Usage: npm run build && npx vite preview --port 4174, then: node scripts/smoke.mjs [baseUrl]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const base = process.argv[2] ?? 'http://localhost:4174/';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && !m.text().includes('about:srcdoc') && errors.push(m.text())); // the test's own init script is blocked in the sandboxed preview frame
const results = []; const ok = (name, cond, extra = '') => { results.push([cond ? 'PASS' : 'FAIL', name, extra]); };
await page.addInitScript(() => { window.__long = []; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__long.push(e.duration); }).observe({ type: 'longtask', buffered: true }); });

// 1. login -> desktop
await page.goto(base + '#/login');
await page.getByLabel('Login').fill('madina.y'); await page.locator('#password').fill('sinov-parol');
let t = Date.now();
await page.getByRole('button', { name: 'Kirish' }).click();
await page.getByText('Xayrli', { exact: false }).waitFor();
ok('login → desktop', true, (Date.now() - t) + ' ms incl. 650 ms simulated sign-in');

// 2. desktop -> workspace (editor chunk prefetched while idle) and solve the exercise
await page.waitForTimeout(1500);
t = Date.now();
await page.getByRole('button', { name: 'Davom etish' }).first().click();
await page.locator('.cm-content').waitFor();
ok('workspace opens (lazy editor chunk)', true, (Date.now() - t) + ' ms');
await page.waitForTimeout(400);
const editor = page.locator('.cm-content');
await editor.click(); await page.keyboard.press('Control+End');
// Real keystrokes; the Event Timing API reports how long each input took until the next paint (as INP does).
await page.evaluate(() => { window.__ev = []; new PerformanceObserver(l => { for (const e of l.getEntries()) if (['keydown', 'keypress', 'keyup', 'input', 'beforeinput'].includes(e.name)) window.__ev.push(e.duration); }).observe({ type: 'event', durationThreshold: 16, buffered: false }); });
await page.keyboard.press('Enter');
await page.keyboard.type('.neon { text-shadow: 0 0 8px #facc15; }', { delay: 35 });
const syncDuring = await page.locator('footer').innerText();
await page.waitForTimeout(300);
const ev = await page.evaluate(() => window.__ev);
ok('typing: no key event slower than 50 ms to next paint', ev.filter(d => d > 50).length === 0, `slowest key event ${Math.round(Math.max(0, ...ev))} ms to next paint (${ev.length} events at or above the 16 ms reporting floor)`);
ok('sync shows pending state while typing', /Saqlanmagan|Saqlanmoqda/.test(syncDuring));
await page.getByText('Mashq bajarildi').waitFor({ timeout: 5000 }).then(() => ok('live check passes and confirms', true), () => ok('live check passes and confirms', false));
await page.waitForTimeout(2200);
ok('sync returns to saved', /saqlandi/.test(await page.locator('footer').innerText()));

// 3. focus mode + maximize
await page.getByRole('button', { name: 'Diqqat rejimi' }).click();
ok('focus mode hides top bar', await page.locator('nav[aria-label="Asosiy panel"]').count() === 0);
await page.getByRole('button', { name: 'Diqqat rejimi' }).click();

// 4. quiz keyboard flow
await page.goto(base + '#/quiz/borders/quiz-basics'); await page.getByText('Savol 1').waitFor();
await page.keyboard.press('1'); await page.keyboard.press('Enter');
ok('quiz: keyboard select + check shows feedback', await page.getByText('To‘g‘ri!').count() === 1);

// 5. leaderboard pagination and category switch
await page.goto(base + '#/leaderboard'); await page.getByText('Sinf reytingi').waitFor();
t = Date.now(); await page.getByRole('tab', { name: 'Faollik' }).click(); await page.waitForTimeout(50);
ok('leaderboard: period selector enabled for time category', await page.getByRole('button', { name: 'Bu oy' }).isEnabled(), (Date.now() - t) + ' ms');
await page.getByRole('button', { name: '2', exact: true }).click();
ok('leaderboard: page 2', await page.getByText(/^11–/).count() === 1);

// 6. studio: preview a locked theme across the UI, then end preview
await page.goto(base + '#/studio'); await page.getByText('Yapon osoyishtaligi').first().waitFor();
await page.getByRole('button', { name: /Ronin/ }).click();
ok('studio: locked theme cannot be equipped', await page.getByRole('button', { name: 'Kiyish' }).isDisabled());
await page.getByRole('button', { name: 'Butun ekranda sinash' }).click();
ok('studio: full-screen preview retheme', await page.evaluate(() => document.documentElement.dataset.theme) === 'ronin');
await page.getByRole('button', { name: 'Tugatish', exact: true }).click();
ok('studio: preview ends', await page.evaluate(() => document.documentElement.dataset.theme) === 'serenity');

// 7. teacher: password reset dialog with localized busy state
await page.goto(base + '#/teacher'); await page.getByText('O‘quvchilar').first().waitFor();
await page.getByRole('button', { name: 'Parolni tiklash' }).click();
await page.getByRole('button', { name: 'Yangi parol yaratish' }).click();
ok('teacher: busy state is local to the button', await page.locator('button[aria-busy="true"]').count() === 1);
await page.getByText('bambuk-').waitFor();
ok('teacher: temporary password shown', true);

const long = await page.evaluate(() => window.__long);
ok('no long tasks over 200 ms after load', long.filter(d => d > 200).length === 0, `${long.length} long tasks, max ${Math.round(Math.max(0, ...long))} ms`);
ok('no console errors', errors.length === 0, errors.join(' | '));
for (const r of results) console.log(r.join('  '));
await browser.close();
process.exit(results.some(r => r[0] === 'FAIL') ? 1 : 0);
