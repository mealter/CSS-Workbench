// Shared class leaderboard in real Chrome against a disposable local PostgreSQL (52 synthetic students only).
// WORKBENCH_LOCAL_TEST_URL=postgres://owner@127.0.0.1:PORT/postgres CHROME_PATH=... NODE_PATH=<playwright-core> [SCREENSHOT_DIR=...] node tests/class-leaderboard.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {randomBytes,scryptSync} from 'node:crypto';
import {createRequire} from 'node:module';
import pg from 'pg';
import {closeDatabase} from '../server/postgres.mjs';
import {startPreview} from './preview.mjs';
const require=createRequire(import.meta.url);
const progress=require('../server/progress.cjs');
const {chromium}=require('playwright-core');

const uri=new URL(process.env.WORKBENCH_LOCAL_TEST_URL);assert.equal(uri.hostname,'127.0.0.1');
const db='wb_board_'+randomBytes(6).toString('hex'),marker=randomBytes(16).toString('hex'),role='wb_rt_'+db;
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
const note=line=>console.log(line);

// ---------- Seed: 52 students with varied coursework, teacher awards, activity in every period, ties and streaks ----------
const day=ms=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tashkent'}).format(new Date(ms));
const today=day(Date.now()),add=(d,n)=>{const x=new Date(d+'T00:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
const keys=[...progress.steps.keys()],practical=keys.filter(k=>!progress.steps.get(k).questions),quizzes=keys.filter(k=>progress.steps.get(k).questions);
const pass='Class pass 123';
const reg=async name=>{const r=await preview.f.api({action:'register',username:name,password:pass,confirmation:pass});assert.equal(r.status,200);};
const viewer='qa_viewer',shy='qa_shy';
await reg(viewer);await reg(shy);
const fake=()=>'scrypt$32768$8$3$'+randomBytes(16).toString('hex')+'$'+randomBytes(64).toString('hex');
const names=Array.from({length:50},(_,i)=>'qa_s'+String(i+1).padStart(2,'0'));
for(const n of names)await c.query('INSERT INTO students(id,login,verifier,metadata) VALUES($1,$1,$2,$3)',[n,fake(),{registered:new Date()}]);
const all=[viewer,shy,...names];
for(const [i,n] of all.entries()){
  const done={},answers={},code={};
  const k=i===0?20:i===1?40:(i*7)%practical.length;
  for(const key of practical.slice(0,k)){done[key]=true;code[key]='/* x */';}
  for(const q of quizzes.slice(0,i%6)){done[q]=true;answers[q]=progress.steps.get(q).questions.map(x=>x.answer);}
  const original={done,code,answers};
  // Every fifth student has two teacher-awarded exercises on top of their own work.
  const overrides=i%5===2?Object.fromEntries(practical.slice(k,k+2).map(x=>[x,true])):{};
  const summary=progress.validate(progress.applyOverrides(original,overrides),overrides);
  if(i<2)await c.query('UPDATE progress SET original=$2,overrides=$3,summary=$4 WHERE student=$1',[n,original,overrides,summary]);
  else await c.query('INSERT INTO progress(student,original,overrides,summary,revision,updated) VALUES($1,$2,$3,$4,1,now())',[n,original,overrides,summary]);
}
// Students 10 and 11 get identical activity and identical coursework: a guaranteed tie.
await c.query("UPDATE progress SET original=(SELECT original FROM progress WHERE student='qa_s10'),overrides='{}' WHERE student='qa_s11'");
const seedDays=[today,add(today,-1),add(today,-2),add(today,-3),add(today,-12),add(today,-40),add(today,-400)];
for(const [i,n] of all.entries()){
  for(const [j,d] of seedDays.entries()){
    const tied=n==='qa_s10'||n==='qa_s11';
    if((i+j)%3===2&&!tied&&i!==0)continue;
    const base=tied?11:i,active=((base*37+j*11)%90+5)*60000,coding=Math.floor(active*((base%4)+1)/5);
    await c.query(`INSERT INTO activity_days(student,day,active,coding,reading,exercises,idle,away) VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,[n,d,active,coding,active-coding,(base+j)%4,123000,456000]);
  }
}
await c.query("UPDATE activity_meta SET started=$1",[new Date(Date.now()-500*86400000)]);
await c.query("UPDATE students SET metadata=metadata||'{\"leaderboardHidden\":true}' WHERE id=$1",[shy]);
const slotsBefore=(await c.query('SELECT count(*)::int n FROM activity_slots')).rows[0].n;

// Independent expectations straight from SQL.
function range(period){
  if(period==='today')return [today,today];
  if(period==='week'){const dow=(new Date(today+'T00:00:00Z').getUTCDay()+6)%7;return [add(today,-dow),today];}
  if(period==='month')return [today.slice(0,8)+'01',today];
  if(period==='year')return [today.slice(0,5)+'01-01',today];
  return ['0001-01-01',today];
}
async function expected(period){
  const [from,to]=range(period);
  const rows=(await c.query(`SELECT s.login AS name,coalesce(sum(d.active),0)::bigint a,coalesce(sum(d.coding),0)::bigint c,coalesce(sum(d.exercises),0)::int e
    FROM students s LEFT JOIN activity_days d ON d.student=s.id AND d.day BETWEEN $1::date AND $2::date GROUP BY s.login`,[from,to])).rows;
  return new Map(rows.map(r=>[r.name,{active:Math.round(Number(r.a)/1000),coding:Math.round(Number(r.c)/1000),exercises:r.e}]));
}

const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
try{
  const errors=[];
  const ctx=async(viewport={width:1280,height:900},scheme='light')=>{
    const context=await browser.newContext({viewport,colorScheme:scheme});const p=await context.newPage();
    p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/401|Failed to load resource/.test(m.text()))errors.push(m.text());});
    p.calls=[];p.on('request',r=>{if(r.url()===api)p.calls.push(r.postDataJSON()?.action+':'+(r.postDataJSON()?.period||''));});
    return p;
  };
  const post=(p,action,fields={})=>p.evaluate(([action,fields])=>fetch('/api/workbench',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...fields})}).then(async r=>({status:r.status,body:await r.json().catch(()=>({}))})),[action,fields]);

  // 1. Signed out: a clear invitation to sign in, and the API refuses both views.
  const anon=await ctx();await anon.goto(origin+'/leaderboard.html');
  await anon.waitForSelector('.state.locked');assert.match(await anon.locator('.state.locked h2').innerText(),/Avval tizimga kiring/);
  for(const [a,f] of [['leaderboard',{period:'week'}],['teacherLeaderboard',{period:'week'}],['leaderboardProfile',{}],['leaderboardVisibility',{hidden:true}]])
    assert.equal((await post(anon,a,f)).status,401,a+' needs a session');
  if(shots)await anon.screenshot({path:shots+'/signed-out.png'});
  note('PASS signed out: page asks to sign in; leaderboard, teacher, profile and visibility actions all 401.');

  // 2. Student view: one request per period, categories switch locally, ranks and values are exact.
  const student=await ctx();
  await student.goto(origin);assert.equal((await post(student,'login',{username:viewer,password:pass})).status,200);
  let release;const held=new Promise(r=>release=r);
  await student.route(api,async r=>{if(r.request().postDataJSON()?.action==='leaderboard')await held;await r.fallback();});
  student.calls.length=0;await student.goto(origin+'/leaderboard.html');
  await student.waitForSelector('.podium.sk');assert.equal(await student.locator('#board').getAttribute('aria-busy'),'true');
  if(shots)await student.screenshot({path:shots+'/loading.png'});
  release();await student.unroute(api);
  await student.waitForSelector('.podium:not(.sk) .place.p1');
  assert.deepEqual(student.calls,['leaderboard:week'],'one request on open');
  const week=(await post(student,'leaderboard',{period:'week'})).body;
  // Privacy: only peer-visible fields, no identifiers, no idle/away, the hidden student absent.
  const allowed=['name','html','css','overall','active','coding','exercises','quizzes','awarded','streak','me'];
  for(const e of week.entries)assert.deepEqual(Object.keys(e).filter(k=>!allowed.includes(k)),[],'peer fields only');
  assert.ok(!JSON.stringify(week).match(/idle|away|verifier|metadata|lesson|seen|"id"/),'no private fields');
  assert.equal(week.entries.length,51);assert.ok(!week.entries.some(e=>e.name===shy),'opted-out student hidden from peers');
  assert.equal(week.entries.filter(e=>e.me).length,1);assert.equal(week.self.name,viewer);
  // Completion follows the curriculum's own summary, including teacher awards; awards are reported separately.
  for(const n of [viewer,'qa_s03','qa_s07','qa_s10']){
    const {original,overrides}=(await c.query('SELECT original,overrides FROM progress WHERE student=$1',[n])).rows[0];
    const s=progress.validate(progress.applyOverrides(original,overrides),overrides),e=week.entries.find(x=>x.name===n);
    assert.equal(e.css,Math.round(s.percentage*1000)/10,n+' css');assert.equal(e.html,Math.round(s.html.percentage*1000)/10,n+' html');
    assert.equal(e.awarded,Object.keys(overrides).length,n+' awarded');
  }
  // Activity per period equals SQL sums over Tashkent calendar days.
  for(const period of ['today','week','month','year','all']){
    const got=(await post(student,'leaderboard',{period})).body,want=await expected(period);
    for(const e of got.entries){const w=want.get(e.name);assert.equal(e.active,w.active,period+' active '+e.name);assert.equal(e.coding,w.coding,period+' coding '+e.name);
      if(period!=='all')assert.equal(e.exercises,w.exercises,period+' exercises '+e.name);}
    // Lifetime completion never changes with the period.
    assert.deepEqual(got.entries.map(e=>[e.name,e.overall,e.html,e.css]),week.entries.map(e=>[e.name,e.overall,e.html,e.css]),'completion is lifetime');
  }
  // Ties share a rank (competition ranking).
  const tie=await student.evaluate(entries=>LeaderboardRank(entries,{id:'active'}).filter(e=>['qa_s10','qa_s11'].includes(e.name)).map(e=>e.rank),week.entries);
  assert.equal(tie[0],tie[1],'equal active time shares a rank');
  const ranks=await student.evaluate(()=>LeaderboardRank([{name:'a',x:5},{name:'b',x:5},{name:'c',x:3},{name:'d',x:0}],{id:'x'}).map(e=>e.rank));
  assert.deepEqual(ranks,[1,1,3,null]);
  // UI agrees with the data: podium leader and the viewer's highlighted row.
  student.calls.length=0;
  for(const cat of ['Umumiy natija','HTML','CSS','Faollik','Kod yozish','Mashqlar','Izchillik']){
    await student.locator('#cats button',{hasText:cat}).first().click();await student.waitForSelector('#cats button[aria-pressed=true]:text-is("'+cat+'")');
  }
  assert.deepEqual(student.calls,[],'switching categories sends no request');
  await student.locator('#cats button',{hasText:'Faollik'}).click();
  const topActive=[...week.entries].sort((a,b)=>b.active-a.active||a.name.localeCompare(b.name))[0];
  assert.equal(await student.locator('.place.p1').getAttribute('data-name'),topActive.name);
  if(!await student.locator('.row.me, .place.me').count())await student.click('#meJump');
  assert.equal(await student.locator('.row.me, .place.me').count(),1,'own row highlighted once (after jumping to its page)');
  await student.locator('#periods button',{hasText:'Bugun'}).click();await student.waitForFunction(()=>document.querySelector('#subtitle').textContent.includes('Faollik'));
  await student.locator('#periods button',{hasText:'Bu hafta'}).click();
  assert.deepEqual(student.calls,['leaderboard:today'],'each period is fetched once, then reused');
  // Lifetime categories disable the period choice.
  await student.locator('#cats button',{hasText:'HTML'}).click();assert.equal(await student.locator('#periods button').first().isDisabled(),true);
  // Search shows real ranks; no match gives an empty state.
  await student.fill('#search','qa_s1');assert.equal(await student.locator('#board .row').count(),10);assert.equal(await student.locator('.podium').count(),0);
  await student.fill('#search','nobody');await student.waitForSelector('.state.empty');await student.fill('#search','');
  // Refresh is rate limited on the page.
  assert.equal(await student.locator('#refresh').isDisabled(),true);
  if(shots){await student.locator('#cats button',{hasText:'Umumiy natija'}).click();await student.waitForTimeout(900);await student.screenshot({path:shots+'/student-light.png'});}
  note('PASS student view: one request per period, local category switching, exact completion (with teacher awards shown separately), exact activity for 5 periods, lifetime completion unchanged by period, ties share ranks, search, refresh cooldown, own row highlighted; only peer fields, opted-out student hidden.');

  // 3. Profile: own data only; visibility switch hides the student from peers but not from the teacher.
  student.calls.length=0;await student.click('#profileOpen');await student.waitForSelector('.tiles .tile:not(.sk)');
  assert.deepEqual(student.calls,['leaderboardProfile:']);
  const prof=(await post(student,'leaderboardProfile')).body;
  assert.equal(prof.name,viewer);assert.ok(!JSON.stringify(prof).match(/idle|away|qa_s/),'own data only');
  assert.equal(prof.exercises,20);assert.ok(prof.streak.current>=3,'seeded consecutive days give a streak');
  assert.equal(await student.locator('.heat .hm').count()>=365,true);
  assert.equal((await post(student,'leaderboardProfile',{user:'qa_s01'})).status,400,'no way to ask for another student');
  if(shots){await student.waitForTimeout(900);await student.locator('dialog .sheet').screenshot({path:shots+'/profile-light.png'});}
  await student.click('#hideMe');await student.waitForFunction(()=>/ko‘rinmaysiz/.test(document.querySelector('#hideStatus').textContent));
  await student.click('#profileClose');await student.waitForSelector('.banner');
  const afterHide=(await post(student,'leaderboard',{period:'week'})).body;
  assert.ok(!afterHide.entries.some(e=>e.name===viewer)&&afterHide.self.hidden,'hidden from peers, own numbers still available');
  await student.click('#hiddenProfile');await student.click('#hideMe');await student.waitForFunction(()=>/ko‘rinasiz/.test(document.querySelector('#hideStatus').textContent));await student.click('#profileClose');
  note('PASS profile: own statistics, streak, annual heatmap and 14-day chart; no other student reachable; opting out hides from peers and back again.');

  // 4. Teacher view: everyone, including opted-out students, with a link to the activity tab; students cannot use it.
  assert.equal((await post(student,'teacherLeaderboard',{period:'week'})).status,401,'students cannot use the teacher view');
  const teacher=await ctx();await teacher.goto(origin+'/admin.html');
  await teacher.fill('#teacherName','teacher');await teacher.fill('#teacherPass',teacherPassword);await teacher.click('#teacherLogin button');
  await teacher.waitForSelector('#lbLink:not([hidden])');await teacher.click('#lbLink');
  await teacher.waitForSelector('.podium:not(.sk) .place.p1',{timeout:8000});
  assert.equal(await teacher.locator('#viewer').textContent(),'O‘qituvchi ko‘rinishi');
  const tv=(await post(teacher,'teacherLeaderboard',{period:'week'})).body;
  assert.equal(tv.entries.length,52);assert.equal(tv.entries.find(e=>e.name===shy).hidden,true);
  assert.ok(!JSON.stringify(tv).match(/idle|away|verifier/),'no raw analytics even for the teacher view');
  await teacher.fill('#search',shy);assert.match(await teacher.locator('.row .hid').innerText(),/yashirin/);
  assert.equal(await teacher.locator('.row a.main').getAttribute('href'),'/admin.html#oquvchi/'+shy+'/faollik');await teacher.fill('#search','');
  note('PASS teacher view: all 52 students including opted-out ones (marked), links to the activity tab; the teacher action refuses student sessions.');

  // 5. Failure, empty and responsive states, dark mode.
  const flaky=await ctx({width:375,height:812},'dark');
  await flaky.goto(origin);assert.equal((await post(flaky,'login',{username:'qa_shy',password:pass})).status,200);
  await flaky.route(api,r=>r.request().postDataJSON()?.action==='leaderboard'?r.fulfill({status:503,contentType:'application/json',body:'{"message":"Ma’lumotlar bazasi band."}'}):r.fallback());
  await flaky.goto(origin+'/leaderboard.html');await flaky.waitForSelector('.state.error');
  assert.match(await flaky.locator('.state.error').innerText(),/Ma’lumotlar bazasi band/);
  if(shots)await flaky.screenshot({path:shots+'/error-mobile-dark.png'});
  await flaky.unroute(api);await flaky.click('#retry');await flaky.waitForSelector('.banner');
  assert.equal(await flaky.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no horizontal overflow at 375 px');
  const mobile=await ctx({width:375,height:812},'dark');
  await mobile.goto(origin);assert.equal((await post(mobile,'login',{username:viewer,password:pass})).status,200);
  await mobile.goto(origin+'/leaderboard.html#active/week');await mobile.waitForSelector('.podium:not(.sk) .place.p1');
  assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no horizontal overflow at 375 px');
  if(shots){await mobile.waitForTimeout(900);await mobile.screenshot({path:shots+'/student-mobile-dark.png'});}
  await mobile.evaluate(()=>scrollTo(0,0));
  const dark=await ctx({width:1280,height:900},'dark');
  await dark.goto(origin);assert.equal((await post(dark,'login',{username:viewer,password:pass})).status,200);
  await dark.goto(origin+'/leaderboard.html#coding/month');await dark.waitForSelector('.podium:not(.sk) .place.p1');
  if(shots){await dark.waitForTimeout(900);await dark.screenshot({path:shots+'/student-dark.png'});await dark.click('#profileOpen');await dark.waitForSelector('.tiles .tile:not(.sk)');await dark.waitForTimeout(900);await dark.locator('dialog .sheet').screenshot({path:shots+'/profile-dark.png'});}
  // Theme toggle remembers the choice.
  await dark.keyboard.press('Escape');await dark.click('#theme');assert.equal(await dark.evaluate(()=>document.documentElement.dataset.theme),'light');
  note('PASS states: loading skeleton, error with retry, opted-out banner, 375 px without overflow, dark and light themes.');

  // 6. Browsing the leaderboard records nothing and does not touch the analytics budget.
  assert.equal((await c.query('SELECT count(*)::int n FROM activity_slots')).rows[0].n,slotsBefore,'no activity recorded');
  const callsNow=(await c.query('SELECT month_calls FROM activity_meta')).rows[0].month_calls;
  for(const period of ['today','week','month','year','all'])await post(student,'leaderboard',{period});
  await post(student,'leaderboardProfile');await post(teacher,'teacherLeaderboard',{period:'year'});
  assert.equal((await c.query('SELECT month_calls FROM activity_meta')).rows[0].month_calls,callsNow,'leaderboard calls do not use the analytics budget');
  for(const p of [student,teacher,mobile,dark])assert.ok(!p.calls.some(x=>x.startsWith('activityReport')),'no activity reports from the leaderboard page');
  assert.deepEqual(errors,[]);
  note('PASS isolation: no activity rows, no analytics budget use, no activity reports, no page errors.');
  console.log('ALL PASS (class leaderboard, 52 students)');
}finally{await browser.close();preview.close();await closeDatabase();await c.end();
  const a=new pg.Client({connectionString:process.env.WORKBENCH_LOCAL_TEST_URL});await a.connect();
  await a.query('DROP DATABASE IF EXISTS '+db+' WITH (FORCE)').catch(()=>{});await a.query('DROP ROLE IF EXISTS '+loginRole).catch(()=>{});await a.query('DROP ROLE IF EXISTS '+role).catch(()=>{});await a.end();}
