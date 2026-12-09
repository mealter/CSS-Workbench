// CSS curriculum expansion (Backgrounds, Text Formatting, Text Shadow) on a disposable local PostgreSQL, synthetic accounts only.
// WORKBENCH_LOCAL_TEST_URL=postgres://owner@127.0.0.1:PORT/postgres node tests/postgres-curriculum-expansion.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {randomBytes,scryptSync} from 'node:crypto';
import pg from 'pg';
import {fixture} from './local-backend.mjs';
import {closeDatabase} from '../server/postgres.mjs';
import {genuineCompletions} from '../server/activity.mjs';
import {completion} from '../server/leaderboard.mjs';
import progress from '../server/progress.cjs';
import summarize from '../public/progress-summary.js';

const NEW=['backgrounds','text-formatting','text-shadow'];
const keys=[...progress.steps.keys()],isQuiz=k=>!!progress.steps.get(k).questions,isNew=k=>NEW.includes(k.split('/')[0]);
const fresh=keys.filter(isNew),old=keys.filter(k=>!isNew(k));
assert.equal(fresh.filter(k=>!isQuiz(k)).length,45,'45 new exercises');
assert.equal(fresh.filter(isQuiz).flatMap(k=>progress.steps.get(k).questions).length,30,'30 new quiz questions');
const cssTotal=keys.filter(k=>!k.startsWith('html-')).length;

const uri=new URL(process.env.WORKBENCH_LOCAL_TEST_URL);assert.equal(uri.hostname,'127.0.0.1');
const db='wb_expand_'+randomBytes(6).toString('hex'),marker=randomBytes(16).toString('hex');
const admin=new pg.Client({connectionString:uri.href});await admin.connect();await admin.query('CREATE DATABASE '+db);await admin.end();
uri.pathname='/'+db;
const c=new pg.Client({connectionString:uri.href});await c.connect();
await c.query((await fs.readFile(new URL('../db/001-workbench.sql',import.meta.url),'utf8')).replaceAll('workbench_runtime','wb_rt_'+db));
await c.query('SET search_path=pg_catalog,workbench');
const loginRole='wb_login_'+db,runtimePass=randomBytes(24).toString('hex');
await c.query('CREATE ROLE '+loginRole+" LOGIN PASSWORD '"+runtimePass+"' IN ROLE wb_rt_"+db);
await c.query('INSERT INTO installation VALUES(true,$1,true)',[marker]);
const f=fixture();
const runtime=new URL(uri.href);runtime.username=loginRole;runtime.password=runtimePass;
Object.assign(process.env,{WORKBENCH_STORAGE:'postgres',WORKBENCH_DATABASE_URL:runtime.href,WORKBENCH_STAGING_ID:marker,WORKBENCH_PROOF_SECRET:process.env.GAS_SECRET});
delete process.env.GAS_URL;delete process.env.GAS_SECRET;
const teacherPassword=randomBytes(16).toString('hex')+'Z',salt=randomBytes(16).toString('hex');
process.env.ADMIN_USERNAME='teacher';
process.env.ADMIN_PASSWORD_HASH=['scrypt',32768,8,3,salt,scryptSync(teacherPassword,salt,64,{N:32768,r:8,p:3,maxmem:67108864}).toString('hex')].join('$');
const call=(action,fields={},cookie)=>f.api({action,...fields},cookie,{'x-workbench-staging':marker});
const ok=async r=>{const response=await r;const body=await response.json();assert.equal(response.status,200,body.message);return body;};
const cookie=async r=>{const response=await r;assert.equal(response.status,200);return response.headers.get('set-cookie').split(';')[0];};
const user='qa_expand',pass=randomBytes(12).toString('hex');
try{
  const sc=await cookie(call('register',{username:user,password:pass,confirmation:pass}));
  const tc=await cookie(call('teacherLogin',{username:'teacher',password:teacherPassword}));
  // 1. Work saved before the expansion: old CSS lessons and one passed old quiz.
  const oldPractice=old.filter(k=>!isQuiz(k)&&!k.startsWith('html-')).slice(0,30),oldQuiz=old.find(k=>isQuiz(k)&&!k.startsWith('html-'));
  const before={done:Object.fromEntries([...oldPractice,oldQuiz].map(k=>[k,true])),code:Object.fromEntries(oldPractice.map(k=>[k,'/* own */'])),
    answers:{[oldQuiz]:progress.steps.get(oldQuiz).questions.map(q=>q.answer)}};
  await ok(call('saveProgress',{expectedUser:user,revision:0,state:before},sc));
  // Simulate the summary stored by the previous release (computed without the new topics), as production has it.
  const oldSteps=new Map([...progress.steps].filter(([k])=>!isNew(k)));
  const stale=summarize.courses(oldSteps,structuredClone(before),true,{});
  await c.query('UPDATE progress SET summary=$2 WHERE student=$1',[user,{...stale.css,html:stale.html}]);
  const stalePct=stale.css.percentage,currentPct=31/cssTotal;
  assert.ok(stalePct>currentPct);
  // 2. Teacher list and both snapshots use the current curriculum at once.
  const listed=(await ok(call('teacherList',{},tc))).accounts.find(a=>a.id===user);
  assert.ok(Math.abs(listed.css-currentPct)<1e-9,'teacher list recomputes: '+listed.css+' vs '+currentPct);
  const read=await ok(call('getProgress',{expectedUser:user},sc));
  assert.equal(read.totalSteps,cssTotal);assert.ok(Math.abs(read.percentage-currentPct)<1e-9);
  assert.deepEqual(read.state,before,'previously completed work is unchanged');
  const detail=await ok(call('teacherDetail',{username:user},tc));assert.ok(Math.abs(detail.percentage-currentPct)<1e-9);
  // 3. New exercises and quizzes are accepted and counted.
  const ex='backgrounds/page-tint',quiz='text-shadow/quiz-shadow-basics';
  const after=structuredClone(before);after.done[ex]=true;after.code[ex]='.page{background-color:lightblue}';
  after.done[quiz]=true;after.answers[quiz]=progress.steps.get(quiz).questions.map(q=>q.answer);
  const saved=await ok(call('saveProgress',{expectedUser:user,revision:read.revision,state:after},sc));
  assert.ok(Math.abs(saved.percentage-33/cssTotal)<1e-9,'one new exercise and one new quiz add two steps');
  // A wrong answer on a new quiz does not count.
  const wrong=structuredClone(after),q2='backgrounds/quiz-bg-colour';wrong.done[q2]=true;wrong.answers[q2]=progress.steps.get(q2).questions.map(q=>(q.answer+1)%4);
  const s2=await ok(call('saveProgress',{expectedUser:user,revision:saved.revision,state:wrong},sc));assert.ok(Math.abs(s2.percentage-33/cssTotal)<1e-9);
  // Unknown keys are still rejected.
  assert.equal((await call('saveProgress',{expectedUser:user,revision:s2.revision,state:{...after,done:{...after.done,'backgrounds/nope':true}}},sc)).status,422);
  // 4. Teacher completion controls cover the new topic; the student's own record stays genuine.
  const d=await ok(call('teacherDetail',{username:user},tc));
  const topic=keys.filter(k=>k.startsWith('text-formatting/'));
  const edits=Object.fromEntries(topic.filter(k=>!d.state.done[k]).map(k=>[k,true]));
  await ok(call('teacherEdit',{username:user,revision:d.revision,edits},tc));
  const d2=await ok(call('teacherDetail',{username:user},tc));
  assert.ok(topic.every(k=>d2.state.done[k]),'whole new topic completed by the teacher');
  assert.ok(topic.every(k=>!d2.original.done[k]),'teacher awards do not enter the student record');
  assert.ok(Math.abs(d2.percentage-(33+topic.length)/cssTotal)<1e-9);
  // 5. Analytics and the leaderboard count genuine new completions, never awards.
  const original=(await c.query('SELECT original,overrides FROM progress WHERE student=$1',[user])).rows[0];
  const genuine=genuineCompletions(original.original);
  assert.ok(genuine.includes(ex)&&genuine.includes(quiz)&&!genuine.includes('backgrounds/quiz-bg-colour'));
  assert.ok(!genuine.some(k=>k.startsWith('text-formatting/')));
  const lb=completion(original.original,original.overrides);
  assert.equal(lb.awarded,topic.length);assert.ok(Math.abs(lb.css-(33+topic.length)/cssTotal)<1e-9);
  // 6. Weekly test history is not part of the curriculum change.
  assert.equal((await c.query('SELECT count(*)::int n FROM attempts')).rows[0].n,0);
  console.log('PASS curriculum expansion: 45 exercises and 30 questions added after existing keys; stale stored summaries recomputed in teacher list and snapshots ('+(Math.round(stalePct*1000)/10)+'% → '+(Math.round(currentPct*1000)/10)+'%); previous work unchanged; new exercises and quizzes saved and counted; wrong answers and unknown keys rejected; teacher completion of a whole new topic stays an award; analytics and leaderboard count only genuine completions.');
}finally{await closeDatabase();await c.end();
  const a=new pg.Client({connectionString:process.env.WORKBENCH_LOCAL_TEST_URL});await a.connect();
  await a.query('DROP DATABASE IF EXISTS '+db+' WITH (FORCE)').catch(()=>{});await a.query('DROP ROLE IF EXISTS '+loginRole).catch(()=>{});await a.query('DROP ROLE IF EXISTS wb_rt_'+db).catch(()=>{});await a.end();}
