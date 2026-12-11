// Activity analytics in real Chrome against a disposable local PostgreSQL (synthetic accounts only).
// WORKBENCH_LOCAL_TEST_URL=postgres://owner@127.0.0.1:PORT/postgres CHROME_PATH=... NODE_PATH=<playwright-core> node tests/activity-browser.mjs
// Time is driven with Playwright's fake clock (Date, timers and performance.now). The in-process server's clock
// follows the pages: after a page's clock runs or fast-forwards, the server's Date is moved forward to the page's
// monotonic time, as if that time had really passed. Wall-clock changes on a page (setSystemTime) are not followed.
// Focus and visibility changes (other tab, other application, minimized window) are delivered to the page as the
// browser would deliver them: visibilityState/hasFocus plus visibilitychange/blur/focus events.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {randomBytes,scryptSync} from 'node:crypto';
import {createRequire} from 'node:module';
import pg from 'pg';
import {closeDatabase} from '../server/postgres.mjs';
import {startPreview} from './preview.mjs';

const RealDate=Date;let offset=0;
globalThis.Date=class extends RealDate{constructor(...a){a.length?super(...a):super(RealDate.now()+offset);}static now(){return RealDate.now()+offset;}};
// page → server time: base server time + the page's elapsed performance.now()
async function follow(p){
  const perf=await p.evaluate(()=>performance.now()).catch(()=>null);if(perf===null)return;
  const target=p.serverBase+perf-p.perfBase;if(target>Date.now())offset+=target-Date.now();
}
async function tracked(p){
  [p.perfBase,p.clockBase]=await p.evaluate(()=>[performance.now(),Date.now()]);p.serverBase=Date.now();
  // Each report moves the server to the moment it was sent on the page (a report can leave mid-runFor).
  await p.route(api,async route=>{
    const b=route.request().postDataJSON();
    if(b?.action==='activityReport'){const target=p.serverBase+b.sentAt-p.clockBase;if(target>Date.now())offset+=target-Date.now();}
    await route.fallback();
  });
  for(const m of ['runFor','fastForward']){const f=p.clock[m].bind(p.clock);p.clock[m]=async(...a)=>{const r=await f(...a);await follow(p);return r;};}
  return p;
}

const uri=new URL(process.env.WORKBENCH_LOCAL_TEST_URL);assert.equal(uri.hostname,'127.0.0.1');
const db='wb_actbrowser_'+randomBytes(6).toString('hex'),marker=randomBytes(16).toString('hex'),role='wb_rt_'+db;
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
const pass=randomBytes(12).toString('hex');
const shots=process.env.SCREENSHOT_DIR;if(shots)await fs.mkdir(shots,{recursive:true});
const register=async name=>{const r=await preview.f.api({action:'register',username:name,password:pass,confirmation:pass});assert.equal(r.status,200);};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const results=[];const note=line=>{results.push(line);console.log(line);};
const {chromium}=createRequire(import.meta.url)('playwright-core');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
let errors=0;
const totals=async name=>{const r=(await c.query(`SELECT coalesce(sum(active),0)::int a,coalesce(sum(coding),0)::int c,coalesce(sum(reading),0)::int r,coalesce(sum(quiz),0)::int q,
  coalesce(sum(other),0)::int o,coalesce(sum(idle),0)::int i,coalesce(sum(away),0)::int w,coalesce(sum(checks),0)::int v,coalesce(sum(checks_ok),0)::int p,max(slot) last FROM activity_slots WHERE student=$1`,[name])).rows[0];
  return {...Object.fromEntries(Object.entries(r).filter(([k])=>k!=='last').map(([k,v])=>[k,['v','p'].includes(k)?v:Math.round(v/1000)])),last:r.last};};
const near=(actual,expected,tolerance,label)=>assert.ok(Math.abs(actual-expected)<=tolerance,label+': '+actual+' s, expected '+expected+' ± '+tolerance);

async function dump(p,name){
  if(!process.env.DEBUG_ACT)return;
  console.log(p.reports.map((r,n)=>n+' '+r.state+' '+(p.statuses[n]||'')+' '+r.sentAt%3600000/1000+' | '+r.batches.flatMap(b=>b.slots.map(x=>x[0]%3600000/1000+':'+[x[1],x[6],x[7]].map(v=>v/1000).join('/'))).join(' ')).join(String.fromCharCode(10)));
  console.log((await c.query("SELECT extract(epoch from slot)::bigint%3600 s,active/1000 a,idle/1000 i,away/1000 w FROM activity_slots WHERE student=$1 ORDER BY slot",[name])).rows.map(r=>r.s+':'+r.a+'/'+r.i+'/'+r.w).join(' '));
}
async function context(){
  const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:1280,height:860}});
  await ctx.clock.install({time:Date.now()});
  return ctx;
}
// One student page with its own fake clock. Counts activity requests; waits 2.1 s (real) after each so the
// server's per-page 2 s limit never refuses a report because test time runs faster than real time.
async function student(ctx,name,{login=true}={}){
  const p=await ctx.newPage();
  p.on('pageerror',e=>{errors++;console.error('pageerror',e.message);});
  p.reports=[];p.statuses=[];p.actions={};
  p.on('request',r=>{if(r.url()===api){const a=r.postDataJSON()?.action||'?';p.actions[a]=(p.actions[a]||0)+1;}});
  p.on('request',r=>{if(r.url()===api&&r.postDataJSON()?.action==='activityReport')p.reports.push(r.postDataJSON());});
  p.on('response',async r=>{if(r.url()===api&&r.request().postDataJSON()?.action==='activityReport'){p.statuses.push(r.status());if(process.env.DEBUG_ACT)console.log('resp',r.request().postDataJSON().sentAt%3600000/1000,r.status(),await r.text().catch(e=>e.message));}});
  p.on('requestfailed',r=>{if(process.env.DEBUG_ACT&&r.url()===api)console.log('failed',r.postDataJSON()?.sentAt%3600000/1000,r.failure()?.errorText);});
  await p.clock.pauseAt(Date.now()+500);
  await p.goto(origin);await tracked(p);
  if(login){
    await p.fill('#username',name);await p.fill('#password',pass);await p.click('#submitAuth');
    await p.waitForFunction(()=>!document.querySelector('#app').hidden);
    p.loginPerf=await p.evaluate(()=>performance.now());
    await settle(p);
  }
  return p;
}
async function settle(p){
  for(let i=0;i<50;i++){
    const d=await p.evaluate(()=>window.workbenchActivityDebug?.()).catch(()=>null);
    if(!d||d.stopped||d.queued===0)break;await sleep(100);
  }
  await sleep(2100);
}
async function run(p,ms,{every=0,action,step=5000}={}){
  // The page's 30 s request timeout runs on the fake clock: keep each burst shorter so in-flight requests finish.
  step=Math.min(step,20000);
  for(let t=0;t<ms;t+=step){
    const before=p.reports.length;
    await p.clock.runFor(Math.min(step,ms-t));
    if(every&&action&&(t+step)%every===0)await action();
    if(p.reports.length>before)await settle(p);
  }
}
const lesson=async(p,{quiz=false}={})=>{
  await p.evaluate(q=>{const T=window.TOPICS[0],steps=T.sections.flatMap(s=>s.steps),i=steps.findIndex(s=>q?!!s.questions:!s.questions);location.hash=T.id+'-'+(i+1);},quiz);
  await p.clock.runFor(100);
};
const type=p=>async()=>{await p.focus('#ta');await p.keyboard.type('a');};
// The wheel's scroll event arrives asynchronously: give it a moment so it is not delivered during the next fake-clock burst.
const scroll=p=>async()=>{await p.mouse.move(600,500);await p.mouse.wheel(0,120);await sleep(250);};
async function presence(p,{visible,focused}){
  await p.evaluate(([v,f])=>{
    Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>v?'visible':'hidden'});
    Object.defineProperty(document,'hidden',{configurable:true,get:()=>!v});
    document.hasFocus=()=>f;
    document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event(f?'focus':'blur'));
  },[visible,focused]);
  await p.clock.runFor(10);
}
// Best-effort page-leave flush, as the browser fires it; retried until the page's queue is empty.
async function flush(p){
  for(let i=0;i<10;i++){
    const response=p.waitForResponse(r=>r.url()===api&&r.request().postDataJSON()?.action==='activityReport',{timeout:15000});
    await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false})));
    const r=await response;await sleep(2100);
    if(r.status()===200&&(await p.evaluate(()=>window.workbenchActivityDebug().queued))===0)return;
  }
  throw Error('flush did not complete');
}
try{
  // 1. Ten minutes of active coding.
  await register('qa_coder');
  let ctx=await context(),p=await student(ctx,'qa_coder');
  assert.equal(await p.locator('#activityNotice').isVisible(),true,'privacy notice shown on first login');
  assert.match(await p.locator('#activityNotice').innerText(),/Faollik qayd etiladi\./);
  await p.click('#activityOk');assert.equal(await p.locator('#activityNotice').isVisible(),false);
  if(shots){await p.click('#activityInfo');await p.locator('header.topbar').screenshot({path:shots+'/student-privacy-notice.png'});await p.click('#activityOk');}
  await lesson(p);
  await type(p)();
  await run(p,600000,{every:20000,action:type(p)});
  // Two validations: one failing, one after another edit.
  await p.click('#checkBtn');await type(p)();await p.click('#checkBtn');
  await flush(p);
  let t=await totals('qa_coder');
  near(t.a,600,15,'active');near(t.c,600,20,'coding');assert.ok(t.c<=t.a);assert.equal(t.i+t.w,0);assert.equal(t.v,2);
  const perHour=p.reports.length*6;
  note('PASS 10 min coding: active '+t.a+' s, coding '+t.c+' s, idle/away 0, 2 validations recorded; '+p.reports.length+' activity requests in 10 min (≈'+perHour+'/h).');
  await ctx.close();

  // 1b. Usage over one hour: 30 min coding, 20 min reading, 10 min untouched. Every API request is counted.
  await register('qa_hour');ctx=await context();p=await student(ctx,'qa_hour');
  p.actions={};const hourStart=p.reports.length;
  await lesson(p);await type(p)();
  const preRun=Math.round((await p.evaluate(()=>performance.now())-p.loginPerf)/1000);  // tracked page time before the hour starts
  await run(p,1800000,{every:30000,action:type(p),step:10000});
  await run(p,1200000,{every:60000,action:scroll(p),step:20000});
  await run(p,600000,{step:20000});
  await flush(p);t=await totals('qa_hour');
  const hourReports=p.reports.length-hourStart;
  near(t.a,3000+120+preRun,15,'hour: active (incl. '+preRun+' s before the first step)');near(t.c,1800+45,30,'hour: coding (45 s window after the last edit)');near(t.i,480,30,'hour: idle');
  assert.ok(hourReports<=15,'analytics uploads in one hour: '+hourReports);
  const hourActions=JSON.stringify(p.actions);
  note('PASS 1 h usage: '+t.a+' s active ('+t.c+' s coding), '+t.i+' s idle measured exactly; '+hourReports+' analytics uploads in the hour; all requests by action: '+hourActions+'.');
  await ctx.close();

  // 2. Reading without typing; then no interaction at all (thinking time, then idle).
  await register('qa_reader');ctx=await context();p=await student(ctx,'qa_reader');
  await lesson(p);await run(p,600000,{every:60000,action:scroll(p)});
  await flush(p);t=await totals('qa_reader');
  near(t.a,600,15,'reading active');assert.equal(t.c,0,'no coding without editor changes');near(t.r,600,15,'reading');
  await run(p,900000);await flush(p);
  const t2=await totals('qa_reader');near(t2.a-t.a,120,10,'active after the last scroll');near(t2.i-t.i,780,15,'idle');
  note('PASS reading: 10 min scrolling = '+t.a+' s active reading, 0 coding; 15 min untouched = '+(t2.a-t.a)+' s active (thinking allowance) + '+(t2.i-t.i)+' s idle.');

  // 3. Switching tabs, switching applications, minimizing: brief vs sustained.
  const base=await totals('qa_reader');
  await p.mouse.wheel(0,100);
  await presence(p,{visible:false,focused:false});await run(p,4000,{step:1000});await presence(p,{visible:true,focused:true});   // quick tab switch
  await run(p,60000,{every:20000,action:scroll(p)});
  await presence(p,{visible:true,focused:false});await run(p,300000);await presence(p,{visible:true,focused:true});              // other application
  await run(p,30000,{every:10000,action:scroll(p)});
  await presence(p,{visible:false,focused:false});await run(p,300000,{step:60000});await presence(p,{visible:true,focused:true}); // minimized
  await run(p,30000,{every:10000,action:scroll(p)});
  await flush(p);t=await totals('qa_reader');await dump(p,'qa_reader');
  near(t.w-base.w,600-16,10,'away (two sustained absences minus 8 s grace each)');
  near(t.a-base.a,4+60+30+30+16,12,'active incl. the brief switch');
  note('PASS focus: 4 s tab switch = no away; 5 min other application + 5 min minimized = '+(t.w-base.w)+' s away (8 s grace each).');
  await ctx.close();

  // 4. Tab left open overnight (hidden) and screen left on overnight (visible, untouched).
  await register('qa_night');ctx=await context();p=await student(ctx,'qa_night');
  await lesson(p);await run(p,30000,{every:10000,action:scroll(p)});
  await presence(p,{visible:false,focused:false});
  const before=p.reports.length;
  await run(p,10*3600000,{step:60000});
  const overnightRequests=p.reports.length-before;
  await presence(p,{visible:true,focused:true});await flush(p);
  t=await totals('qa_night');
  await dump(p,'qa_night');
  near(t.w,1800-8,15,'away capped at 30 min');assert.ok(t.a<=60,'active '+t.a);
  assert.ok(overnightRequests<=9,'requests while hidden overnight: '+overnightRequests);
  note('PASS overnight hidden tab: 10 h hidden → '+t.w+' s away (capped at 30 min), then silent; '+overnightRequests+' requests overnight.');
  const awake=await totals('qa_night');
  await run(p,8*3600000,{step:60000});await flush(p);t=await totals('qa_night');
  near(t.a-awake.a,120,15,'visible idle overnight: active');near(t.i-awake.i,1800,15,'visible idle overnight: idle capped');
  note('PASS screen left on overnight: 8 h untouched → '+(t.a-awake.a)+' s active + '+(t.i-awake.i)+' s idle, then paused.');

  // 5. Sleep and wake; browser clock changed.
  const sleepBase=await totals('qa_night');
  await p.mouse.wheel(0,100);await run(p,30000,{every:10000,action:scroll(p)});
  await p.clock.fastForward(2*3600000); // the computer slept for two hours
  await p.mouse.wheel(0,100);await run(p,30000,{every:10000,action:scroll(p)});
  await p.clock.setSystemTime(Date.now()+5*3600000); // the student moves the clock forward 5 hours
  await run(p,60000,{every:10000,action:scroll(p)});
  await p.clock.setSystemTime(Date.now()-3*86400000); // …and back three days
  await run(p,60000,{every:10000,action:scroll(p)});
  await flush(p);t=await totals('qa_night');
  near(t.a-sleepBase.a,180,20,'sleep gap and clock changes not counted');
  assert.ok(new Date(t.last)<=new Date(),'no slot in the future');
  const oldest=(await c.query("SELECT min(slot) m FROM activity_slots WHERE student='qa_night'")).rows[0].m;
  assert.ok(Date.now()-new Date(oldest)<48*3600000,'no slot moved days back');
  note('PASS sleep/clock: 2 h sleep not counted; wall clock +5 h and −3 days changed nothing (monotonic time, server attribution); total +'+(t.a-sleepBase.a)+' s.');
  await ctx.close();

  // 6. Crash, then reopen: unsent activity survives in the browser and is uploaded once.
  await register('qa_crash');ctx=await context();p=await student(ctx,'qa_crash');
  await lesson(p);await settle(p);
  await p.route(api,route=>route.request().postDataJSON()?.action==='activityReport'?route.abort():route.continue());
  await run(p,180000,{every:20000,action:type(p)});
  await p.clock.runFor(20000);
  const saved=await p.evaluate(()=>Object.keys(localStorage).filter(k=>k.includes('.activity.')).length);
  assert.ok(saved>=1,'activity persisted locally');
  await p.close({runBeforeUnload:false});
  const lost=await totals('qa_crash');
  p=await student(ctx,'qa_crash',{login:false});await p.waitForFunction(()=>!document.querySelector('#app').hidden);await settle(p);
  await flush(p);t=await totals('qa_crash');
  // 3 min of typing + 20 s before the close + the new page's few seconds; a double upload would be ≈ 400 s.
  assert.ok(t.a-lost.a>=180&&t.a-lost.a<=230,'recovered activity once: '+(t.a-lost.a));near(t.c,180,25,'coding recovered once');
  await p.clock.runFor(10000);await flush(p);
  assert.ok((await totals('qa_crash')).a-t.a<=12,'no double count after recovery (only the next 10 s added)');
  note('PASS crash/reopen: 3 min recorded while uploads failed, page closed; reopening uploaded it once ('+t.c+' s coding).');

  // 7. Offline work and reconnection; analytics failure never blocks coursework.
  await lesson(p);
  await ctx.setOffline(true);
  const offBase=await totals('qa_crash');
  await run(p,240000,{every:20000,action:type(p)});
  assert.equal(await p.locator('#sync').innerText(),'Internet aloqasi mavjud emas');
  await ctx.setOffline(false);await p.evaluate(()=>window.dispatchEvent(new Event('online')));
  await p.clock.runFor(5000);await settle(p);
  await p.waitForFunction(()=>document.querySelector('#sync').textContent==='Barcha o‘zgarishlar saqlandi',null,{timeout:20000});
  await flush(p);t=await totals('qa_crash');near(t.c-offBase.c,240,25,'offline coding uploaded after reconnect');
  await p.route(api,route=>route.request().postDataJSON()?.action==='activityReport'?route.fulfill({status:500,body:'{}',contentType:'application/json'}):route.continue());
  const rev0=Number((await c.query("SELECT revision FROM progress WHERE student='qa_crash'")).rows[0].revision);
  await run(p,150000,{every:20000,action:type(p)});
  await p.clock.runFor(5000);
  await p.waitForFunction(()=>document.querySelector('#sync').textContent==='Barcha o‘zgarishlar saqlandi',null,{timeout:20000});
  assert.ok(Number((await c.query("SELECT revision FROM progress WHERE student='qa_crash'")).rows[0].revision)>rev0,'coursework saved while analytics fail');
  await p.unroute(api);
  note('PASS offline: 4 min offline coding uploaded after reconnect; with every analytics request failing (500) coursework still saved (revision '+rev0+' → higher).');
  await ctx.close();

  // 8. Multiple tabs (one browser) and multiple devices (two browsers) on one account.
  await register('qa_multi');
  ctx=await context();const tabA=await student(ctx,'qa_multi'),tabB=await student(ctx,'qa_multi',{login:false});
  await tabB.waitForFunction(()=>!document.querySelector('#app').hidden);await settle(tabB);
  await lesson(tabA);await lesson(tabB);
  await presence(tabB,{visible:false,focused:false});
  // Both tabs live in one browser context and share its clock: advance it once per step.
  for(let i=0;i<20;i++){await tabA.clock.runFor(15000);await follow(tabB);await type(tabA)();}
  await flush(tabA);await flush(tabB);
  t=await totals('qa_multi');
  near(t.c,300,30,'tab A coding');assert.ok(t.a+t.i+t.w<=300+40,'two tabs over 5 min stored '+(t.a+t.i+t.w)+' s');
  const twoTabs=t.a+t.i+t.w;
  const ctx2=await context(),device=await student(ctx2,'qa_multi');await lesson(device);
  const sent=[];for(const pg of [tabA,device])pg.on('request',r=>{if(r.url()===api&&r.postDataJSON()?.action==='activityReport')sent.push(r.postDataJSON());});
  const devBase=await totals('qa_multi');
  for(let i=0;i<20;i++){await tabA.clock.runFor(15000);await device.clock.runFor(15000);await type(tabA)();await type(device)();}
  await flush(tabA);await flush(device);
  t=await totals('qa_multi');
  const reported=sent.flatMap(b=>b.batches.flatMap(x=>x.slots)).reduce((s,x)=>s+x[1],0)/1000;
  assert.ok(t.a-devBase.a<reported-120,'parallel devices capped: stored '+(t.a-devBase.a)+' s of '+Math.round(reported)+' s reported');
  note('PASS multi-tab/device: active tab + hidden 2nd tab for 5 min stored '+twoTabs+' s in total (hidden tab added no away time); two devices coding at once reported '+Math.round(reported)+' s, stored '+(t.a-devBase.a)+' s (per-slot cap).');
  await ctx.close();await ctx2.close();

  // 9. Teacher dashboard: Sinf faolligi, student Faollik tab, heatmap, interval report, exports; 50 students.
  for(let i=0;i<45;i++){
    const name='qa_class_'+String(i).padStart(2,'0');await register(name);
    const states=['active','idle','away','closed','active','active'];
    const now=Date.now();
    await c.query(`INSERT INTO activity_live VALUES($1,$2,gen_random_uuid(),$3,$4,$5,NULL,$6,NULL)`,[name,states[i%6],new Date(now-30000),new Date(now+180000),i%2?'html':'css',new Date(now-i*60000)]);
    const days=[];for(let d=0;d<200;d+=1+(i%3))days.push(d);
    await c.query(`INSERT INTO activity_days(student,day,active,coding,reading,idle,away,active_html,active_css,exercises,checks,checks_ok,visited)
      SELECT $1,($4::timestamptz AT TIME ZONE 'Asia/Tashkent')::date-d,m*60000,m*30000,m*30000,600000,300000,m*20000,m*40000,d%3,d%5,least(d%4,d%5),2 FROM unnest($2::int[]) d,LATERAL (SELECT (5+(d*7+$3)%95) AS m) x`,[name,days,i,new Date()]);
  }
  await c.query('UPDATE activity_meta SET started=$1',[new Date(Date.now()-150*86400000)]);
  const tctx=await browser.newContext({serviceWorkers:'block',viewport:{width:1280,height:900}});
  await tctx.clock.install({time:Date.now()});
  const teacher=await tctx.newPage();teacher.on('pageerror',e=>{errors++;console.error('pageerror',e.message);});
  const polls=[];teacher.on('request',r=>{if(r.url()===api&&r.postDataJSON()?.action==='teacherActivityLive')polls.push(Date.now());});
  await teacher.goto(origin+(process.env.WB_ADMIN_PATH||'/admin.html'));await teacher.fill('#teacherName','teacher');await teacher.fill('#teacherPass',teacherPassword);
  const section=s=>teacher.evaluate(s=>document.querySelector('[data-go="'+s+'"]')?.click(),s);   // /v2/ dashboard sections; no-op on the classic page
  await section('faollik');
  await tracked(teacher);const t0=Date.now();await teacher.click('#teacherLogin button');
  await teacher.waitForSelector('#actCards .act-card');const renderMs=Date.now()-t0;
  const cards=await teacher.locator('#actCards .act-card').count();assert.ok(cards>=50,'cards '+cards);
  const tiles=await teacher.locator('#actTiles').innerText();
  assert.match(tiles,/Faol\s+\d+/);assert.match(tiles,/Harakatsiz\s+\d+/);assert.match(tiles,/Boshqa oynada\s+\d+/);assert.match(tiles,/Aloqa yo‘q\s+\d+/);
  assert.equal(await teacher.locator('#actCards .act-card.ok').count(),await teacher.locator('#actCards .pill.ok').count());
  assert.match(await teacher.locator('#activitySection .note').innerText(),/bir zumdagi kuzatuv emas/);
  if(shots){await teacher.locator('#activitySection').screenshot({path:shots+'/sinf-faolligi-light.png'});}
  assert.ok(await teacher.locator('#actCards .act-card').first().innerText().then(x=>/Holat yangilangan: /.test(x)),'each card says when its status was updated');
  assert.match(await teacher.locator('#activitySection .note').innerText(),/har 5 daqiqada.*har 2 daqiqada.*ikki qurilmadan/s);
  // Polling: every 120 s while visible, none while hidden, manual refresh on demand.
  const n0=polls.length;await teacher.clock.runFor(90000);await sleep(500);assert.equal(polls.length,n0,'no poll before 120 s');
  await teacher.clock.runFor(31000);await sleep(500);assert.equal(polls.length,n0+1,'one poll after 120 s');
  await presence(teacher,{visible:false,focused:false});await teacher.clock.runFor(300000);await sleep(300);assert.equal(polls.length,n0+1,'no polling while hidden');
  await presence(teacher,{visible:true,focused:true});await sleep(500);assert.equal(polls.length,n0+2,'refresh on return');
  await teacher.click('#actRefresh');await sleep(500);assert.equal(polls.length,n0+3,'manual refresh');
  // Filters and sorting.
  await teacher.click('#actFilters [data-filter="away"]');
  assert.equal(await teacher.locator('#actCards .act-card').count(),await teacher.locator('#actCards .act-card.away').count());
  await teacher.click('#actFilters [data-filter="all"]');await teacher.selectOption('#actSort','active');
  // Interval report.
  await section('hisobotlar');
  await teacher.fill('#ivFrom','00:00');await teacher.fill('#ivTo','23:55');await teacher.click('#ivGo');
  await teacher.waitForSelector('#ivTable table.iv tbody tr');
  const rows=await teacher.locator('#ivTable tbody tr').count();assert.ok(rows>=50);
  const coderRow=teacher.locator('#ivTable tbody tr',{hasText:'qa_coder'});
  assert.match(await coderRow.innerText(),/qa_coder/);
  await teacher.selectOption('#ivSort','coding');
  const coding=(await teacher.locator('#ivTable tbody tr').evaluateAll(rows=>rows.map(r=>Number(r.dataset.coding))));
  assert.ok(coding[0]>0&&coding.every((v,i)=>!i||v<=coding[i-1]),'sorted by coding time: '+coding.slice(0,5));
  assert.ok(['qa_coder','qa_multi'].includes(await teacher.locator('#ivTable tbody tr th').first().innerText()),'top coder');
  if(shots)await teacher.locator('#intervalSection').screenshot({path:shots+'/dars-hisoboti.png'});
  // Student analytics tab.
  await section('faollik');
  await teacher.locator('#actCards .act-card[data-student="qa_class_04"]').click();
  await teacher.waitForSelector('#actBody .metrics');
  assert.equal(await teacher.locator('#tabActivity').getAttribute('aria-selected'),'true');
  for(const preset of ['bugun','kecha','otgan','oy','yil','jami','hafta']){
    await teacher.click('#actPresets [data-preset="'+preset+'"]');await teacher.waitForSelector('#actBody .metrics');
  }
  await teacher.click('#actPresets [data-preset="oy"]');await teacher.waitForSelector('#actBody .metrics');
  const metrics=await teacher.locator('#actBody .metrics').innerText();
  for(const label of ['Faol o‘qish vaqti','Kod yozish','O‘qish va dars','Harakatsiz','Boshqa oynada','Faol kunlar','Kunlik o‘rtacha','So‘nggi faol kun','Bajarilgan mashqlar','Kod tekshiruvlari','Muvaffaqiyatli tekshiruvlar','Mavzu testlari','Haftalik test topshirishlar'])
    assert.ok(metrics.includes(label),label);
  assert.match(metrics,/\d+ soat( \d+ daqiqa)?|\d+ daqiqa/);
  await teacher.click('#actPresets [data-preset="yil"]');await teacher.waitForSelector('#actBody .metrics');
  assert.match(await teacher.locator('#actBody').innerText(),/kun faollik qaydi boshlanishidan/,'pre-feature days are shown as unavailable');
  assert.ok(await teacher.locator('.heat .cell.na').count()>100,'heatmap marks pre-feature days unavailable');
  const cell=teacher.locator('.heat .cell.l4').first();await cell.click();
  assert.match(await teacher.locator('#dayDetail').innerText(),/Faol[\s\S]*Kod yozish[\s\S]*Mashqlar/);
  await cell.focus();await teacher.keyboard.press('ArrowLeft');
  if(shots){await teacher.locator('#activityPanel').screenshot({path:shots+'/faollik-tab-light.png'});}
  await teacher.click('#actPresets [data-preset="oraliq"]');await teacher.fill('#actFrom','2026-11-01');await teacher.fill('#actTo','2026-11-30');await teacher.click('#actCustom button');
  await teacher.waitForSelector('#actBody .metrics');
  // Exports.
  await teacher.click('#actPresets [data-preset="oy"]');await teacher.waitForSelector('#actBody .exports');
  const [xl]=await Promise.all([teacher.waitForEvent('download'),teacher.click('text=Excel (.xlsx)')]);
  const xbytes=await fs.readFile(await xl.path());assert.equal(xbytes.readUInt32LE(0),0x04034b50);assert.match(xl.suggestedFilename(),/^faollik-qa_class_04-.*\.xlsx$/);
  const [cv]=await Promise.all([teacher.waitForEvent('download'),teacher.click('text=CSV')]);
  const csv=await fs.readFile(await cv.path(),'utf8');assert.match(csv,/^﻿Web Workbench — qayd etilgan platforma faolligi/);assert.match(csv,/O‘quvchi;qa_class_04/);assert.ok(!csv.includes('qa_class_05'),'only this student');
  await teacher.evaluate(()=>{window.print=()=>{};});
  await teacher.click('text=Ota-onalar uchun hisobot (PDF)');
  const report=await teacher.locator('#printReport').innerText();
  for(const text of ['O‘quv faolligi hisoboti','O‘quvchi','qa_class_04','Hisobot davri','Faol o‘qish vaqti','Kunlar bo‘yicha','HTML kursi (o‘quvchi o‘zi bajargan)','Haftalik testlar','qayd etilgan faollik'])assert.ok(report.includes(text),text);
  assert.ok(!report.includes('qa_class_05'),'no other students in the parent report');
  await teacher.emulateMedia({media:'print'});
  if(shots){await teacher.pdf({path:shots+'/parent-report.pdf',format:'A4',printBackground:true});}
  await teacher.emulateMedia({media:'screen'});await teacher.evaluate(()=>document.body.classList.remove('printing'));
  // Dark theme and 360 px.
  await teacher.emulateMedia({colorScheme:'dark'});
  if(shots)await teacher.locator('#activityPanel').screenshot({path:shots+'/faollik-tab-dark.png'});
  await teacher.evaluate(()=>{location.hash='';});await teacher.waitForSelector('#actCards .act-card');
  if(shots)await teacher.locator('#activitySection').screenshot({path:shots+'/sinf-faolligi-dark.png'});
  await teacher.emulateMedia({colorScheme:'light'});
  await teacher.setViewportSize({width:360,height:800});
  const overflow=await teacher.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
  assert.ok(overflow<=0,'horizontal overflow at 360 px: '+overflow);
  if(shots)await teacher.screenshot({path:shots+'/sinf-faolligi-360.png'});
  await teacher.evaluate(()=>{location.hash='oquvchi/qa_class_04/faollik';});await teacher.waitForSelector('#actBody .metrics');
  assert.ok(await teacher.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)<=0,'student tab fits 360 px');
  if(shots)await teacher.screenshot({path:shots+'/faollik-tab-360.png',fullPage:true});
  // A student cannot read analytics even from the browser.
  const sctx=await browser.newContext({serviceWorkers:'block'});const sp=await sctx.newPage();await sp.goto(origin);
  await sp.fill('#username','qa_coder');await sp.fill('#password',pass);await sp.click('#submitAuth');await sp.waitForFunction(()=>!document.querySelector('#app').hidden);
  for(const action of ['teacherActivityLive','teacherActivityStudent','teacherActivityInterval'])
    assert.equal(await sp.evaluate(a=>fetch('/api/workbench',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:a,username:'qa_reader',from:'2026-12-01',to:'2026-12-08',yearFrom:'2026-01-01'})}).then(r=>r.status),action),401);
  await sctx.close();
  note('PASS teacher: '+cards+' student cards rendered in '+renderMs+' ms (login → cards); polling every 120 s only while visible + manual refresh; per-card status age; filters, sorting, interval report, Faollik tab (8 periods), heatmap day detail + keyboard, unavailable pre-feature days, XLSX/CSV/print report for one student, dark theme, no overflow at 360 px; student browser gets 401 for every analytics action.');

  // 10. The teacher's switch: student browsers stop reporting (remembered across reloads); coursework continues.
  await teacher.setViewportSize({width:1280,height:900});
  await teacher.evaluate(()=>{location.hash='';});await teacher.waitForSelector('#actCards .act-card');await teacher.click('#actRefresh');await sleep(800);
  assert.match(await teacher.locator('#actUsage').innerText(),/^Faollik qaydi yoqilgan · Bu oy: [0-9 ]+ [/] 20 ?000 so‘rov$/);
  teacher.once('dialog',d=>d.accept());await teacher.click('#actSwitch');
  await teacher.waitForFunction(()=>/o‘chirilgan/.test(document.querySelector('#actUsage').textContent));
  assert.equal((await c.query('SELECT enabled FROM activity_meta')).rows[0].enabled,false);
  if(shots)await teacher.locator('#activitySection .act-switch').screenshot({path:shots+'/faollik-switch-off.png'});
  const offCtx=await context(),off=await student(offCtx,'qa_reader');
  await lesson(off);await run(off,60000,{every:20000,action:scroll(off)});
  assert.equal(off.statuses.at(-1),404,'report refused while switched off');
  assert.equal(await off.evaluate(()=>window.workbenchActivityDebug().disabled),true);
  const sentOff=off.reports.length;
  await run(off,900000,{step:20000});assert.equal(off.reports.length,sentOff,'no reports after the switch-off');
  await off.focus('#ta');await off.keyboard.type('a');await off.clock.runFor(5000);
  await off.waitForFunction(()=>document.querySelector('#sync').textContent==='Barcha o‘zgarishlar saqlandi',null,{timeout:20000});
  await off.reload();await off.waitForFunction(()=>!document.querySelector('#app').hidden);await off.clock.runFor(60000);await sleep(500);
  assert.equal(off.reports.length,sentOff,'switch-off remembered across reloads');
  await offCtx.close();
  // The 15-minute teacher session has expired in simulated time: sign in again, then switch analytics back on.
  await teacher.reload();await teacher.fill('#teacherName','teacher');await teacher.fill('#teacherPass',teacherPassword);await teacher.click('#teacherLogin button');
  await teacher.waitForSelector('#actCards .act-card');await teacher.waitForFunction(()=>/o‘chirilgan/.test(document.querySelector('#actUsage').textContent));
  await teacher.click('#actSwitch');await teacher.waitForFunction(()=>/qaydi yoqilgan/.test(document.querySelector('#actUsage').textContent));
  assert.equal((await c.query('SELECT enabled FROM activity_meta')).rows[0].enabled,true);
  note('PASS switch: teacher turned analytics off → the next student upload got 404, the page stopped (nothing in 15 min, nothing after reload), coursework still saved; switched back on; usage meter shown.');
  assert.equal(errors,0,'page errors');
  console.log('\nALL PASS ('+results.length+' scenarios)');
}finally{await browser.close();preview.close();await closeDatabase();await c.end();}
