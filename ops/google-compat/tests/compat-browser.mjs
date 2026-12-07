// Browser check of the Google-compatible release against the production Apps Script logic.
// Run from a THROWAWAY COPY of the release (never the release folder itself).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {startPreview} from './preview.mjs';
import htmlTopics from '../public/html-topics.js';
import cssTopics from '../public/curriculum.js';
const {chromium} = createRequire(import.meta.url)('playwright-core');
const refs = {...JSON.parse(fs.readFileSync(new URL('./reference-solutions.json', import.meta.url))),
  ...JSON.parse(fs.readFileSync(new URL('./html-reference-solutions.json', import.meta.url)))};
const preview = await startPreview();
const browser = await chromium.launch({headless: true, executablePath: process.env.CHROME_PATH});
const saved = 'Barcha o‘zgarishlar saqlandi';
const out = {};
try {
  // Seed an "existing" student with CSS-only progress the way production stores it today.
  const reg = await preview.f.api({action: 'register', username: 'existing01', password: 'school-pass', confirmation: 'school-pass'});
  const seedCookie = reg.headers.get('set-cookie').split(';')[0];
  const firstCss = cssTopics[0], cssStep = firstCss.sections[0].steps.find(s => !s.questions);
  const seed = {done: {[firstCss.id + '/' + cssStep.id]: true}, code: {[firstCss.id + '/' + cssStep.id]: refs[firstCss.id + '/' + cssStep.id]}, answers: {}};
  assert.equal((await preview.f.api({action: 'saveProgress', expectedUser: 'existing01', revision: 0, state: seed}, seedCookie)).status, 200);
  const headersBefore = [...preview.f.tabs.Progress.rows[0]];

  async function device() {
    const ctx = await browser.newContext({viewport: {width: 1366, height: 850}, serviceWorkers: 'block'});
    const page = await ctx.newPage();
    const errors = [], saves = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', r => { if (r.url().endsWith('/api/workbench') && /"action":"saveProgress"/.test(r.postData() || '')) saves.push(Date.now()); });
    await page.route('https://fonts.**', r => r.abort());
    return {ctx, page, errors, saves};
  }
  const login = async page => {
    await page.goto(preview.origin);
    await page.fill('#username', 'existing01'); await page.fill('#password', 'school-pass'); await page.click('#submitAuth');
    await page.waitForSelector('#home');
    await page.waitForFunction(t => document.querySelector('#sync').textContent === t, saved);
  };
  const A = await device();
  await login(A.page);
  await A.page.waitForTimeout(2500);
  out.savesAfterLogin = A.saves.length;
  out.openChangeHidden = await A.page.locator('#openChange').isHidden();
  out.adminLinks = await A.page.locator('a[href="/admin.html"]').count();
  out.percentAtLogin = await A.page.textContent('#percent');

  // Complete the first HTML lesson.
  const T = htmlTopics[0], tSteps = T.sections.flatMap(s => s.steps), step = tSteps.find(s => !s.questions), idx = tSteps.indexOf(step);
  await A.page.evaluate(p => location.hash = p, T.id + '-' + (idx + 1));
  await A.page.waitForFunction(title => document.querySelector('.lesson-title')?.textContent === title, step.title);
  await A.page.fill('#ta', refs[T.id + '/' + step.id]); await A.page.press('#ta', 'Control+Enter');
  out.htmlLessonPass = await A.page.locator('#status').getAttribute('data-s');
  await A.page.waitForFunction(t => document.querySelector('#sync').textContent === t && document.querySelector('#pending').hidden, saved, {timeout: 20000});
  out.percentAfterHtml = await A.page.textContent('#percent');
  out.savesAfterHtml = A.saves.length;

  // Reload: session cookie persists, no spurious save.
  const before = A.saves.length;
  await A.page.reload(); await A.page.waitForSelector('#app', {state: 'visible'});
  await A.page.waitForFunction(t => document.querySelector('#sync').textContent === t, saved);
  await A.page.waitForTimeout(2500);
  out.savesAfterReload = A.saves.length - before;

  // Second device sees both courses' work.
  const B = await device();
  await login(B.page);
  await B.page.waitForTimeout(1500);
  out.secondDevicePercent = await B.page.textContent('#percent');
  out.secondDeviceSaves = B.saves.length;
  const key = T.id + '/' + step.id;
  out.secondDeviceHasHtml = await B.page.evaluate(async k => {
    const r = await fetch('/api/workbench', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'getProgress', expectedUser: 'existing01'})});
    const j = await r.json(); return j.state.done[k] === true && typeof j.state.code[k] === 'string';
  }, key);
  out.cssSeedPreserved = await B.page.evaluate(async k => {
    const r = await fetch('/api/workbench', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'getProgress', expectedUser: 'existing01'})});
    return (await r.json()).state.done[k] === true;
  }, firstCss.id + '/' + cssStep.id);
  out.headersUnchanged = JSON.stringify(preview.f.tabs.Progress.rows[0]) === JSON.stringify(headersBefore);
  out.pageErrors = [...A.errors, ...B.errors];
  console.log(JSON.stringify(out));
  assert.equal(out.savesAfterLogin, 0);
  assert.equal(out.openChangeHidden, true);
  assert.equal(out.adminLinks, 0);
  assert.equal(out.htmlLessonPass, 'pass');
  assert.equal(out.savesAfterReload, 0);
  assert.equal(out.secondDeviceSaves, 0);
  assert.equal(out.secondDeviceHasHtml, true);
  assert.equal(out.cssSeedPreserved, true);
  assert.equal(out.headersUnchanged, true);
  assert.match(out.secondDevicePercent, /CSS: [0-9.]+% · HTML: [0-9.]+%/);
  assert.deepEqual(out.pageErrors, []);
} finally { await browser.close(); preview.close(); }
