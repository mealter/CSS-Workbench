// Google-compatible release checks. Runs the release gateway against the PRODUCTION Apps Script
// (tests/local-backend.mjs executes apps-script/Code.gs from the production commit).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {fixture} from './local-backend.mjs';
import cssTopics from '../public/curriculum.js';
import htmlTopics from '../public/html-topics.js';
const require = createRequire(import.meta.url);
const release = require('../server/progress.cjs');
const production = require('./production-progress.cjs');

const keysOf = topics => topics.flatMap(t => t.sections.flatMap(s => s.steps.map(step => [t.id + '/' + step.id, step])));
const css = keysOf(cssTopics), html = keysOf(htmlTopics);
const refs = {...JSON.parse(fs.readFileSync(new URL('./reference-solutions.json', import.meta.url))),
  ...JSON.parse(fs.readFileSync(new URL('./html-reference-solutions.json', import.meta.url)))};
function complete(entries, state = {done: {}, code: {}, answers: {}}, every = 1) {
  entries.forEach(([key, step], i) => {
    if (i % every) return;
    state.done[key] = true;
    if (step.questions) state.answers[key] = step.questions.map(q => q.answer); else state.code[key] = refs[key];
  });
  return state;
}
const cookieOf = r => r.headers.get('set-cookie').split(';')[0];

test('CSS summary written to the spreadsheet is identical to production for CSS-only states', () => {
  for (const state of [{done: {}, code: {}, answers: {}}, complete(css, undefined, 3), complete(css)]) {
    const {html: _ignored, ...mine} = release.validate(structuredClone(state));
    assert.deepEqual(mine, production.validate(structuredClone(state)));
  }
});

test('full HTML+CSS state round-trips through the production Apps Script without new spreadsheet columns', async t => {
  const f = fixture(); t.after(f.close);
  const reg = u => f.api({action: 'register', username: u, password: 'school-pass', confirmation: 'school-pass'});
  // Existing-style student with CSS progress only (what production data looks like today).
  const a = await reg('csspupil'); assert.equal(a.status, 200);
  const first = await a.json();
  assert.deepEqual([first.htmlTotal, first.htmlPercentage, first.htmlMarks], [html.length, 0, 0]);
  const cssState = complete(css);
  assert.equal((await f.api({action: 'saveProgress', expectedUser: 'csspupil', revision: 0, state: cssState}, cookieOf(a))).status, 200);
  const headersBefore = [...f.tabs.Progress.rows[0]];
  // Student using both courses.
  const b = await reg('bothpupil'); const cookie = cookieOf(b);
  const both = complete(html, complete(css));
  const body = {action: 'saveProgress', expectedUser: 'bothpupil', revision: 0, state: both};
  assert.ok(Buffer.byteLength(JSON.stringify(body)) < 600000);
  const save = await f.api(body, cookie); assert.equal(save.status, 200);
  const read = await (await f.api({action: 'getProgress', expectedUser: 'bothpupil'}, cookie)).json();
  assert.deepEqual(read.state, both);
  assert.deepEqual([read.htmlTotal, read.htmlPercentage, read.htmlMarks], [html.length, 100, 55]);
  assert.equal(read.totalSteps, css.length);
  assert.deepEqual(f.tabs.Progress.rows[0], headersBefore, 'spreadsheet header row must not change');
  assert.equal(f.tabs.Progress.rows[0].some(h => /^HTML|html-/.test(String(h))), false);
  const row = f.tabs.Progress.rows.find(r => r[0] === 'bothpupil');
  assert.equal(row[3], 1); // CSS CompletionPercentage column, unchanged meaning
  // Unchanged re-save is a no-op in the production script (no revision bump, no write).
  const again = await (await f.api({...body, revision: 1}, cookie)).json();
  assert.equal(again.revision, 1);
});

test('gateway differs from production only by the read-only HTML summary shim', () => {
  const norm = s => s.replace(/\r\n/g, '\n');
  const mine = norm(fs.readFileSync(new URL('../netlify/functions/api.mjs', import.meta.url), 'utf8'));
  const prod = norm(fs.readFileSync(new URL('./production-api.mjs.txt', import.meta.url), 'utf8'));
  const start = mine.indexOf('  // Google-compatible release:'), end = mine.indexOf('  return answer;', start);
  assert.ok(start > 0 && end > start);
  assert.equal(mine.slice(0, start) + mine.slice(end), prod);
  assert.doesNotMatch(mine.slice(start, end), /sheets\(|fetch\(/, 'shim must not call the backend');
});

test('documented rollback caveat: the production validator refuses HTML keys', () => {
  const state = complete(html.slice(0, 1));
  assert.throws(() => production.validate(state), e => e.status === 422);
});
