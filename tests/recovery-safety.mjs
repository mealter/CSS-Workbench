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
// Safety of automatic clash resolution (owner checklist): merge, nothing discarded, both versions recoverable,
// successive clashes, per-lesson restore, persistence (reload, browser restart, logout/login), account isolation,
// no regression of confirmed progress, and clear labelling of browser-only copies.
const os=await import('node:os');const path=await import('node:path');
const studentPass=randomBytes(12).toString('hex'),user='qa_safety',other='qa_safety_other';
const solutions=JSON.parse(await fs.readFile(new URL('./reference-solutions.json',import.meta.url),'utf8'));
const {startPreview}=await import('./preview.mjs');
const {chromium}=createRequire(import.meta.url)('playwright-core');
const preview=await startPreview(),origin=preview.origin,api=origin+'/api/workbench';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
const dir=await fs.mkdtemp(path.join(os.tmpdir(),'wb-school-profile-'));
const stored=async(u=user)=>(await c.query('SELECT original FROM progress WHERE student=$1',[u])).rows[0].original;
const note=s=>console.log('PASS '+s);
let school;
const launchSchool=async()=>{school=await chromium.launchPersistentContext(dir,{headless:true,executablePath:process.env.CHROME_PATH,serviceWorkers:'block',viewport:{width:1280,height:900}});
  await school.route(api,r=>r.continue({headers:{...r.request().headers(),'x-workbench-staging':marker}}));};
const wire=p=>{p.on('dialog',d=>d.accept());p.on('pageerror',e=>{failures++;console.error('pageerror',e.message);});return p;};
const open=async ctx=>{const p=wire(await ctx.newPage());await p.goto(origin);await p.waitForFunction(()=>!document.querySelector('#app').hidden||!document.querySelector('#auth').hidden);return p;};
const login=async(p,u,reg)=>{if(reg)await p.click('#switchAuth');await p.fill('#username',u);await p.fill('#password',studentPass);if(reg)await p.fill('#confirmation',studentPass);await p.click('#submitAuth');await p.waitForFunction(()=>!document.querySelector('#app').hidden,null,{timeout:20000});};
const logout=async p=>{await Promise.all([p.waitForEvent('load'),p.click('#logout')]);await p.waitForFunction(()=>!document.querySelector('#auth').hidden);};
const lessonKeys=['syntax/first-rule','syntax/fill-values','syntax/punctuation','syntax/colon'];
const lesson=async(p,n)=>{await p.evaluate(k=>{const [t,id]=k.split('/'),T=TOPICS.find(x=>x.id===t);location.hash=t+'-'+(T.steps.findIndex(s=>s.id===id)+1);},lessonKeys[n-1]);await p.waitForSelector('#ta');await p.waitForTimeout(300);};
const saved=p=>p.waitForFunction(()=>document.querySelector('#sync').textContent==='Barcha o‘zgarishlar saqlandi'&&document.querySelector('#pending').hidden,null,{timeout:20000});
const buttons=p=>p.locator('#recoveredList button').allTextContents();
const offlineEdit=async(n,text)=>{const p=await open(school);await lesson(p,n);await school.setOffline(true);await p.fill('#ta',text);await p.waitForTimeout(400);await p.close({runBeforeUnload:false});await school.setOffline(false);};
try{
  await launchSchool();
  const homeCtx=await browser.newContext({serviceWorkers:'block'});await homeCtx.route(api,r=>r.continue({headers:{...r.request().headers(),'x-workbench-staging':marker}}));
  let s=await open(school);await login(s,user,true);
  await lesson(s,1);await s.fill('#ta','/* base 1 */');await saved(s);await lesson(s,2);await s.fill('#ta','/* base 2 */');await saved(s);await s.close();
  // Clash 1: school (offline) changes lessons 1 and 3; home changes lessons 1 and 4 and completes lesson 1.
  { const p=await open(school);await lesson(p,1);await school.setOffline(true);await p.fill('#ta','/* school v1 */');await lesson(p,3);await p.fill('#ta','/* school only 3 */');await p.waitForTimeout(400);await p.close({runBeforeUnload:false});await school.setOffline(false);}
  let h=wire(await homeCtx.newPage());await h.goto(origin);await login(h,user,false);
  await lesson(h,1);await h.fill('#ta',solutions[lessonKeys[0]]);await h.click('#checkBtn');await saved(h);
  await lesson(h,4);await h.fill('#ta','/* home only 4 */');
  for(let i=0;i<100&&(await stored()).code[lessonKeys[3]]!=='/* home only 4 */';i++)await h.waitForTimeout(200);await saved(h);
  assert.equal((await stored()).done[lessonKeys[0]],true,'home completion confirmed by the server');
  s=await open(school);await saved(s);
  let o=await stored();
  assert.equal(o.code[lessonKeys[0]],solutions[lessonKeys[0]],'confirmed server code stays active');assert.equal(o.done[lessonKeys[0]],true);
  assert.equal(o.code[lessonKeys[2]],'/* school only 3 */');assert.equal(o.code[lessonKeys[3]],'/* home only 4 */');assert.equal(o.code[lessonKeys[1]],'/* base 2 */');
  note('1. non-conflicting changes from both computers merged; 8. confirmed server code and completion did not regress');
  let b=await buttons(s);
  assert.equal(b.length,1);assert.match(b[0],/shu qurilmadagi nusxa/);
  assert.match(await s.locator('#recoveredText').textContent(),/serverda saqlangan nusxa.*faqat shu brauzerda saqlangan/);
  note('2./3. the school version was not discarded: kept and offered; 9. labels: "serverda saqlangan" vs "faqat shu brauzerda saqlangan" / "shu qurilmadagi nusxa"');
  await s.close();
  // Clash 2 on the same lesson.
  await offlineEdit(1,'/* school v2 */');
  await lesson(h,1);await h.fill('#ta',solutions[lessonKeys[0]]+'/* home v2 */');
  for(let i=0;i<100&&!/home v2/.test((await stored()).code[lessonKeys[0]]);i++)await h.waitForTimeout(200);await saved(h);
  s=await open(school);await saved(s);
  await s.waitForFunction(()=>document.querySelectorAll('#recoveredList button').length===2,null,{timeout:20000});await saved(s);
  const copies=async()=>JSON.parse(await s.evaluate(u=>localStorage.getItem('cssworkbench.'+u+'.device-copy')||localStorage.getItem(Object.keys(localStorage).find(k=>k.endsWith(u+'.device-copy'))),user)).other[lessonKeys[0]].map(v=>v.code);
  assert.deepEqual(await copies(),['/* school v2 */','/* school v1 */']);assert.equal((await buttons(s)).length,2);
  assert.match((await stored()).code[lessonKeys[0]],/home v2/);
  note('4. successive clashes keep earlier recovery copies (v2 and v1 both kept)');
  // Persistence: reload, browser restart, logout + login.
  await s.reload();await saved(s);assert.equal((await buttons(s)).length,2);
  await s.close();await school.close();await launchSchool();s=await open(school);await saved(s);assert.equal((await buttons(s)).length,2);
  await logout(s);await login(s,user,false);await saved(s);assert.equal((await buttons(s)).length,2);
  note('6. recovery copies survive reload, browser restart, logout and re-login');
  // Isolation: another student on the same browser sees nothing; the first student's copies are untouched.
  await logout(s);await login(s,other,true);await s.waitForTimeout(1500);
  assert.equal(await s.locator('#recovered').isHidden(),true);
  assert.equal(await s.evaluate(()=>Object.keys(localStorage).filter(k=>k.endsWith('.device-copy')).length),1);
  assert.equal(await s.evaluate(u=>Object.keys(localStorage).some(k=>k.includes(u+'.device-copy')),other),false);
  await logout(s);await login(s,user,false);await saved(s);assert.equal((await buttons(s)).length,2);
  note('7. copies are per account: another student on the same browser sees none, and the first student\'s copies remain');
  // Restore one lesson: only that lesson changes; the completion stays; the replaced server version is kept.
  const before=await stored();
  await s.locator('#recoveredList button',{hasText:'Qoidaning'}).first().waitFor().catch(()=>{});
  const target=s.locator('#recoveredList button[data-key="'+lessonKeys[0]+'"][data-index="1"]');await target.click();await saved(s);
  o=await stored();
  assert.equal(o.code[lessonKeys[0]],'/* school v1 */');assert.equal(o.done[lessonKeys[0]],true,'completion kept after restore');
  for(const k of lessonKeys.slice(1))assert.equal(o.code[k],before.code[k],'unrelated lesson unchanged: '+k);
  assert.deepEqual(Object.keys(o.done).sort(),Object.keys(before.done).sort());
  b=await buttons(s);assert.ok(b.some(t=>/avvalgi server nusxasi/.test(t)),'replaced server version offered');assert.equal(b.length,2);
  assert.deepEqual(await copies(),[solutions[lessonKeys[0]]+'/* home v2 */','/* school v2 */']);
  note('5. restoring one lesson changes only that lesson; completion kept; replaced server version kept and labelled');
  if(process.env.SCREENSHOT_DIR)await s.screenshot({path:process.env.SCREENSHOT_DIR+'/recovery-notice.png',clip:{x:0,y:0,width:1280,height:260}});
  // Swap back to the server version: nothing was lost.
  await s.locator('#recoveredList button[data-key="'+lessonKeys[0]+'"][data-index="0"]').click();await saved(s);
  assert.match((await stored()).code[lessonKeys[0]],/home v2/);
  note('3. both versions remain recoverable (swapped back to the server version)');
  if(process.env.SCREENSHOT_DIR)await s.locator('header').screenshot({path:process.env.SCREENSHOT_DIR+'/recovery-notice.png'});
  assert.equal(failures,0,'page errors');
  console.log('ALL PASS (recovery safety: 9 conditions)');
}finally{await school?.close().catch(()=>{});await browser.close();preview.close();await closeDatabase();await c.end();f.close();await fs.rm(dir,{recursive:true,force:true}).catch(()=>{});}
