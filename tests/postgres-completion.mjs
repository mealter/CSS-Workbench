// Teacher completion on PostgreSQL: run only against a disposable localhost cluster (creates a fresh database).
// WORKBENCH_LOCAL_TEST_URL=postgres://owner@127.0.0.1:PORT/postgres node tests/postgres-completion.mjs
// With CHROME_PATH and playwright-core available it also drives the real teacher and student pages.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {randomBytes,randomUUID,scryptSync} from 'node:crypto';
import {createRequire} from 'node:module';
import pg from 'pg';
import {fixture} from './local-backend.mjs';
import {closeDatabase} from '../server/postgres.mjs';
import progress from '../server/progress.cjs';

const uri=new URL(process.env.WORKBENCH_LOCAL_TEST_URL);
assert.equal(uri.hostname,'127.0.0.1');
const db='wb_completion_'+randomBytes(6).toString('hex'),marker=randomBytes(16).toString('hex');
const admin=new pg.Client({connectionString:uri.href});await admin.connect();await admin.query('CREATE DATABASE '+db);await admin.end();
uri.pathname='/'+db;
const c=new pg.Client({connectionString:uri.href});await c.connect();
const sql=(await fs.readFile(new URL('../db/001-workbench.sql',import.meta.url),'utf8')).replaceAll('workbench_runtime','wb_rt_'+db);
await c.query(sql);await c.query('SET search_path=pg_catalog,workbench');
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
const keys=[...progress.steps.keys()],isQuiz=k=>!!progress.steps.get(k).questions;
const html=keys.filter(k=>k.startsWith('html-')),css=keys.filter(k=>!k.startsWith('html-'));
const practical=keys.filter(k=>!isQuiz(k)),quizzes=keys.filter(isQuiz);
const studentPass=randomBytes(12).toString('hex'),user='qa_completion',other='qa_bystander';
let failures=0;
try{
  const sc=await cookie(call('register',{username:user,password:studentPass,confirmation:studentPass}));
  const oc=await cookie(call('register',{username:other,password:studentPass,confirmation:studentPass}));
  const tc=await cookie(call('teacherLogin',{username:'teacher',password:teacherPassword}));
  const student=(action,fields={},session=sc)=>call(action,{expectedUser:user,...fields},session);
  const detail=()=>ok(call('teacherDetail',{username:user},tc));
  // Genuine student work: code, a passed quiz, a failed quiz and an HTML exercise.
  const [p1]=practical,[q1,q2]=quizzes,h1=html.find(k=>!isQuiz(k));
  const wrong=progress.steps.get(q1).questions.map(q=>(q.answer+1)%q.options.length);
  const genuine={done:{[p1]:true,[q2]:true,[h1]:true},code:{[p1]:'/* genuine student code */',[h1]:'<p>genuine</p>'},
    answers:{[q1]:wrong,[q2]:progress.steps.get(q2).questions.map(q=>q.answer)}};
  await ok(student('saveProgress',{revision:0,state:genuine}));
  const attemptId=randomUUID();await ok(student('weeklySubmit',{testId:'week-1',answers:{},attemptId}));
  const attemptsBefore=JSON.stringify((await c.query('SELECT * FROM attempts ORDER BY id')).rows);
  const bystanderBefore=JSON.stringify((await c.query('SELECT original,overrides,summary,revision FROM progress WHERE student=$1',[other])).rows);
  const start=await detail();assert.deepEqual(start.original,genuine);
  const startPct=[start.percentage,start.htmlPercentage];
  // The dashboard's plan: change only what is not already in the wanted state.
  const plan=(d,list,complete)=>{
    const edits={};
    for(const k of list){
      if(!!d.state.done[k]===complete)continue;
      const own=!!d.original.done[k]&&(!isQuiz(k)||progress.steps.get(k).questions.every((q,i)=>q.answer===d.original.answers[k]?.[i]));
      edits[k]=own===complete&&Object.hasOwn(d.overrides,k)?null:complete;
    }
    return edits;
  };
  const edit=async(list,complete)=>{const d=await detail();await ok(call('teacherEdit',{username:user,revision:d.revision,edits:plan(d,list,complete)},tc));return detail();};
  const undo=async()=>{const d=await detail();await ok(call('teacherUndo',{username:user,revision:d.revision},tc));return detail();};
  const pct=d=>[d.percentage,d.htmlPercentage];

  // 1. Practical only reproduces the reported plateau (plus this student's genuine quiz pass).
  const practicalOnly=await edit(practical,true);
  assert.equal(practicalOnly.percentage,(149+1)/183);assert.equal(practicalOnly.htmlPercentage,85.7);
  assert.equal(Object.hasOwn(practicalOnly.overrides,p1),false,'genuine completion is not re-labelled as a teacher award');
  // 2. Quiz awards complete the course to exactly 100% without inventing answers.
  const full=await edit(quizzes,true);
  assert.deepEqual(pct(full),[1,100]);
  assert.equal(Object.hasOwn(full.overrides,q2),false);assert.equal(full.overrides[q1],true);
  assert.deepEqual(full.original,genuine);assert.deepEqual(full.state.answers[q1],wrong);
  assert.ok(keys.every(k=>full.state.done[k]));
  const stored=(await c.query('SELECT summary FROM progress WHERE student=$1',[user])).rows[0].summary;
  assert.equal(stored.percentage,1);assert.equal(stored.html.percentage,1);assert.equal(stored.marks+stored.html.marks,progress.steps.get(q2).questions.length);
  const listed=(await ok(call('teacherList',{},tc))).accounts.find(a=>a.id===user);assert.deepEqual([listed.css,listed.html],[1,1]);
  // 3. The student sees the same totals on every device, after logout and login.
  const seen=await ok(student('getProgress'));
  assert.deepEqual([seen.percentage,seen.htmlPercentage],[1,100]);assert.equal(seen.overrides[q1],true);
  assert.deepEqual(seen.state.answers[q1],wrong);assert.equal(seen.state.code[p1],genuine.code[p1]);
  await ok(student('logout'));
  const second=await cookie(call('login',{username:user,password:studentPass}));
  assert.deepEqual(pct(await ok(student('getProgress',{},second))),[1,100]);
  // 4. Stale browser sessions cannot overwrite teacher corrections.
  assert.equal((await student('saveProgress',{revision:start.revision,state:genuine})).status,409,'old revision');
  assert.equal((await student('saveProgress',{revision:seen.revision,state:genuine})).status,409,'unaware of awards');
  const edited=structuredClone(seen.state);edited.code[p1]='/* edited after award */';
  const saved=await ok(student('saveProgress',{revision:seen.revision,state:edited},second));
  assert.equal(saved.percentage,1);
  const afterSave=await detail();
  assert.deepEqual(pct(afterSave),[1,100]);assert.equal(afterSave.original.code[p1],'/* edited after award */');
  assert.deepEqual(Object.keys(afterSave.original.done).sort(),Object.keys(genuine.done).sort(),'awards never enter the student original');
  assert.deepEqual(afterSave.original.answers,genuine.answers);
  // 5. Uncompletion of a genuine pass is an overlay; the student's answers stay, and a stale re-mark is refused.
  const withdrawn=await edit([q2],false);
  assert.equal(withdrawn.overrides[q2],false);assert.equal(withdrawn.state.done[q2],undefined);
  assert.deepEqual(withdrawn.original.answers[q2],genuine.answers[q2]);
  const remark=structuredClone(withdrawn.state);remark.done[q2]=true;
  assert.equal((await student('saveProgress',{revision:withdrawn.revision,state:remark},second)).status,409);
  // 6. Undo restores each exact previous overlay, newest first, and keeps later student code.
  const u1=await undo();assert.deepEqual(u1.overrides,afterSave.overrides);assert.deepEqual(pct(u1),[1,100]);
  const u2=await undo();assert.deepEqual(u2.overrides,practicalOnly.overrides);assert.deepEqual(pct(u2),pct(practicalOnly));
  const u3=await undo();assert.deepEqual(u3.overrides,{});assert.deepEqual(pct(u3),startPct);
  assert.equal(u3.original.code[p1],'/* edited after award */');assert.equal(u3.undo,0);assert.equal((await c.query('SELECT undo FROM progress WHERE student=$1',[user])).rows[0].undo,null);
  assert.equal((await call('teacherUndo',{username:user,revision:u3.revision},tc)).status,400);
  // 7. Topic, HTML-only and CSS-only actions each reach exactly 100% for their scope.
  const topic=css[0].split('/')[0],topicKeys=keys.filter(k=>k.split('/')[0]===topic);
  const t=await edit(topicKeys,true);assert.ok(topicKeys.every(k=>t.state.done[k]));
  const h=await edit(html,true);assert.equal(h.htmlPercentage,100);assert.ok(h.percentage<1);
  const both=await edit(css,true);assert.deepEqual(pct(both),[1,100]);
  // Whole-course uncompletion and three undos return to the original again.
  const none=await edit(keys,false);assert.deepEqual(pct(none),[0,0]);
  for(let i=0;i<4;i++)await undo();
  const back=await detail();assert.deepEqual(back.overrides,{});assert.deepEqual(pct(back),startPct);
  // 8. A stale teacher view cannot overwrite a newer correction.
  assert.equal((await call('teacherEdit',{username:user,revision:start.revision,edits:{[q1]:true}},tc)).status,409);
  // 9. Weekly attempts and other students are untouched; every change is audited.
  assert.equal(JSON.stringify((await c.query('SELECT * FROM attempts ORDER BY id')).rows),attemptsBefore);
  assert.equal((await c.query('SELECT count(*)::int n FROM corrections')).rows[0].n,0);
  assert.equal(JSON.stringify((await c.query('SELECT original,overrides,summary,revision FROM progress WHERE student=$1',[other])).rows),bystanderBefore);
  const ops=(await c.query("SELECT operation FROM admin_history WHERE student=$1 ORDER BY seq",[user])).rows.map(r=>r.operation);
  assert.deepEqual(ops,['progress','progress','progress','undo','undo','undo','progress','progress','progress','progress','undo','undo','undo','undo']);
  await ok(call('getProgress',{expectedUser:other},oc));
  console.log('API: plateau reproduced (CSS 81.4% incl. one genuine pass, HTML 85.7%); quiz awards reach 100%/100%; student, list and DB agree; stale saves 409; undo restores exact overlays; attempts untouched.');

  if(process.env.CHROME_PATH){
    const {startPreview}=await import('./preview.mjs');
    const {chromium}=createRequire(import.meta.url)('playwright-core');
    const preview=await startPreview(),origin=preview.origin,api=origin+'/api/workbench';
    const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
    try{
      const page=async(viewport={width:1280,height:900})=>{
        const ctx=await browser.newContext({serviceWorkers:'block',viewport});
        await ctx.route(api,route=>route.continue({headers:{...route.request().headers(),'x-workbench-staging':marker}}));
        const p=await ctx.newPage();p.on('dialog',d=>d.accept());p.on('pageerror',e=>{failures++;console.error('pageerror',e.message);});return p;
      };
      const teacher=await page(),pupil=await page();
      await teacher.goto(origin+(process.env.WB_ADMIN_PATH||'/admin.html'));await teacher.fill('#teacherName','teacher');await teacher.fill('#teacherPass',teacherPassword);
      await teacher.evaluate(()=>document.querySelector('[data-go="oquvchilar"]')?.click());   // /v2/ dashboard section; no-op on the classic page
      await teacher.click('#teacherLogin button');await teacher.waitForSelector('#cards button');
      await teacher.evaluate(u=>location.hash='oquvchi/'+u,user);await teacher.waitForSelector('#bulk button');
      const mutate=async target=>{
        const done=teacher.waitForResponse(r=>r.url()===api&&r.request().postDataJSON().action==='teacherDetail');
        await (typeof target==='string'?teacher.getByRole('button',{name:target,exact:true}).first():target).click();assert.equal((await done).status(),200);
        await teacher.waitForFunction(()=>!document.body.inert);
      };
      const teacherPct=()=>teacher.locator('#percentages').textContent();
      const startText=await teacherPct();
      await mutate('Ikkala kursni 100% yakunlash');
      assert.equal(await teacherPct(),'HTML · 100%   CSS · 100%');
      // Student homepage, course pages and lesson indicators.
      await pupil.goto(origin);await pupil.fill('#username',user);await pupil.fill('#password',studentPass);await pupil.click('#submitAuth');
      await pupil.waitForSelector('#home');
      const studentPct=()=>pupil.locator('#percent').innerText();
      assert.equal(await studentPct(),'CSS: 100% · HTML: 100%');
      await pupil.waitForFunction(()=>document.querySelector('#sync').textContent==='Barcha o‘zgarishlar saqlandi'&&document.querySelector('#pending').hidden);
      for(const course of ['css','html']){
        await pupil.evaluate(c=>location.hash='course/'+c,course);await pupil.waitForSelector('#courseView .cards');
        assert.match(await pupil.locator('#courseView p').first().innerText(),/ · 100%$/);
        assert.equal(await pupil.locator('#courseView .meter b:not(.on)').count(),0);
      }
      const [qt,qs]=q1.split('/');
      await pupil.evaluate(t=>location.hash=t,qt);await pupil.waitForSelector('.rowbtn');
      assert.equal(await pupil.locator('.rowbtn:not(.done)').count(),0,'every lesson and quiz row shows completed');
      await pupil.reload();await pupil.waitForFunction(()=>!document.querySelector('#app').hidden);
      assert.equal(await studentPct(),'CSS: 100% · HTML: 100%');
      // Undo in the dashboard; the student sees the exact previous totals after refresh.
      await mutate(teacher.locator('#undo'));
      assert.equal(await teacherPct(),startText);
      await pupil.reload();await pupil.waitForFunction(()=>!document.querySelector('#app').hidden&&document.querySelector('#percent').textContent);
      const expected=startText.match(/HTML · ([\d.]+%)\s+CSS · ([\d.]+%)/);
      assert.equal(await studentPct(),'CSS: '+expected[2]+' · HTML: '+expected[1]);
      // Individual quiz award from the topic row, then the student's quiz view.
      const row=teacher.locator('.exercise[data-key="'+q1+'"]');
      await teacher.locator('#topics details[data-topic="'+qt+'"] > summary').click();
      const done=teacher.waitForResponse(r=>r.url()===api&&r.request().postDataJSON().action==='teacherDetail');
      await row.getByRole('button',{name:'Bajarildi',exact:true}).click();await done;await teacher.waitForFunction(()=>!document.body.inert);
      assert.match(await teacher.locator('.exercise[data-key="'+q1+'"] small').innerText(),/^Bajarilgan · O‘qituvchi belgilagan · O‘quvchi natijasi 0\//);
      assert.equal(await teacher.locator('#topics details[data-topic="'+qt+'"]').getAttribute('open'),'','topic stays open after a change');
      await pupil.reload();await pupil.waitForFunction(()=>!document.querySelector('#app').hidden);
      const index=progress.steps.get(q1)&&[...progress.steps.keys()].filter(k=>k.startsWith(qt+'/')).indexOf(q1);
      await pupil.evaluate(h=>location.hash=h,qt+'-'+(index+1));await pupil.waitForSelector('#qStatus');
      assert.match(await pupil.locator('#qStatus').innerText(),/^O‘qituvchi bu testni bajarilgan deb belgilagan\./);
      if(process.env.SCREENSHOT_DIR){await teacher.locator('#bulk').screenshot({path:process.env.SCREENSHOT_DIR+'/completion-bulk.png'});await row.screenshot({path:process.env.SCREENSHOT_DIR+'/completion-row.png'});}
      await mutate('Barcha o‘qituvchi belgilarini olib tashlash');
      assert.deepEqual((await c.query('SELECT overrides FROM progress WHERE student=$1',[user])).rows[0].overrides,{},'remove-all clears every overlay');
      // Quiz answer layout: every select in a panel shares one column at desktop width; no overflow at 360 px.
      await teacher.locator('#quizzes details[data-topic="'+qt+'"] > summary').click();
      const panel=teacher.locator('#quizzes details[data-topic="'+qt+'"] > details').first();await panel.locator('summary').click();
      const lefts=await panel.locator('select').evaluateAll(s=>s.map(e=>Math.round(e.getBoundingClientRect().left)));
      assert.ok(lefts.length>1&&new Set(lefts).size===1,'aligned selects: '+lefts);
      await teacher.screenshot({path:process.env.SCREENSHOT_DIR?process.env.SCREENSHOT_DIR+'/completion-desktop.png':undefined,fullPage:false});
      await teacher.setViewportSize({width:360,height:800});
      const overflow=await teacher.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
      assert.ok(overflow<=0,'horizontal overflow at 360px: '+overflow);
      await panel.scrollIntoViewIfNeeded();
      if(process.env.SCREENSHOT_DIR)await teacher.screenshot({path:process.env.SCREENSHOT_DIR+'/completion-360.png'});
      console.log('Browser: dashboard and student pages agree at 100%/100%, persist after reload, undo restores the exact totals, quiz award note shown, answer grid aligned, no overflow at 360 px.');
    }finally{await browser.close();preview.close();}
  }
  assert.equal(failures,0,'browser page errors');
}finally{await closeDatabase();await c.end();f.close();}
