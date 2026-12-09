// Client-side pagination of the class leaderboard and the teacher's student cards, at 23, 52 and 100 synthetic students.
// WORKBENCH_LOCAL_TEST_URL=postgres://owner@127.0.0.1:PORT/postgres CHROME_PATH=... NODE_PATH=<playwright-core> [SCREENSHOT_DIR=...] node tests/leaderboard-pagination.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {randomBytes,scryptSync} from 'node:crypto';
import {createRequire} from 'node:module';
import pg from 'pg';
import {closeDatabase} from '../server/postgres.mjs';
import {clearLeaderboardCache} from '../server/leaderboard.mjs';
import {startPreview} from './preview.mjs';
const require=createRequire(import.meta.url);
const progress=require('../server/progress.cjs');
const {chromium}=require('playwright-core');
const shots=process.env.SCREENSHOT_DIR;if(shots)await fs.mkdir(shots,{recursive:true});
const base=process.env.WORKBENCH_LOCAL_TEST_URL;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
const preview=await startPreview(),origin=preview.origin,api=origin+'/api/workbench',secret=process.env.GAS_SECRET;
const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tashkent'}).format(new Date());
const practical=[...progress.steps.keys()].filter(k=>!progress.steps.get(k).questions);
const pass='Class pass 123',viewer='qa_me';

async function run(N){
  const uri=new URL(base);assert.equal(uri.hostname,'127.0.0.1');
  const db='wb_page_'+randomBytes(6).toString('hex'),marker=randomBytes(16).toString('hex'),role='wb_rt_'+db,loginRole='wb_login_'+db,runtimePass=randomBytes(24).toString('hex');
  const admin=new pg.Client({connectionString:uri.href});await admin.connect();await admin.query('CREATE DATABASE '+db);await admin.end();
  uri.pathname='/'+db;const c=new pg.Client({connectionString:uri.href});await c.connect();
  for(const file of ['001-workbench.sql','002-activity.sql'])await c.query((await fs.readFile(new URL('../db/'+file,import.meta.url),'utf8')).replaceAll('workbench_runtime',role));
  await c.query('SET search_path=pg_catalog,workbench');
  await c.query('CREATE ROLE '+loginRole+" LOGIN PASSWORD '"+runtimePass+"' IN ROLE "+role);
  await c.query('INSERT INTO installation VALUES(true,$1,true)',[marker]);
  const runtime=new URL(uri.href);runtime.username=loginRole;runtime.password=runtimePass;
  await closeDatabase();clearLeaderboardCache();
  Object.assign(process.env,{WORKBENCH_STORAGE:'postgres',WORKBENCH_DATABASE_URL:runtime.href,WORKBENCH_STAGING_ID:marker,WORKBENCH_PROOF_SECRET:secret});
  delete process.env.GAS_URL;delete process.env.GAS_SECRET;
  const teacherPassword=randomBytes(16).toString('hex')+'Z',salt=randomBytes(16).toString('hex');
  process.env.ADMIN_USERNAME='teacher';
  process.env.ADMIN_PASSWORD_HASH=['scrypt',32768,8,3,salt,scryptSync(teacherPassword,salt,64,{N:32768,r:8,p:3,maxmem:67108864}).toString('hex')].join('$');
  const pages=[];
  try{
    // Seed: N students. Faollik today: rank order by index, with positions 11-20 tied (crossing the page-1/page-2 boundary at position 13/14).
    // The viewer is near the end, i.e. on a later page.
    assert.equal((await preview.f.api({action:'register',username:viewer,password:pass,confirmation:pass})).status,200);
    const fake=()=>'scrypt$32768$8$3$'+randomBytes(16).toString('hex')+'$'+randomBytes(64).toString('hex');
    const names=[];for(let i=0;i<N;i++)names.push(i===N-1?viewer:'qa_p'+String(i).padStart(3,'0'));
    for(const [i,n] of names.entries()){
      const done={},code={};for(const k of practical.slice(0,(i*13)%practical.length)){done[k]=true;code[k]='/* x */';}
      const original={done,code,answers:{}},summary=progress.validate(original,{});
      if(n===viewer)await c.query('UPDATE progress SET original=$2,summary=$3 WHERE student=$1',[n,original,summary]);
      else{await c.query('INSERT INTO students(id,login,verifier,metadata) VALUES($1,$1,$2,$3)',[n,fake(),{registered:new Date()}]);
        await c.query('INSERT INTO progress(student,original,overrides,summary,revision,updated) VALUES($1,$2,$3,$4,1,now())',[n,original,{},summary]);}
      const minutes=i>=10&&i<=19?N-15:N-i;
      await c.query('INSERT INTO activity_days(student,day,active,coding,reading) VALUES($1,$2,$3,0,$3)',[n,day,minutes*60000]);
    }
    await c.query("UPDATE activity_meta SET started=now()-interval '30 days'");
    const errors=[];
    const open=async(viewport={width:1280,height:900},scheme='light')=>{
      const context=await browser.newContext({viewport,colorScheme:scheme});const p=await context.newPage();pages.push(context);
      p.on('pageerror',e=>errors.push(e.message));p.calls=[];p.on('request',r=>{if(r.url()===api)p.calls.push(r.postDataJSON()?.action);});return p;
    };
    const login=async p=>{await p.goto(origin);assert.equal(await p.evaluate(([u,pw])=>fetch('/api/workbench',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'login',username:u,password:pw})}).then(r=>r.status),[viewer,pass]),200);};
    const rows=p=>p.locator('#list .row').evaluateAll(l=>l.map(r=>[r.dataset.name,r.querySelector('.rank').textContent]));
    const info=p=>p.locator('#pagerInfo').textContent();

    const s=await open();await login(s);
    await s.goto(origin+'/leaderboard.html#active/today');await s.waitForSelector('.podium:not(.sk) .place.p1');
    s.calls.length=0;
    const expectPages=Math.ceil((N-3)/10);
    assert.equal(await s.locator('#list .row').count(),10,'default 10 per page');
    assert.equal(await info(s),'Jami '+N+' o‘quvchi · 4–13 ko‘rsatilmoqda');
    assert.equal(await s.locator('.pg[aria-current=page]').textContent(),'1');
    assert.equal(await s.locator('.pg-step').first().isDisabled(),true,'previous disabled on page 1');
    // Global ranks across every page equal the full ranking; the tie spans the page boundary.
    const full=new Map(await s.evaluate(async()=>{const r=await fetch('/api/workbench',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'leaderboard',period:'today'})}).then(r=>r.json());
      return LeaderboardRank(r.entries,{id:'active'}).map(e=>[e.name,String(e.rank??'–')]);}));
    s.calls.length=0;
    const seen=[];
    for(let page=1;page<=expectPages;page++){
      if(page>1)await s.locator('.pg-step').last().click();
      assert.equal(await s.locator('.pg[aria-current=page]').textContent(),String(page));
      assert.equal(await s.locator('.podium .place.p1').count(),1,'podium stays on every page');
      for(const [name,rank] of await rows(s)){assert.equal(rank,full.get(name),name+' keeps its global rank');seen.push(name);}
      if(page===1)assert.deepEqual((await rows(s)).slice(-3).map(x=>x[1]),['11','11','11']);
      if(page===2)assert.deepEqual((await rows(s)).slice(0,7).map(x=>x[1]),Array(7).fill('11'),'tie continues on page 2');
    }
    assert.equal(seen.length,N-3,'every student outside the podium appears exactly once');assert.equal(new Set(seen).size,N-3);
    assert.equal(await s.locator('.pg-step').last().isDisabled(),true,'next disabled on the last page');
    const lastFrom=4+(expectPages-1)*10;assert.equal(await info(s),'Jami '+N+' o‘quvchi · '+lastFrom+'–'+N+' ko‘rsatilmoqda');
    // Page numbers: direct jump.
    await s.locator('.pg[data-page="1"]:not(.pg-step)').click();assert.equal(await s.locator('.pg[aria-current=page]').textContent(),'1');
    if(shots&&N===52){await s.evaluate(()=>{document.querySelector('#meBar').hidden=true;document.querySelector('.pager').scrollIntoView({block:'center'});});await s.waitForTimeout(600);await s.locator('.pager').screenshot({path:shots+'/pager-light.png'});await s.evaluate(()=>{document.querySelector('#meBar').hidden=false;});}
    // Own position: the viewer is on a later page; the floating button opens that page.
    const mine=[...full.keys()].indexOf(viewer);
    assert.equal(await s.locator('#meBar').isVisible(),true,'own position visible while on another page');
    await s.click('#meJump');await s.waitForSelector('#list .row.me');
    assert.equal(await s.locator('.pg[aria-current=page]').textContent(),String(Math.floor((mine-3)/10)+1));
    // Page size 20 and 50; resets to page 1 and is remembered.
    await s.selectOption('#pageSize','20');assert.equal(await s.locator('#list .row').count(),Math.min(20,N-3));assert.equal(await s.locator('.pg[aria-current=page]').count(),N-3>20?1:0);
    if(N-3>20)assert.equal(await s.locator('.pg[aria-current=page]').textContent(),'1');
    await s.selectOption('#pageSize','50');assert.equal(await s.locator('#list .row').count(),Math.min(50,N-3));
    await s.reload();await s.waitForSelector('#list .row');assert.equal(await s.locator('#pageSize').inputValue(),'50','page size remembered');
    await s.selectOption('#pageSize','10');s.calls.length=0;
    // Search covers all students, not only the current page, and resets to page 1.
    await s.locator('.pg-step').last().click();
    const lastName=names.filter(n=>n!==viewer).at(-1);
    await s.fill('#search',lastName);assert.deepEqual((await rows(s)).map(x=>x[0]),[lastName]);
    assert.equal((await rows(s))[0][1],full.get(lastName),'search keeps the global rank');
    assert.match(await info(s),/^1 ta topildi/);assert.equal(await s.locator('.podium').count(),0);
    await s.fill('#search','qa_p0');const hits=names.filter(n=>n.startsWith('qa_p0')).length;
    assert.equal(await s.locator('#list .row').count(),Math.min(10,hits));if(hits>10)assert.equal(await s.locator('.pg[aria-current=page]').textContent(),'1');
    await s.fill('#search','');
    // Category and period changes reset to page 1.
    await s.locator('.pg-step').last().click();await s.locator('#cats button',{hasText:'Umumiy natija'}).click();
    assert.equal(await s.locator('.pg[aria-current=page]').textContent(),'1','category resets');
    await s.locator('#cats button',{hasText:'Faollik'}).click();await s.locator('.pg-step').last().click();
    await s.locator('#periods button',{hasText:'Bu hafta'}).click();await s.waitForFunction(()=>location.hash==='#active/week');await s.waitForSelector('#list .row');
    assert.equal(await s.locator('.pg[aria-current=page]').textContent(),'1','period resets');
    assert.deepEqual(s.calls,['leaderboard'],'only the new period was fetched; page changes made no requests');
    // Mobile, both themes: no overflow.
    for(const scheme of ['light','dark']){
      const m=await open({width:360,height:780},scheme);await login(m);await m.goto(origin+'/leaderboard.html#active/today');await m.waitForSelector('.pager');
      assert.equal(await m.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no horizontal overflow at 360 px ('+scheme+')');
      if(shots&&N===100){await m.locator('.pg-step').last().click();await m.waitForTimeout(700);await m.locator('.pager').scrollIntoViewIfNeeded();await m.screenshot({path:shots+'/pager-mobile-'+scheme+'.png'});}
    }
    // Teacher: dashboard cards (default 20 per page) and the teacher leaderboard view.
    const t=await open();await t.goto(origin+'/admin.html');
    await t.fill('#teacherName','teacher');await t.fill('#teacherPass',teacherPassword);await t.click('#teacherLogin button');
    await t.waitForSelector('#cards button');t.calls.length=0;
    const teacherPages=Math.ceil(N/20);
    assert.equal(await t.locator('#cards > button').count(),Math.min(20,N));
    assert.equal(await t.locator('#cardsPager > span').first().textContent(),N+' o‘quvchidan 1–'+Math.min(20,N)+' ko‘rsatilmoqda');
    if(teacherPages>1){
      await t.locator('#cardsPager button',{hasText:'Keyingi'}).click();
      assert.equal(await t.locator('#cardsPager [aria-current=page]').textContent(),'2');
      assert.equal(await t.locator('#cards > button').count(),Math.min(20,N-20));
      await t.fill('#query','qa_p001');assert.equal(await t.locator('#cards > button').count(),1,'search covers every page');
      assert.equal(await t.locator('#cardsPager [aria-current=page]').count(),0);await t.fill('#query','');
      assert.equal(await t.locator('#cardsPager [aria-current=page]').textContent(),'1','search resets the page');
    }else assert.equal(await t.locator('#cardsPager .pages').count(),0,'no page buttons when everything fits');
    await t.selectOption('#cardsPager select','50');assert.equal(await t.locator('#cards > button').count(),Math.min(50,N));
    await t.locator('#cards > button').first().click();await t.waitForSelector('#detail:not([hidden])');await t.click('#back');await t.waitForSelector('#cards > button');
    assert.equal(await t.locator('#cards > button').count(),Math.min(50,N),'page size kept after opening a student');
    assert.deepEqual(t.calls.filter(a=>!/^(teacherActivity|activityOverview|teacherDetail|teacherList)/.test(a)),[],'pages make no requests');
    if(shots&&N===52)await t.locator('#cardsPager').screenshot({path:shots+'/teacher-pager.png'});
    await t.goto(origin+'/leaderboard.html?view=teacher#active/today');await t.waitForSelector('.pager');
    assert.equal(await info(t),'Jami '+N+' o‘quvchi · 4–13 ko‘rsatilmoqda');
    assert.deepEqual(errors,[]);
    console.log('PASS '+N+' students: 10/20/50 per page, '+expectPages+' pages with global and tied ranks, podium on every page, own-position jump, search across all, resets on category/period/search, no requests on page changes, 360 px both themes, teacher cards ('+teacherPages+' pages) and teacher leaderboard.');
  }finally{
    for(const x of pages)await x.close();await closeDatabase();await c.end();process.env.GAS_SECRET=secret;
    const a=new pg.Client({connectionString:base});await a.connect();
    await a.query('DROP DATABASE IF EXISTS '+db+' WITH (FORCE)').catch(()=>{});await a.query('DROP ROLE IF EXISTS '+loginRole).catch(()=>{});await a.query('DROP ROLE IF EXISTS '+role).catch(()=>{});await a.end();
  }
}
try{for(const n of [23,52,100])await run(n);console.log('ALL PASS (pagination at 23, 52 and 100 students)');}
finally{await browser.close();preview.close();}
