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
const studentPass=randomBytes(12).toString('hex'),user='qa_inclass';
const {startPreview}=await import('./preview.mjs');
const {chromium}=createRequire(import.meta.url)('playwright-core');
const preview=await startPreview(),origin=preview.origin,api=origin+'/api/workbench';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
const stored=async()=>(await c.query('SELECT original,revision,overrides FROM progress WHERE student=$1',[user])).rows[0];
const log=[];
try{
  const page=async()=>{const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:1280,height:900}});
    await ctx.route(api,route=>route.continue({headers:{...route.request().headers(),'x-workbench-staging':marker}}));
    const p=await ctx.newPage();p.on('dialog',d=>d.accept());p.on('pageerror',e=>{failures++;console.error('pageerror',e.message);});
    p.on('response',async r=>{if(r.url()===api){const a=r.request().postDataJSON().action;if(a==='saveProgress'||a==='getProgress'||a.startsWith('teacherE')||a.startsWith('teacherU'))log.push(a+' '+r.status()+(r.status()>=400?' '+(await r.text()).slice(0,120):''));}});return p;};
  const pupil=await page(),teacher=await page();
  await pupil.goto(origin);await pupil.click('#switchAuth');await pupil.fill('#username',user);await pupil.fill('#password',studentPass);await pupil.fill('#confirmation',studentPass);
  await pupil.click('#submitAuth');await pupil.waitForSelector('#home');
  await pupil.evaluate(()=>{location.hash='syntax-1';});await pupil.waitForSelector('#ta');
  const key=await pupil.evaluate(()=>'syntax/'+TOPICS[0].steps[0].id);
  const saved=()=>pupil.waitForFunction(()=>document.querySelector('#sync').textContent==='Barcha o‘zgarishlar saqlandi',null,{timeout:20000});
  await pupil.fill('#ta','h1 { color: blue; } /* before teacher */');await saved();
  assert.match((await stored()).original.code[key],/before teacher/);
  await teacher.goto(origin+(process.env.WB_ADMIN_PATH||'/admin.html'));await teacher.fill('#teacherName','teacher');await teacher.fill('#teacherPass',teacherPassword);
  await teacher.evaluate(()=>document.querySelector('[data-go="oquvchilar"]')?.click());   // /v2/ dashboard section; no-op on the classic page
  await teacher.click('#teacherLogin button');await teacher.waitForSelector('#cards button');
  await teacher.evaluate(u=>location.hash='oquvchi/'+u,user);await teacher.waitForSelector('#bulk button');
  const press=async name=>{await teacher.getByRole('button',{name,exact:true}).first().click();await teacher.waitForFunction(()=>!document.body.inert,null,{timeout:20000});return teacher.locator('#notice').textContent();};
  // 1. The teacher marks the HTML course complete while the student is typing in a lesson: the student's next
  //    save meets a newer record (409), merges and is stored; nothing is lost and no prompt appears.
  log.length=0;await press('HTML kursini 100% yakunlash');
  await pupil.fill('#ta','h1 { color: blue; } /* after teacher 1 */');assert.ok(await saved().then(()=>true,()=>false),'student save after teacher change');
  let s=await stored();
  assert.ok(s.original.code[key].includes('after teacher 1'));assert.equal(Object.keys(s.overrides).length,77);
  assert.equal(await pupil.locator('#resolve').isHidden(),true);assert.deepEqual(log.filter(x=>x.startsWith('saveProgress')).map(x=>x.slice(0,15)),['saveProgress 40','saveProgress 20']);
  // 2. The student saved meanwhile, so the teacher's page is out of date: the first press explains and refreshes,
  //    the second press applies.
  const first=await press('CSS kursini 100% yakunlash');
  assert.match(first,/O‘quvchi shu payt ishlayapti/);
  const second=await press('CSS kursini 100% yakunlash');assert.equal(second,'');
  s=await stored();assert.ok(Object.keys(s.overrides).length>77,'CSS marks applied on the second press');
  await pupil.fill('#ta','h1 { color: blue; } /* after teacher 2 */');await saved();
  assert.ok((await stored()).original.code[key].includes('after teacher 2'));
  assert.equal(failures,0);
  console.log('ALL PASS (teacher marks during a lesson: student saves continue; stale teacher page refreshes on 409)');
}finally{await browser.close();preview.close();await closeDatabase();await c.end();f.close();}
