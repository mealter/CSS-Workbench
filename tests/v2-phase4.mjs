// Phase 4 (weekly tests) of the React interface: public/weekly.js runs unchanged inside React-owned containers.
// Checks the home cards, a full attempt (answers, local draft, reload, navigation, submit), the update guard while a
// test is open, unknown test ids, the weekly leaderboard, and that both interfaces show the same results. Local stack.
//   WORKBENCH_LOCAL_TEST_URL=postgres://postgres@127.0.0.1:PORT/postgres NODE_PATH=... CHROME_PATH=... node tests/v2-phase4.mjs
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {randomBytes} from 'node:crypto';
import {startStack} from './v2-stack.mjs';
const {chromium}=createRequire(import.meta.url)('playwright-core');

const stack=await startStack();
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
const pass='synthetic-'+randomBytes(6).toString('hex');
let failed=0,n=0;
const errors=[];
const newUser=async()=>{const user='qa_p4_'+randomBytes(3).toString('hex');const r=await stack.call({action:'register',username:user,password:pass,confirmation:pass},{ip:'10.14.0.'+(++n)});assert.equal(r.status,200);return user;};
const saved=p=>p.waitForFunction(()=>document.querySelector('#sync').textContent==='Barcha o‘zgarishlar saqlandi'&&document.querySelector('#pending').hidden,null,{timeout:20000});
async function session(user,path){
  const ctx=await browser.newContext({viewport:{width:1366,height:900},serviceWorkers:'block'});
  const p=await ctx.newPage();p.on('pageerror',e=>errors.push(path+': '+e.message));p.on('dialog',d=>d.accept());
  await p.goto(stack.origin+path);await p.fill('#username',user);await p.fill('#password',pass);await p.click('#submitAuth');
  await p.waitForFunction(()=>!document.querySelector('#app').hidden);await saved(p);
  return {ctx,p};
}
const latest=p=>p.waitForFunction(()=>{const e=document.querySelector('[data-weekly="week-1"] .weekly-latest');return e&&!/yuklanmoqda|Natija yuklan/i.test(e.textContent)&&e.textContent;},null,{timeout:20000}).then(h=>h.jsonValue());
const header=p=>p.$eval('.weekly-wrap > p',e=>e.textContent);
async function check(name,fn){
  const started=Date.now();
  try{const detail=await fn();console.log(JSON.stringify({check:name,result:'PASS',ms:Date.now()-started,...detail}));}
  catch(e){failed++;console.log(JSON.stringify({check:name,result:'FAIL',ms:Date.now()-started,error:e.message.split('\n')[0]}));}
}

const user=await newUser();
let v,c;
await check('home shows the weekly test card and leaderboard links, with the same latest result as classic',async()=>{
  v=await session(user,'/');c=await session(user,'/classic/');
  const a=await latest(v.p),b=await latest(c.p);assert.equal(a,b);assert.equal(a,'Hali topshirilmagan');
  assert.equal(await v.p.locator('a[href="#leaderboard"]').count()>=1,true);
  assert.equal(await v.p.locator('a[href="/leaderboard.html"]').count()>=1,true);
  return {latest:a};
});

await check('an attempt: answers are kept as a local draft, survive a reload and block the update reload while open',async()=>{
  await v.p.click('[data-weekly="week-1"] button');await v.p.waitForSelector('.weekly-question');
  assert.equal(new URL(v.p.url()).hash,'#weekly/week-1');
  assert.deepEqual(await v.p.evaluate(()=>window.wbV2Debug.context()),{view:'weekly',course:null,lesson:'weekly/week-1'});
  for(let i=0;i<3;i++){await v.p.check('input[name="weekly-answer"] >> nth=0');await v.p.click('[data-next]');}
  assert.match(await header(v.p),/Javob berilgan savollar: 3 \//);
  const draftKeys=await v.p.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('cssworkbench.weekly.')));
  assert.equal(draftKeys.length,1);
  const g=await v.p.evaluate(async()=>({open:wbUpdateGuard.weeklyOpen(),unsaved:wbUpdateGuard.unsaved(),flush:await wbUpdateGuard.flush(),text:wbUpdateGuard.blockedText()}));
  assert.deepEqual(g,{open:true,unsaved:true,flush:false,text:'Avval haftalik testni yakunlang, keyin yangilang. Javoblaringiz qurilmada saqlanib turibdi.'});
  await v.p.reload();await v.p.waitForSelector('.weekly-question');
  assert.match(await header(v.p),/Savol 4 \/ \d+ · Javob berilgan savollar: 3 \//,'draft restored after reload');
  await v.p.evaluate(()=>{location.hash='home';});await v.p.waitForSelector('[data-weekly="week-1"]');
  assert.equal(await v.p.evaluate(()=>wbUpdateGuard.weeklyOpen()),false,'not blocking outside the test');
  await v.p.evaluate(()=>{location.hash='weekly/week-1';});await v.p.waitForSelector('.weekly-question');
  assert.match(await header(v.p),/Javob berilgan savollar: 3 \//,'draft kept after leaving and returning');
  return {draftKeys};
});

await check('the same draft opens in the classic page (same device)',async()=>{
  // Drafts live in this browser's localStorage, so the classic page opens in the same profile as the /v2/ tab.
  const q=await v.ctx.newPage();q.on('pageerror',e=>errors.push('classic: '+e.message));await q.goto(stack.origin+'/classic/#weekly/week-1');await q.waitForSelector('.weekly-question');
  const h=await header(q);await q.close();
  assert.match(h,/Javob berilgan savollar: 3 \//);
  return {header:h};
});

await check('submitting saves the attempt on the server, clears the draft and shows the result; classic shows the same latest result',async()=>{
  await v.p.click('[data-submit]');await v.p.waitForSelector('text=Test yakunlandi',{timeout:20000});
  const rows=(await stack.sql('SELECT count(*)::int n FROM attempts WHERE student=$1',[user])).rows[0].n;assert.equal(rows,1);
  assert.equal(await v.p.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('cssworkbench.weekly.')).length),0);
  assert.equal(await v.p.evaluate(()=>wbUpdateGuard.weeklyOpen()),false);
  await v.p.evaluate(()=>{location.hash='home';});const a=await latest(v.p);
  await c.p.reload();await c.p.waitForFunction(()=>!document.querySelector('#app').hidden);const b=await latest(c.p);
  assert.equal(a,b);assert.match(a,/^So‘nggi natija: \d+\/\d+ · \d+%$/);
  return {latest:a};
});

await check('weekly leaderboard: same table in both interfaces, own row marked',async()=>{
  await v.p.evaluate(()=>{location.hash='leaderboard';});await c.p.evaluate(()=>{location.hash='leaderboard';});
  const table=p=>p.waitForSelector('.leader-table tbody tr',{timeout:20000}).then(()=>p.$eval('.leader-table',t=>t.innerText));
  const a=await table(v.p),b=await table(c.p);assert.equal(a,b);assert.ok(a.includes(user));
  assert.equal(await v.p.locator('.leader-mine').count(),1);
  return {rows:a.split('\n').length};
});

await check('unknown weekly test ids show the home screen, like the classic route',async()=>{
  await v.p.evaluate(()=>{location.hash='weekly/no-such-test';});await v.p.waitForTimeout(300);
  assert.equal(await v.p.locator('.weekly-question').count(),0);
  assert.deepEqual(await v.p.evaluate(()=>window.wbV2Debug.context()),{view:'home',course:null,lesson:null});
  return {};
});

await v?.ctx.close();await c?.ctx.close();
await check('no page errors',async()=>{assert.deepEqual(errors,[]);return {};});
await browser.close();await stack.close();
if(failed){console.log(failed+' check(s) FAILED');process.exit(1);}
