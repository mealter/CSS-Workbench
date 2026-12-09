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


let failures=0;
const studentPass=randomBytes(12).toString('hex'),user='qa_crossdevice';
const {startPreview}=await import('./preview.mjs');
const {chromium}=createRequire(import.meta.url)('playwright-core');
const preview=await startPreview(),origin=preview.origin,api=origin+'/api/workbench';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
const stored=async()=>(await c.query('SELECT original,revision FROM progress WHERE student=$1',[user])).rows[0];
const has=async t=>Object.values((await stored()).original.code).some(v=>v.includes(t));
const results=[];const report=(name,o)=>{results.push({name,...o});console.log(JSON.stringify({name,...o}));};
try{
  const profile=async label=>{const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:1280,height:900}});
    await ctx.route(api,route=>route.continue({headers:{...route.request().headers(),'x-workbench-staging':marker}}));
    const open=async()=>{const p=await ctx.newPage();p.on('dialog',d=>d.accept());p.on('pageerror',e=>{failures++;console.error(label,'pageerror',e.message);});await p.goto(origin);
      await p.waitForFunction(()=>!document.querySelector('#app').hidden||!document.querySelector('#auth').hidden);return p;};
    return {ctx,open,label};};
  const login=async(p,reg)=>{if(reg)await p.click('#switchAuth');await p.fill('#username',user);await p.fill('#password',studentPass);if(reg)await p.fill('#confirmation',studentPass);await p.click('#submitAuth');await p.waitForFunction(()=>!document.querySelector('#app').hidden,null,{timeout:20000});};
  // n-th practical (code) exercise of the first topic.
  const lesson=async(p,n)=>{await p.evaluate(n=>{const i=TOPICS[0].steps.map((s,i)=>s.questions?-1:i).filter(i=>i>=0)[n-1];location.hash=TOPICS[0].id+'-'+(i+1);},n);await p.waitForSelector('#ta');await p.waitForTimeout(300);};
  const ui=async p=>({sync:await p.locator('#sync').textContent(),pending:(await p.locator('#pending').isHidden())?'':await p.locator('#pending').textContent(),conflict:!(await p.locator('#resolve').isHidden()),drafts:await p.evaluate(()=>Object.keys(localStorage).filter(k=>k.includes('.draft.')).length)});
  const saved=p=>p.waitForFunction(()=>document.querySelector('#sync').textContent==='Barcha o‘zgarishlar saqlandi'&&document.querySelector('#pending').hidden,null,{timeout:15000}).then(()=>true,()=>false);
  const school=await profile('school'),home=await profile('home');

  // 1. School: normal work is saved.
  let s=await school.open();await login(s,true);await lesson(s,1);await s.fill('#ta','h1{color:blue} /* S1 */');
  report('school normal save',{saved:await saved(s),server:await has('S1')});
  // 2. School: type and close the browser tab immediately (no debounce wait).
  await s.fill('#ta','h1{color:blue} /* S2 closed-immediately */');await s.close({runBeforeUnload:true});await new Promise(r=>setTimeout(r,2500));
  report('school immediate close',{server:await has('S2 closed-immediately')});
  // 3. School: a save is in flight (slow network) when the student types more and closes.
  s=await school.open();await lesson(s,2);
  await school.ctx.route(api,async route=>{if(route.request().postDataJSON().action==='saveProgress')await new Promise(r=>setTimeout(r,3000));await route.continue({headers:{...route.request().headers(),'x-workbench-staging':marker}});});
  await s.fill('#ta','h1{color:red} /* S3a */');await s.click('#manualSync').catch(()=>{});await s.waitForTimeout(300);
  await s.fill('#ta','h1{color:red} /* S3b typed-during-save */');await s.close({runBeforeUnload:true});await new Promise(r=>setTimeout(r,5000));
  await school.ctx.unroute(api);await school.ctx.route(api,route=>route.continue({headers:{...route.request().headers(),'x-workbench-staging':marker}}));
  report('school close during in-flight save',{firstEdit:await has('S3a'),editDuringSaveBeforeReopen:await has('S3b typed-during-save')});
  s=await school.open();const reopened=await saved(s);report('school reopen (same device) after close during save',{saved:reopened,editDuringSave:await has('S3b typed-during-save'),...await ui(s)});
  // Leave an unsynced edit on the school computer for the cross-device part: offline, type, close.
  await lesson(s,2);await school.ctx.setOffline(true);await s.fill('#ta','h1{color:red} /* S3c left on school computer */');await s.waitForTimeout(500);await s.close({runBeforeUnload:false});await school.ctx.setOffline(false);
  // 4. Home: student continues the SAME lesson at home and another lesson.
  let h=await home.open();await login(h,false);await lesson(h,2);await h.fill('#ta','h1{color:green} /* H4 home same lesson */');const h4=await saved(h);
  await lesson(h,3);await h.fill('#ta','p{color:green} /* H4b home other lesson */');report('home saves',{saved:h4&&await saved(h),server:await has('H4 home')&&await has('H4b')});await h.close({runBeforeUnload:true});
  // 5. Back at school: the old draft (if any) meets the newer cloud copy.
  s=await school.open();await s.waitForTimeout(2500);const before=await ui(s);await lesson(s,3);report('school reopen after home work',{...before,notice:!(await s.locator('#recovered').isHidden()),homeWorkVisible:(await s.inputValue('#ta')).includes('H4b')});
  // 6. The student ignores any prompt and works on a new lesson.
  await lesson(s,4);await s.fill('#ta','h1{color:navy} /* S6 new lesson at school */');await s.waitForTimeout(8000);
  report('school new lesson while prompt open',{...await ui(s),server:await has('S6 new lesson')});
  await s.close({runBeforeUnload:true});
  // 7. The notice offers this device's version of the clashing lesson; one click restores it, one click swaps back.
  s=await school.open();await saved(s);
  const notice=!(await s.locator('#recovered').isHidden()),noticeText=await s.locator('#recoveredText').textContent();
  await s.click('#recoveredList button');const restoredSaved=await saved(s);
  report('device copy restored',{notice,noticeText,saved:restoredSaved,S3c:await has('S3c left on school'),H4:await has('H4 home same lesson'),S6:await has('S6 new lesson'),buttons:await s.locator('#recoveredList button').count()});
  await s.click('#recoveredList button');await saved(s);report('home copy back',{H4:await has('H4 home same lesson'),S3c:await has('S3c left on school')});
  await school.ctx.setOffline(true);await lesson(s,5);await s.fill('#ta','h1{color:teal} /* S7 offline */');await s.waitForTimeout(500);
  report('school offline edit',{...await ui(s)});await s.close({runBeforeUnload:false});await school.ctx.setOffline(false);
  h=await home.open();await lesson(h,6);await h.fill('#ta','h1{color:olive} /* H7 home */');report('home after school offline',{saved:await saved(h),schoolOfflineOnServer:await has('S7 offline')});await h.close({runBeforeUnload:true});
  s=await school.open();await s.waitForTimeout(4000);report('school back online',{...await ui(s),S7:await has('S7 offline'),H7:await has('H7 home')});
  // 8. Session expires while the student works.
  await school.ctx.clearCookies();await lesson(s,1);await s.fill('#ta','h1{color:maroon} /* S8 session expired */');await s.waitForTimeout(7000);
  report('session expired',{loginShown:!(await s.locator('#auth').isHidden()),draftKept:await s.evaluate(()=>Object.keys(localStorage).some(k=>k.includes('.draft.')&&localStorage.getItem(k).includes('S8 session expired')))});
  if(!(await s.locator('#auth').isHidden())){await login(s,false);await s.waitForTimeout(4000);report('after re-login',{...await ui(s),server:await has('S8 session expired')});}
  const r=Object.fromEntries(results.map(x=>[x.name,x]));
  assert.ok(r['school normal save'].server&&r['school immediate close'].server,'normal and immediate-close saves');
  assert.ok(r['school reopen (same device) after close during save'].editDuringSave,'edit typed during an in-flight save survives closing');
  assert.ok(r['school reopen after home work'].homeWorkVisible&&!r['school reopen after home work'].conflict,'home work visible at school, no blocking prompt');
  assert.ok(r['school new lesson while prompt open'].server,'saving continues after a clash');
  assert.ok(r['device copy restored'].S3c&&r['device copy restored'].S6&&r['home copy back'].H4,'both versions recoverable');
  assert.ok(r['school back online'].S7&&r['school back online'].H7,'offline school work and home work both kept');
  assert.ok(r['session expired'].draftKept&&r['after re-login'].server,'draft survives session expiry and is saved after login');
  assert.equal(failures,0,'page errors');
  console.log('ALL PASS (cross-device sync: home/school profiles, immediate close, in-flight close, offline, clash recovery, session expiry)');
}finally{await browser.close();preview.close();await closeDatabase();await c.end();f.close();}
