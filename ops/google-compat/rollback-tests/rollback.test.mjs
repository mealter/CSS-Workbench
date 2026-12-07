// Rollback variant: production UI + gateway, validator that knows HTML course keys.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {fixture} from './local-backend.mjs';
import cssTopics from '../public/curriculum.js';
import htmlTopics from '../public/html-topics.js';
const require = createRequire(import.meta.url);
const release = require('../server/progress.cjs'), production = require('./production-progress.cjs');
const keysOf = t => t.flatMap(x => x.sections.flatMap(s => s.steps.map(st => [x.id + '/' + st.id, st])));
const refs = {...JSON.parse(fs.readFileSync(new URL('./reference-solutions.json', import.meta.url))),
  ...JSON.parse(fs.readFileSync(new URL('./html-reference-solutions.json', import.meta.url)))};
const fill = (entries, s = {done: {}, code: {}, answers: {}}) => { for (const [k, st] of entries) { s.done[k] = true; if (st.questions) s.answers[k] = st.questions.map(q => q.answer); else s.code[k] = refs[k]; } return s; };

test('CSS spreadsheet summary identical to production', () => {
  const s = fill(keysOf(cssTopics));
  const {html: _h, ...mine} = release.validate(structuredClone(s));
  assert.deepEqual(mine, production.validate(structuredClone(s)));
});
test('a student who saved HTML work can still save after rollback', async t => {
  const f = fixture(); t.after(f.close);
  const r = await f.api({action: 'register', username: 'rolledback', password: 'school-pass', confirmation: 'school-pass'});
  const cookie = r.headers.get('set-cookie').split(';')[0];
  const state = fill(keysOf(htmlTopics).slice(0, 3), fill(keysOf(cssTopics).slice(0, 3)));
  assert.equal((await f.api({action: 'saveProgress', expectedUser: 'rolledback', revision: 0, state}, cookie)).status, 200);
  const read = await (await f.api({action: 'getProgress', expectedUser: 'rolledback'}, cookie)).json();
  assert.deepEqual(read.state, state);
  assert.equal(f.tabs.Progress.rows[0].some(h => /^HTML|html-/.test(String(h))), false);
});
