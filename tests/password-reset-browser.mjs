// Teacher password reset in real Chrome against a disposable local PostgreSQL (synthetic accounts only).
// WORKBENCH_LOCAL_TEST_URL=postgres://owner@127.0.0.1:PORT/postgres CHROME_PATH=... NODE_PATH=<playwright-core> node tests/password-reset-browser.mjs
// Covers the visible interaction (inline validation, busy state, single submission, success, failure, expired
// teacher session) and the effect (new password works, old one is rejected, old sessions end, progress,
// activity and offline drafts are untouched) for the permanent, manual temporary and generated modes.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {randomBytes,scryptSync} from 'node:crypto';
import {createRequire} from 'node:module';
import pg from 'pg';
import {closeDatabase} from '../server/postgres.mjs';
import {startPreview} from './preview.mjs';

const uri=new URL(process.env.WORKBENCH_LOCAL_TEST_URL);assert.equal(uri.hostname,'127.0.0.1');
const db='wb_reset_'+randomBytes(6).toString('hex'),marker=randomBytes(16).toString('hex'),role='wb_rt_'+db;
const admin=new pg.Client({connectionString:uri.href});await admin.connect();await admin.query('CREATE DATABASE '+db);await admin.end();
uri.pathname='/'+db;
const c=new pg.Client({connectionString:uri.href});await c.connect();
for(const file of ['001-workbench.sql','002-activity.sql'])await c.query((await fs.readFile(new URL('../db/'+file,import.meta.url),'utf8')).replaceAll('workbench_runtime',role));
await c.query('SET search_path=pg_catalog,workbench');
const loginRole='wb_login_'+db,runtimePass=randomBytes(24).toString('hex');
await c.query('CREATE ROLE '+loginRole+" LOGIN PASSWORD '"+runtimePass+"' IN ROLE "+role);
await c.query('INSERT INTO installation VALUES(true,$1,true)',[marker]);
const preview=await startPreview(),origin=preview.origin,api=origin+'/api/workbench';
const runtime=new URL(uri.href);runtime.username=loginRole;runtime.password=runtimePass;
Object.assign(process.env,{WORKBENCH_STORAGE:'postgres',WORKBENCH_DATABASE_URL:runtime.href,WORKBENCH_STAGING_ID:marker,WORKBENCH_PROOF_SECRET:process.env.GAS_SECRET});
delete process.env.GAS_URL;delete process.env.GAS_SECRET;
const teacherPassword=randomBytes(16).toString('hex')+'Z',salt=randomBytes(16).toString('hex');
process.env.ADMIN_USERNAME='teacher';
process.env.ADMIN_PASSWORD_HASH=['scrypt',32768,8,3,salt,scryptSync(teacherPassword,salt,64,{N:32768,r:8,p:3,maxmem:67108864}).toString('hex')].join('$');
const shots=process.env.SCREENSHOT_DIR;if(shots)await fs.mkdir(shots,{recursive:true});
const {chromium}=createRequire(import.meta.url)('playwright-core');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
const login=async(username,password)=>(await preview.f.api({action:'login',username,password})).status;
// Everything a reset must leave alone: coursework, teacher overlay, weekly attempts and activity records.
const untouched=async id=>JSON.stringify([
  (await c.query('SELECT original,overrides,summary,revision,updated FROM progress WHERE student=$1',[id])).rows,
  (await c.query('SELECT * FROM attempts WHERE student=$1 ORDER BY id',[id])).rows,
  (await c.query('SELECT * FROM activity_slots WHERE student=$1 ORDER BY slot',[id])).rows,
  (await c.query('SELECT * FROM activity_days WHERE student=$1 ORDER BY day',[id])).rows,
  (await c.query('SELECT * FROM activity_completions WHERE student=$1 ORDER BY step',[id])).rows]);
const status=p=>p.locator('#resetStatus');
try{
  const errors=[];
  const classroom=await browser.newContext({viewport:{width:1280,height:900}}),office=await browser.newContext({viewport:{width:360,height:780}});
  const student=await classroom.newPage(),teacher=await office.newPage();
  for(const p of [student,teacher]){p.on('pageerror',e=>errors.push(e.message));await p.route('https://fonts.**',r=>r.abort());}
  const resets=[];teacher.on('request',r=>{if(r.url()===api&&r.postDataJSON()?.action==='teacherReset')resets.push(r.postDataJSON().mode);});

  // A student with saved coursework, a weekly attempt, recorded activity and an unsent offline draft.
  const id='qa_reset_'+randomBytes(3).toString('hex'),first='First password 1';
  await student.goto(origin);await student.click('#switchAuth');
  await student.fill('#username',id);await student.fill('#password',first);await student.fill('#confirmation',first);
  await student.click('#submitAuth');await student.waitForSelector('#home');
  await student.evaluate(()=>location.hash='borders-1');await student.waitForSelector('#ta');
  await student.fill('#ta','/* saved before the reset */');await student.click('#manualSync');
  await student.waitForFunction(()=>document.querySelector('#sync').textContent==='Barcha o‘zgarishlar saqlandi');
  await student.evaluate(()=>fetch('/api/workbench',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action:'weeklySubmit',expectedUser:document.querySelector('#who')?.textContent||'',testId:'week-1',answers:{},attemptId:crypto.randomUUID()})}));
  const now=Date.now(),slot=Math.floor(now/300000)*300000-600000;
  await c.query(`INSERT INTO activity_slots(student,slot,active,coding,reading,quiz,other,idle,away,active_css,checks,checks_ok) VALUES($1,$2,240000,240000,0,0,0,60000,0,240000,2,1)`,[id,new Date(slot)]);
  await classroom.setOffline(true);const draft='/* unsent offline draft '+id+' */';
  await student.fill('#ta',draft);await student.waitForSelector('#pending');
  const before=await untouched(id);

  await teacher.goto(origin+'/admin.html');await teacher.fill('#teacherName','teacher');await teacher.fill('#teacherPass',teacherPassword);
  await teacher.click('#teacherLogin button');await teacher.waitForSelector('#dashboard');
  await teacher.fill('#query',id);await teacher.locator('#cards button').filter({hasText:id}).click();await teacher.waitForSelector('#recovery');
  await teacher.selectOption('#method','permanent');

  // 1. Invalid input: an inline Uzbek message next to the button, focus on the field, no API request.
  await teacher.fill('#temporary','short1');await teacher.fill('#confirmTemporary','short1');
  await teacher.click('#resetSubmit');
  assert.equal(await status(teacher).innerText(),'Parol kamida 8 ta belgidan iborat bo‘lishi kerak.');
  assert.equal(await teacher.evaluate(()=>document.activeElement.id),'temporary');
  if(shots)await teacher.locator('#recovery').screenshot({path:shots+'/reset-short.png'});
  await teacher.fill('#temporary','        ');await teacher.fill('#confirmTemporary','        ');await teacher.click('#resetSubmit');
  assert.equal(await status(teacher).innerText(),'Parol kamida 8 ta belgidan iborat bo‘lishi kerak.');
  await teacher.fill('#temporary','Permanent pass 1');await teacher.fill('#confirmTemporary','Permanent pass 2');await teacher.click('#resetSubmit');
  assert.equal(await status(teacher).innerText(),'Kiritilgan parollar bir-biriga mos emas.');
  assert.equal(await teacher.evaluate(()=>document.activeElement.id),'confirmTemporary');
  await teacher.keyboard.type('x');assert.equal(await status(teacher).isHidden(),true,'editing clears the error');
  assert.deepEqual(resets,[],'invalid input must not reach the API');

  // 2. Server failure: visible error, button usable again, nothing changed.
  await teacher.route(api,async r=>r.request().postDataJSON()?.action==='teacherReset'?r.fulfill({status:503,contentType:'application/json',body:JSON.stringify({message:'Ma’lumotlar bazasi band.'})}):r.fallback());
  await teacher.fill('#confirmTemporary','Permanent pass 1');await teacher.click('#resetSubmit');
  await teacher.waitForFunction(()=>document.querySelector('#resetStatus').dataset.kind==='error');await teacher.waitForTimeout(250);
  assert.match(await status(teacher).innerText(),/^Parolni yangilashda xatolik yuz berdi\. Qayta urinib ko‘ring\. Ma’lumotlar bazasi band\.$/);
  assert.equal(await teacher.locator('#resetSubmit').isEnabled(),true);
  if(shots)await teacher.locator('#recovery').screenshot({path:shots+'/reset-error.png'});
  // Network failure: same, with advice to check the account (the change may have happened).
  await teacher.unroute(api);await teacher.route(api,r=>r.request().postDataJSON()?.action==='teacherReset'?r.abort():r.fallback());
  await teacher.click('#resetSubmit');await teacher.waitForFunction(()=>/Ulanish uzildi/.test(document.querySelector('#resetStatus').textContent));
  assert.equal(await teacher.locator('#resetSubmit').isEnabled(),true);await teacher.unroute(api);
  assert.equal(await untouched(id),before);assert.equal(await login(id,first),200,'failed attempts change nothing');

  // 3. Success: loading state while in flight, one request despite repeated clicks, then a confirmation.
  let release;const held=new Promise(r=>release=r);
  await teacher.route(api,async r=>{if(r.request().postDataJSON()?.action==='teacherReset')await held;await r.fallback();});
  resets.length=0;await teacher.click('#resetSubmit');
  await teacher.waitForFunction(()=>document.querySelector('#resetStatus').textContent==='Parol yangilanmoqda...');
  assert.equal(await teacher.locator('#resetSubmit').isDisabled(),true);assert.equal(await teacher.locator('#resetSubmit').getAttribute('aria-busy'),'true');
  assert.equal(await teacher.locator('#resetSubmit .spin').isVisible(),true);
  await teacher.locator('#resetSubmit').click({force:true}).catch(()=>{});await teacher.evaluate(()=>document.querySelector('#resetForm').requestSubmit());
  if(shots)await teacher.locator('#recovery').screenshot({path:shots+'/reset-busy.png'});
  release();await teacher.waitForSelector('#receipt:not([hidden])');await teacher.unroute(api);
  assert.deepEqual(resets,['permanent'],'exactly one request');
  assert.match(await teacher.locator('#receipt').innerText(),/O‘quvchi paroli muvaffaqiyatli yangilandi\.[\s\S]*Doimiy parol tayinlandi/);
  assert.equal(await teacher.evaluate(()=>document.activeElement.id),'receipt');
  if(shots)await teacher.locator('#recovery').screenshot({path:shots+'/reset-success.png'});
  assert.equal(await login(id,first),401,'old password rejected');
  assert.equal(await login(id,'Permanent pass 1'),200,'new permanent password works');
  assert.equal(await untouched(id),before,'progress, weekly attempts and activity unchanged');

  // The student's earlier session ends; the offline draft survives and syncs after signing in again.
  await classroom.setOffline(false);await student.reload();await student.waitForSelector('#credentials:not([inert])');
  await student.fill('#username',id);await student.fill('#password','Permanent pass 1');await student.click('#submitAuth');
  await student.waitForSelector('#ta');assert.equal(await student.inputValue('#ta'),draft,'offline draft kept');
  await student.waitForFunction(()=>document.querySelector('#sync').textContent==='Barcha o‘zgarishlar saqlandi');
  const synced=await untouched(id);

  // 4. Manual temporary password: must be changed at next sign-in; previous sessions end.
  await teacher.click('#dismiss');await teacher.waitForSelector('#resetForm:not([hidden])');
  assert.equal(await status(teacher).isHidden(),true);
  await teacher.selectOption('#method','manual');await teacher.fill('#temporary','Temporary pass 1');await teacher.fill('#confirmTemporary','Temporary pass 1');
  await teacher.click('#resetSubmit');await teacher.waitForSelector('#receipt:not([hidden])');
  assert.match(await teacher.locator('#receiptText').innerText(),/Amal qilish muddati/);
  assert.equal(await login(id,'Permanent pass 1'),401);assert.equal(await login(id,'Temporary pass 1'),200);
  const read=await student.evaluate(()=>fetch('/api/workbench',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'getProgress'})}).then(r=>r.status));
  assert.equal(read,401,'the student session from before the reset is invalid');
  await student.reload();await student.waitForSelector('#credentials:not([inert])');
  await student.fill('#username',id);await student.fill('#password','Temporary pass 1');await student.click('#submitAuth');
  await student.waitForSelector('#passwordDialog[open]');

  // 5. Generated password: shown once in the receipt.
  await teacher.click('#dismiss');await teacher.waitForSelector('#resetForm:not([hidden])');
  await teacher.selectOption('#method','auto');await teacher.click('#resetSubmit');await teacher.waitForSelector('#receipt:not([hidden])');
  const generated=await teacher.locator('#issued').innerText();assert.ok(generated.length>=20);
  assert.equal(await login(id,'Temporary pass 1'),401);assert.equal(await login(id,generated),200);
  assert.equal(await untouched(id),synced,'resets never touch coursework or activity');
  assert.equal(await teacher.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no overflow at 360 px');

  // 6. Expired teacher session: the dashboard closes with a clear message.
  await teacher.click('#dismiss');await teacher.waitForSelector('#resetForm:not([hidden])');
  await teacher.route(api,async r=>r.request().postDataJSON()?.action==='teacherReset'?r.fulfill({status:401,contentType:'application/json',body:JSON.stringify({message:'O‘qituvchi seansi tugagan. Qayta kiring.'})}):r.fallback());
  await teacher.selectOption('#method','auto');await teacher.click('#resetSubmit');
  await teacher.waitForSelector('#teacherLogin:not([hidden])');
  assert.equal(await teacher.locator('#notice').innerText(),'Seansingiz tugagan. Qayta tizimga kiring.');
  assert.equal(await teacher.locator('#dashboard').isHidden(),true);
  assert.deepEqual(errors,[]);
  console.log('PASS password reset: inline validation (short, blank, mismatch) sends no request; failure and network errors are shown with the button restored; busy state sends one request; success confirmed; permanent, manual temporary and generated modes: new password works, old rejected, old sessions end; progress, weekly attempts, activity and offline draft unchanged; expired teacher session handled; 360 px.');
}finally{await browser.close();preview.close();await closeDatabase();await c.end();
  const a=new pg.Client({connectionString:process.env.WORKBENCH_LOCAL_TEST_URL});await a.connect();
  await a.query('DROP DATABASE IF EXISTS '+db+' WITH (FORCE)').catch(()=>{});await a.query('DROP ROLE IF EXISTS wb_login_'+db).catch(()=>{});await a.query('DROP ROLE IF EXISTS '+role).catch(()=>{});await a.end();}
