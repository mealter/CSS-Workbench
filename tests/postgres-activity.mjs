// Activity analytics on PostgreSQL: run only against a disposable localhost cluster (creates a fresh database).
// WORKBENCH_LOCAL_TEST_URL=postgres://owner@127.0.0.1:PORT/postgres node tests/postgres-activity.mjs
// Covers migration safety, accuracy, integrity, security, Tashkent day boundaries, retention and a 20/30/50-student load run.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {randomBytes,randomUUID,scryptSync} from 'node:crypto';
import pg from 'pg';
import {fixture} from './local-backend.mjs';
import {closeDatabase} from '../server/postgres.mjs';
import {purge,SLOT} from '../server/activity.mjs';
import progress from '../server/progress.cjs';

const uri=new URL(process.env.WORKBENCH_LOCAL_TEST_URL);
assert.equal(uri.hostname,'127.0.0.1');
const db='wb_activity_'+randomBytes(6).toString('hex'),marker=randomBytes(16).toString('hex'),role='wb_rt_'+db;
const admin=new pg.Client({connectionString:uri.href});await admin.connect();await admin.query('CREATE DATABASE '+db);await admin.end();
uri.pathname='/'+db;
const c=new pg.Client({connectionString:uri.href});await c.connect();
const read=async name=>(await fs.readFile(new URL('../db/'+name,import.meta.url),'utf8')).replaceAll('workbench_runtime',role);
await c.query(await read('001-workbench.sql'));await c.query('SET search_path=pg_catalog,workbench');
const loginRole='wb_login_'+db,runtimePass=randomBytes(24).toString('hex');
await c.query('CREATE ROLE '+loginRole+" LOGIN PASSWORD '"+runtimePass+"' IN ROLE "+role);
await c.query('INSERT INTO installation VALUES(true,$1,true)',[marker]);
const f=fixture();
const runtime=new URL(uri.href);runtime.username=loginRole;runtime.password=runtimePass;
Object.assign(process.env,{WORKBENCH_STORAGE:'postgres',WORKBENCH_DATABASE_URL:runtime.href,WORKBENCH_STAGING_ID:marker,WORKBENCH_PROOF_SECRET:process.env.GAS_SECRET});
delete process.env.GAS_URL;delete process.env.GAS_SECRET;
const teacherPassword=randomBytes(16).toString('hex')+'Z',salt=randomBytes(16).toString('hex');
process.env.ADMIN_USERNAME='teacher';
process.env.ADMIN_PASSWORD_HASH=['scrypt',32768,8,3,salt,scryptSync(teacherPassword,salt,64,{N:32768,r:8,p:3,maxmem:67108864}).toString('hex')].join('$');

const call=(action,fields={},cookie)=>f.api({action,...fields},cookie,{'x-workbench-staging':marker});
const status=async r=>(await r).status;
const ok=async r=>{const response=await r;const body=await response.json();assert.equal(response.status,200,body.message);return body;};
const cookie=async r=>{const response=await r;assert.equal(response.status,200);return response.headers.get('set-cookie').split(';')[0];};
const keys=[...progress.steps.keys()],isQuiz=k=>!!progress.steps.get(k).questions;
const practical=keys.filter(k=>!isQuiz(k)),quizzes=keys.filter(isQuiz);
const pass=randomBytes(12).toString('hex');
const results=[];const note=line=>{results.push(line);console.log(line);};
const slotOf=ms=>Math.floor(ms/SLOT)*SLOT;
const row=(t,{a=0,c=0,r=0,q=0,o=0,i=0,w=0,h=0,s=0,v=0,p=0}={})=>[t,a,c,r,q,o,i,w,h,s,v,p];
const coding=(t,ms=SLOT)=>row(t,{a:ms,c:ms,s:ms});
const report=(user,tab,slots,{state='active',id=randomUUID(),visits=[],sentAt=Date.now(),course='css',lesson=null}={})=>
  ({expectedUser:user,tab,state,course,lesson,sentAt,batches:slots===null?[]:[{id,slots,visits}]});
const day=ms=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tashkent'}).format(new Date(ms));
const dayRow=async(user,d)=>(await c.query('SELECT * FROM activity_days WHERE student=$1 AND day=$2',[user,d])).rows[0];
const slotSum=async user=>(await c.query('SELECT coalesce(sum(active),0)::bigint a,coalesce(sum(idle),0)::bigint i,coalesce(sum(away),0)::bigint w FROM activity_slots WHERE student=$1',[user])).rows[0];
const coursework=async()=>JSON.stringify((await c.query('SELECT s.id,s.login,s.verifier,s.credential_version,p.original,p.overrides,p.summary,p.revision,p.updated FROM students s JOIN progress p ON p.student=s.id ORDER BY s.id')).rows);
let pool;
try{
  const A='qa_alpha',B='qa_beta';
  const ac=await cookie(call('register',{username:A,password:pass,confirmation:pass}));
  const bc=await cookie(call('register',{username:B,password:pass,confirmation:pass}));
  const tc=await cookie(call('teacherLogin',{username:'teacher',password:teacherPassword}));
  const student=(action,fields,session=ac,user=A)=>call(action,{expectedUser:user,...fields},session);
  const activity=(r,session=ac)=>call('activityReport',r,session);
  // ---- 1. Before the migration: analytics are unavailable, coursework is unaffected. ----
  const [p0,p1,p2]=practical;
  await ok(student('saveProgress',{revision:0,state:{done:{[p0]:true},code:{[p0]:'/* before feature */'},answers:{}}}));
  assert.equal(await status(activity(report(A,randomUUID(),[coding(slotOf(Date.now())-SLOT)]))),404);
  assert.equal(await status(call('teacherActivityLive',{},tc)),404);
  await ok(student('saveProgress',{revision:1,state:{done:{[p0]:true},code:{[p0]:'/* still saves */'},answers:{}}}));
  note('PASS before db/002: activityReport 404 (feature unavailable), teacher analytics 404, saveProgress 200.');
  // ---- 2. Migration: additive, guarded, baselines existing completions. ----
  const before=await coursework();
  const tablesBefore=(await c.query("SELECT table_name FROM information_schema.tables WHERE table_schema='workbench' ORDER BY 1")).rows.map(r=>r.table_name);
  await c.query(await read('002-activity.sql'));await c.query('SET search_path=pg_catalog,workbench');
  await assert.rejects(c.query(await read('002-activity.sql')),/already installed/);await c.query('ROLLBACK').catch(()=>{});await c.query('SET search_path=pg_catalog,workbench');
  assert.equal(await coursework(),before,'migration does not touch existing rows');
  const tablesAfter=(await c.query("SELECT table_name FROM information_schema.tables WHERE table_schema='workbench' ORDER BY 1")).rows.map(r=>r.table_name);
  assert.deepEqual(tablesAfter.filter(t=>!t.startsWith('activity_')),tablesBefore);
  assert.deepEqual((await c.query('SELECT step,at FROM activity_completions')).rows,[{step:p0,at:null}]);
  assert.deepEqual((await c.query('SELECT started,version,enabled,monthly_cap FROM activity_meta')).rows[0],{started:null,version:2,enabled:true,monthly_cap:20000},'fresh settings: on, cap 20000');
  note('PASS migration 002: only new activity_* tables, existing rows byte-identical, re-run refused, existing completion baselined (not counted).');
  const live=async()=>(await ok(call('teacherActivityLive',{},tc)));
  const pre=await live();assert.equal(pre.started,null);assert.equal(pre.students.find(s=>s.id===A).status,'none');

  // ---- 3. Accuracy: a coding slot, duplicates, delayed and stale uploads. ----
  const now=Date.now(),S=slotOf(now)-SLOT,today=day(S),tabA=randomUUID();
  const first=report(A,tabA,[coding(S-SLOT),coding(S)],{visits:[[S,p1],[S,p1],[S+1,quizzes[0]]]});
  let r=await ok(activity(first));assert.equal(r.accepted,1);assert.ok(Number.isFinite(r.now));
  let d=await dayRow(A,today);
  assert.equal(Number(d.active),day(S-SLOT)===today?2*SLOT:SLOT);assert.equal(Number(d.coding),Number(d.active));
  const s1=await slotSum(A);
  assert.equal(Number(s1.a),2*SLOT);
  await new Promise(res=>setTimeout(res,2100));
  r=await ok(activity({...first,sentAt:Date.now()}));assert.deepEqual([r.accepted,r.duplicates],[0,1]);
  assert.deepEqual(await slotSum(A),s1,'a duplicate upload changes nothing');
  assert.equal((await dayRow(A,day(S))).visited,2,'distinct lessons opened per day');
  const late=now-30*3600000,lateSlot=slotOf(late);
  await new Promise(res=>setTimeout(res,2100));
  r=await ok(activity(report(A,tabA,[coding(lateSlot,120000)])));
  assert.equal((await c.query('SELECT coding FROM activity_slots WHERE student=$1 AND slot=$2',[A,new Date(lateSlot)])).rows[0].coding,120000);
  assert.ok(Number((await dayRow(A,day(lateSlot))).coding)>=120000);
  await new Promise(res=>setTimeout(res,2100));
  r=await ok(activity(report(A,tabA,[coding(slotOf(now-49*3600000))])));assert.equal(r.dropped,1);
  const started=(await c.query('SELECT started FROM activity_meta')).rows[0].started;assert.ok(started);
  note('PASS accuracy: 2 coding slots = 10 min active+coding; duplicate batch ignored; 30 h late upload attributed to its own day; 49 h stale upload dropped; started recorded.');

  // ---- 4. Multiple tabs and devices cannot accumulate parallel time. ----
  const S2=S-2*SLOT,tabB=randomUUID();
  await new Promise(res=>setTimeout(res,2100));
  await ok(activity(report(A,tabA,[coding(S2)])));
  await ok(activity(report(A,tabB,[row(S2,{a:SLOT,r:SLOT,s:SLOT})])));
  const device2=await cookie(call('login',{username:A,password:pass}));
  await ok(activity(report(A,randomUUID(),[row(S2,{a:200000,q:200000,i:100000})]),device2));
  const capped=(await c.query('SELECT * FROM activity_slots WHERE student=$1 AND slot=$2',[A,new Date(S2)])).rows[0];
  assert.equal(capped.active+capped.idle+capped.away,SLOT);assert.equal(capped.active,SLOT);assert.equal(capped.coding,SLOT);
  const days=(await c.query('SELECT day,active,coding,reading,quiz,other,idle,away FROM activity_days WHERE student=$1',[A])).rows;
  const sums=(await c.query("SELECT (slot AT TIME ZONE 'Asia/Tashkent')::date AS day,sum(active)::bigint active,sum(idle)::bigint idle,sum(away)::bigint away FROM activity_slots WHERE student=$1 GROUP BY 1",[A])).rows;
  for(const x of sums){const y=days.find(z=>+z.day===+x.day);assert.equal(Number(y.active),Number(x.active));assert.equal(Number(y.idle),Number(x.idle));assert.equal(Number(y.away),Number(x.away));}
  note('PASS multi-tab/multi-device: 3 sources reporting the same 5 minutes (2 tabs + 2nd device) stored as exactly 5 min; daily totals equal the sum of slots.');

  // ---- 5. Tashkent midnight boundary (19:00 UTC). ----
  const midnight=Date.UTC(new Date(now).getUTCFullYear(),new Date(now).getUTCMonth(),new Date(now).getUTCDate(),19)-(new Date(now).getUTCHours()<19?86400000:0);
  await new Promise(res=>setTimeout(res,2100));
  await ok(activity(report(B,randomUUID(),[row(midnight-SLOT,{a:SLOT,r:SLOT}),row(midnight,{a:60000,r:60000})]),bc));
  assert.equal(Number((await dayRow(B,day(midnight-SLOT))).active),SLOT);assert.equal(Number((await dayRow(B,day(midnight))).active),60000);
  assert.notEqual(day(midnight-SLOT),day(midnight));
  note('PASS midnight: slot 18:55 UTC → '+day(midnight-SLOT)+', slot 19:00 UTC → '+day(midnight)+' (Asia/Tashkent).');

  // ---- 6. Validation and security. ----
  const bad=report(A,randomUUID(),[row(S,{a:SLOT+1,c:SLOT+1})]);
  assert.equal(await status(activity(bad)),400,'excessive duration');
  assert.equal(await status(activity(report(A,randomUUID(),[row(S,{a:1000,c:500})]))),400,'inconsistent categories');
  assert.equal(await status(activity({...report(A,randomUUID(),null),evil:true})),400,'unknown field');
  assert.equal(await status(activity(report(A,randomUUID(),[row(S+3600000,{a:1000,c:1000})]))),400,'slot after send time');
  assert.equal(await status(call('activityReport',report(A,randomUUID(),[coding(S)]),'')),401,'no session');
  assert.equal(await status(activity(report(B,randomUUID(),[coding(S)]))),401,'A cannot report as B');
  assert.equal(await status(call('activityReport',report(A,randomUUID(),[coding(S)]),tc)),401,'teacher cookie is not a student session');
  for(const action of ['teacherActivityLive','teacherActivityStudent','teacherActivityInterval']){
    assert.equal(await status(call(action,{username:B,from:today,to:today,yearFrom:today},ac)),401,action+' with a student cookie');
    assert.equal(await status(call(action,{username:B,from:today,to:today,yearFrom:today},'')),401,action+' without a session');
  }
  assert.equal(await status(call('teacherActivityStudent',{username:B,from:'2026-13-01',to:today,yearFrom:today},tc)),400);
  assert.equal(await status(call('teacherActivityInterval',{from:new Date(S+1000).toISOString(),to:new Date(S+SLOT).toISOString()},tc)),400);
  assert.equal(await status(call('teacherActivityInterval',{from:new Date(S-8*86400000).toISOString(),to:new Date(S).toISOString()},tc)),400);
  assert.equal(await status(call('teacherActivityStudent',{username:'qa_nobody',from:today,to:today,yearFrom:today},tc)),404);
  const tab=randomUUID();await ok(activity(report(A,tab,null)));
  assert.equal(await status(activity(report(A,tab,null))),429,'same page within 2 s');
  // A revoked session cannot report.
  await ok(call('teacherRevoke',{username:B},tc));
  assert.equal(await status(activity(report(B,randomUUID(),null),bc)),401,'revoked session');
  note('PASS security: malformed/excessive/inconsistent → 400; no session, other identity, teacher cookie, revoked session → 401; teacher analytics need the teacher session (401 for students/anonymous); same page faster than 2 s → 429.');

  // ---- 7. Accomplishments are genuine, never teacher overlays, never repeated. ----
  const drain=async(session=ac,user=A)=>{await new Promise(res=>setTimeout(res,2100));return ok(call('activityReport',report(user,randomUUID(),null),session));};
  const progressOf=async()=>(await ok(student('getProgress'))).state;
  let st=await progressOf(),rev=(await ok(student('getProgress'))).revision;
  st.done[p1]=true;st.code[p1]='/* genuine */';
  rev=(await ok(student('saveProgress',{revision:rev,state:st}))).revision;
  await drain();
  const todayNow=day(Date.now());
  let t=await dayRow(A,todayNow);assert.equal(t.exercises,1);
  // Re-completing (un-done then done again) and re-saving does not inflate.
  delete st.done[p1];rev=(await ok(student('saveProgress',{revision:rev,state:st}))).revision;await drain();
  st.done[p1]=true;rev=(await ok(student('saveProgress',{revision:rev,state:st}))).revision;await drain();
  assert.equal((await dayRow(A,todayNow)).exercises,1);
  // Teacher awards: a practical step and a quiz.
  const det=await ok(call('teacherDetail',{username:A},tc));
  await ok(call('teacherEdit',{username:A,revision:det.revision,edits:{[p2]:true,[quizzes[1]]:true}},tc));
  await drain();
  t=await dayRow(A,todayNow);assert.equal(t.exercises,1,'teacher award is not an accomplishment');assert.equal(t.quizzes,0);
  // Genuine quiz pass with all answers right; a quiz marked done with a wrong answer is not counted.
  const fresh=await ok(student('getProgress'));st=fresh.state;rev=fresh.revision;
  const q=quizzes[2],qw=quizzes[3];
  st.answers[q]=progress.steps.get(q).questions.map(x=>x.answer);st.done[q]=true;
  st.answers[qw]=progress.steps.get(qw).questions.map(x=>(x.answer+1)%x.options.length);st.done[qw]=true;
  rev=(await ok(student('saveProgress',{revision:rev,state:st}))).revision;await drain();
  t=await dayRow(A,todayNow);assert.equal(t.quizzes,1);assert.equal(t.exercises,1);
  const steps=(await c.query('SELECT step,at IS NULL AS baseline FROM activity_completions WHERE student=$1 ORDER BY step',[A])).rows;
  assert.ok(!steps.some(x=>x.step===p2||x.step===quizzes[1]||x.step===qw),'overlays and wrong quizzes absent');
  assert.ok(steps.find(x=>x.step===p0).baseline,'pre-feature completion stays baseline');
  note('PASS accomplishments: genuine practical counted once (undo/redo did not inflate), teacher-awarded practical+quiz not counted, genuine quiz counted, wrong-answer quiz not counted, pre-feature completion not counted.');

  // ---- 8. Integrity: analytics never change coursework; analytics failures never block coursework. ----
  const snap=await coursework();
  for(let i=0;i<3;i++){await new Promise(res=>setTimeout(res,2100));await ok(activity(report(A,randomUUID(),[coding(S-3*SLOT,1000)])));}
  assert.equal(await coursework(),snap,'reports leave students and progress untouched');
  await c.query('REVOKE ALL ON activity_slots,activity_days,activity_live,activity_batches FROM '+role);
  assert.equal(await status(activity(report(A,randomUUID(),[coding(S)]))),503,'analytics failure');
  st=(await ok(student('getProgress'))).state;st.code[p1]='/* saved while analytics fail */';
  await ok(student('saveProgress',{revision:rev,state:st}));
  const attempt=randomUUID();await ok(student('weeklySubmit',{testId:'week-1',answers:{},attemptId:attempt}));
  await ok(call('login',{username:A,password:pass}));
  await c.query('GRANT SELECT,INSERT,UPDATE,DELETE ON activity_slots,activity_live TO '+role+'; GRANT SELECT,INSERT,UPDATE ON activity_days TO '+role+'; GRANT SELECT,INSERT,DELETE ON activity_batches TO '+role);
  note('PASS integrity: reports leave student/progress rows identical; with analytics tables failing (503) login, saveProgress and weeklySubmit still succeed.');

  // ---- 9. Teacher views: live states, multi-tab state priority, expiry, student range, interval report. ----
  await new Promise(res=>setTimeout(res,2100));
  const tabX=randomUUID(),tabY=randomUUID();
  await ok(activity(report(A,tabX,null,{state:'active',lesson:p1})));
  await ok(activity(report(A,tabY,null,{state:'away'})));
  let L=(await live()).students.find(s=>s.id===A);assert.equal(L.status,'active','a hidden second tab does not hide an active one');assert.equal(L.lesson,p1);
  await new Promise(res=>setTimeout(res,2100));
  await ok(activity(report(A,tabX,null,{state:'closed'})));
  await ok(activity(report(A,tabY,null,{state:'away'})));
  L=(await live()).students.find(s=>s.id===A);assert.equal(L.status,'away');
  await c.query("UPDATE activity_live SET expires=now()-interval '1 second' WHERE student=$1",[A]);
  L=(await live()).students.find(s=>s.id===A);assert.equal(L.status,'offline');assert.equal(L.last,'away');
  const overview=await live();assert.equal(overview.students.length,2);assert.ok(overview.today.match(/^\d{4}-\d{2}-\d{2}$/));
  const range=await ok(call('teacherActivityStudent',{username:A,from:day(lateSlot)<today?day(lateSlot):today,to:todayNow,yearFrom:day(Date.now()-370*86400000)},tc));
  assert.ok(range.days.length>=1);assert.equal(range.started,new Date(started).toISOString());
  assert.ok(range.weekly.some(w=>w.attempts>=1));
  const iv=await ok(call('teacherActivityInterval',{from:new Date(S-3*SLOT).toISOString(),to:new Date(S+SLOT).toISOString()},tc));
  const ia=iv.students.find(s=>s.id===A);
  const expect=(await c.query('SELECT sum(active)::bigint a,sum(coding)::bigint c FROM activity_slots WHERE student=$1 AND slot>=$2 AND slot<$3',[A,new Date(S-3*SLOT),new Date(S+SLOT)])).rows[0];
  assert.equal(ia.active,Number(expect.a));assert.equal(ia.coding,Number(expect.c));assert.ok(ia.active+ia.idle+ia.away<=4*SLOT);
  note('PASS teacher views: active tab outranks a hidden tab, closed tab hands over, expiry → offline (last state kept), range/day/weekly data, interval sums equal slot sums.');

  // ---- 9b. Displacement, the teacher's switch, the monthly budget and the deploy-level stop. ----
  // A higher-priority source displacing time in a slot gives a negative day delta for the lower category.
  const D=slotOf(Date.now())-6*SLOT;
  await new Promise(res=>setTimeout(res,2100));
  await ok(activity(report(A,randomUUID(),[row(D,{w:SLOT})],{state:'away'})));
  await ok(activity(report(A,randomUUID(),[coding(D)])));
  const dd=await dayRow(A,day(D)),ds=(await c.query("SELECT sum(active)::bigint a,sum(away)::bigint w FROM activity_slots WHERE student=$1 AND (slot AT TIME ZONE 'Asia/Tashkent')::date=$2",[A,day(D)])).rows[0];
  assert.equal(Number(dd.active),Number(ds.a));assert.equal(Number(dd.away),Number(ds.w),'day totals follow the displaced slot');
  // Sign-in, coursework saves and weekly tests must keep working whatever the analytics state.
  const essentials=async why=>{
    await ok(call('login',{username:A,password:pass}));
    const g=await ok(student('getProgress'));g.state.code[p1]='/* '+why+' */';
    await ok(student('saveProgress',{revision:g.revision,state:g.state}));
    const w=await ok(student('weeklySubmit',{testId:'week-1',answers:{},attemptId:randomUUID()}));assert.ok(w.result,why);
    assert.ok((await ok(student('weeklyLatest',{testId:'week-1'}))).result,why);
  };
  // Teacher switch: students are refused (404, no data written), coursework continues, the switch needs the teacher session.
  assert.equal(await status(call('teacherActivitySettings',{enabled:false},ac)),401,'students cannot switch analytics');
  assert.equal(await status(call('teacherActivitySettings',{enabled:'no'},tc)),400);
  let set=await ok(call('teacherActivitySettings',{enabled:false},tc));assert.equal(set.settings.enabled,false);
  const beforeOff=await slotSum(A);
  await new Promise(res=>setTimeout(res,2100));
  const off=await activity(report(A,randomUUID(),[coding(S-SLOT,5000)]));assert.equal(off.status,404);assert.match((await off.json()).message,/o‘chirilgan/);
  assert.deepEqual(await slotSum(A),beforeOff,'nothing recorded while switched off');
  st=(await ok(student('getProgress'))).state;st.code[p1]='/* saved while analytics are off */';
  rev=(await ok(student('saveProgress',{revision:(await ok(student('getProgress'))).revision,state:st}))).revision;
  assert.equal((await live()).settings.enabled,false,'overview shows the switch');
  await essentials('analytics switched off');
  set=await ok(call('teacherActivitySettings',{enabled:true},tc));assert.equal(set.settings.enabled,true);
  // Monthly budget: every analytics call is counted after COMMIT; at the cap student reports are refused.
  const calls0=(await live()).settings.calls;const calls1=(await live()).settings.calls;assert.equal(calls1,calls0+1,'each analytics call counted once');
  await c.query('UPDATE activity_meta SET monthly_cap=month_calls+1');
  await new Promise(res=>setTimeout(res,2100));
  await ok(activity(report(A,randomUUID(),[coding(S-SLOT,1000)])));
  await new Promise(res=>setTimeout(res,2100));
  const overCap=await activity(report(A,randomUUID(),[coding(S-SLOT,1000)]));assert.equal(overCap.status,404);assert.match((await overCap.json()).message,/limiti/);
  const ov=await live();assert.equal(ov.settings.over,true,'teacher still sees the overview at the cap');
  await essentials('analytics cap reached');
  await c.query("UPDATE activity_meta SET month='2000-01'");
  assert.equal((await live()).settings.calls,0,'a new month starts from zero');
  await c.query('UPDATE activity_meta SET monthly_cap=20000');
  await new Promise(res=>setTimeout(res,2100));
  await ok(activity(report(A,randomUUID(),[coding(S-SLOT,1000)])));
  // Deploy-level stop: refused before any database work.
  process.env.WORKBENCH_ACTIVITY='off';
  const callsOff=(await c.query('SELECT month_calls FROM activity_meta')).rows[0].month_calls;
  assert.equal(await status(activity(report(A,randomUUID(),[coding(S-SLOT,1000)]))),404);
  assert.equal((await c.query('SELECT month_calls FROM activity_meta')).rows[0].month_calls,callsOff,'no database call');
  assert.equal((await live()).serverOff,true);
  delete process.env.WORKBENCH_ACTIVITY;
  note('PASS switch and budget: displaced time keeps day totals = slot sums; teacher switch (students 401, bad value 400) → reports 404 and nothing stored, login, coursework saves and weekly tests keep working; monthly counter +1 per call, cap refuses reports (teacher view, login, saves and weekly tests still work), new month resets; WORKBENCH_ACTIVITY=off refuses without a database call.');

  // ---- 10. Retention. ----
  const owner=q=>c.query(q);
  await owner(`INSERT INTO activity_slots(student,slot,active,coding) VALUES('${A}',date_trunc('hour',now())-interval '40 days',1000,1000)`);
  await owner(`INSERT INTO activity_batches VALUES('${A}',gen_random_uuid(),now()-interval '8 days')`);
  await owner(`INSERT INTO activity_visits VALUES('${A}',current_date-10,'${p1}')`);
  const dayBefore=(await c.query('SELECT count(*)::int n FROM activity_days')).rows[0].n;
  pool=new pg.Pool({connectionString:runtime.href,max:1});
  const rc=await pool.connect();await rc.query('SET search_path=pg_catalog,workbench');
  const purged=await purge({rows:async(sql,...args)=>(await rc.query(sql,args)).rows},Date.now());rc.release();
  assert.deepEqual(purged,{slots:1,batches:1,visits:1});
  assert.equal((await c.query('SELECT count(*)::int n FROM activity_days')).rows[0].n,dayBefore,'daily summaries are kept');
  note('PASS retention (runtime role): slots > 35 d, batch IDs > 7 d, visit detail > 3 d deleted; daily summaries kept.');

  // ---- 11. Load: 20/30/50 simultaneous students, coursework latency with and without analytics. ----
  const p95=xs=>{const s=[...xs].sort((a,b)=>a-b);return s[Math.min(s.length-1,Math.ceil(s.length*0.95)-1)];};
  const mk=async n=>{const out=[];for(let i=0;i<n;i++){const name='qa_load_'+n+'_'+i;out.push({name,ck:await cookie(call('register',{username:name,password:pass,confirmation:pass})),rev:0,tab:randomUUID()});}return out;};
  const sizes=[20,30,50],table=[];
  for(const n of sizes){
    const group=await mk(n);
    const round=async withActivity=>{
      const times=[];let extra=0;
      await Promise.all(group.map(async (g,i)=>{
        const state={done:{[practical[i%20]]:true},code:{[practical[i%20]]:'/* load '+g.rev+' */'},answers:{}};
        const t0=performance.now();
        const saving=call('saveProgress',{expectedUser:g.name,revision:g.rev,state},g.ck);
        let act;
        if(withActivity){extra++;act=call('activityReport',report(g.name,g.tab,[coding(S-4*SLOT-g.rev*SLOT,60000)],{sentAt:Date.now()}),g.ck);}
        const res=await saving;times.push(performance.now()-t0);assert.equal(res.status,200);g.rev=(await res.json()).revision;
        if(act){const a=await act;assert.ok([200,429].includes(a.status),'activity '+a.status);}
      }));
      return {p95:p95(times),extra};
    };
    const base=[],withA=[];let extra=0;
    for(let k=0;k<3;k++){base.push((await round(false)).p95);await new Promise(res=>setTimeout(res,2100));const x=await round(true);withA.push(x.p95);extra+=x.extra;}
    table.push({n,saveP95:Math.round(Math.max(...base)),saveP95WithActivity:Math.round(Math.max(...withA)),activityRequests:extra});
  }
  // Teacher overview with 50+ student records.
  const t0=performance.now();const big=await live();const overviewMs=Math.round(performance.now()-t0);
  assert.ok(big.students.length>=100);
  const size=(await c.query("SELECT sum(pg_total_relation_size(c.oid))::bigint b FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='workbench' AND c.relname LIKE 'activity%' AND c.relkind='r'")).rows[0].b;
  note('LOAD (local PG, in-process gateway): '+JSON.stringify(table)+'; teacherActivityLive with '+big.students.length+' students: '+overviewMs+' ms; activity tables '+Math.round(size/1024)+' KB.');
  for(const x of table)assert.ok(x.saveP95WithActivity<Math.max(2000,x.saveP95*3),'coursework sync not degraded at '+x.n);

  // ---- 12. Storage per student-day: a full 3-hour day of slots for 50 students. ----
  const bulk=(await c.query("SELECT id FROM students WHERE id LIKE 'qa_load_50_%' ORDER BY id")).rows.map(r=>r.id);
  const sizeOf=async()=>Number((await c.query("SELECT sum(pg_total_relation_size(c.oid))::bigint b FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='workbench' AND c.relname IN ('activity_slots','activity_slot_time','activity_days','activity_day_range')")).rows[0].b);
  await c.query('VACUUM FULL activity_slots');await c.query('VACUUM FULL activity_days');
  const s0=await sizeOf();
  const base=slotOf(Date.now()-20*86400000);
  await c.query(`INSERT INTO activity_slots(student,slot,active,coding,reading,idle,away,active_css,checks,checks_ok)
    SELECT s,to_timestamp($2/1000.0)+(i*300)*interval '1 second',240000,120000,120000,30000,30000,240000,3,2 FROM unnest($1::text[]) s,generate_series(0,35) i`,[bulk,base]);
  await c.query(`INSERT INTO activity_days(student,day,active,coding,reading,idle,away,active_css,checks,checks_ok) SELECT s,current_date-20,8640000,4320000,4320000,1080000,1080000,8640000,108,72 FROM unnest($1::text[]) s ON CONFLICT DO NOTHING`,[bulk]);
  await c.query('VACUUM FULL activity_slots');await c.query('VACUUM FULL activity_days');
  const perStudentDay=Math.round((await sizeOf()-s0)/bulk.length);
  note('STORAGE: one student-day with 3 h of activity (36 slots + 1 daily row, with indexes) ≈ '+perStudentDay+' bytes.');
  await fs.writeFile(new URL('../ops/reports/activity-load.json',import.meta.url),JSON.stringify({at:new Date().toISOString(),load:table,overviewMs,students:big.students.length,perStudentDay},null,1)).catch(()=>{});
  console.log('\nALL PASS ('+results.filter(x=>x.startsWith('PASS')).length+' groups)');
}finally{await pool?.end();await closeDatabase();await c.end();f.close();}
