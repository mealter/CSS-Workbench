// Phase 3 (coding workspace) of the React interface against the classic page, local stack, synthetic accounts.
// - every practice lesson passes with its reference solution in /v2/ (same engine, same keys);
// - identical action sequences (check, edit, solve, reset, keyboard) give identical screens, editor text and saved state;
// - previews, goal image, title preview and box explorer match; typing counts as coding time; no page errors.
//   WORKBENCH_LOCAL_TEST_URL=postgres://postgres@127.0.0.1:PORT/postgres NODE_PATH=... CHROME_PATH=... node tests/v2-phase3.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {randomBytes} from 'node:crypto';
import {startStack} from './v2-stack.mjs';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const solutions={...JSON.parse(await fs.readFile(new URL('./reference-solutions.json',import.meta.url),'utf8')),
  ...JSON.parse(await fs.readFile(new URL('./html-reference-solutions.json',import.meta.url),'utf8'))};

const stack=await startStack();
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
const pass='synthetic-'+randomBytes(6).toString('hex');
let failed=0,n=0;
const errors=[];
const newUser=async()=>{const user='qa_p3_'+randomBytes(3).toString('hex');const r=await stack.call({action:'register',username:user,password:pass,confirmation:pass},{ip:'10.13.0.'+(++n)});assert.equal(r.status,200);return user;};
const server=async user=>(await stack.sql('SELECT original FROM progress WHERE student=$1',[user])).rows[0]?.original??{done:{},code:{}};
const saved=p=>p.waitForFunction(()=>document.querySelector('#sync').textContent==='Barcha o‘zgarishlar saqlandi'&&document.querySelector('#pending').hidden,null,{timeout:20000});

async function session(user,path,viewport={width:1366,height:768}){
  const ctx=await browser.newContext({viewport,serviceWorkers:'block'});
  const p=await ctx.newPage();p.on('pageerror',e=>errors.push(path+': '+e.message));
  await p.goto(stack.origin+path);await p.fill('#username',user);await p.fill('#password',pass);await p.click('#submitAuth');
  await p.waitForFunction(()=>!document.querySelector('#app').hidden);await saved(p);
  return {ctx,p,ui:path.startsWith('/classic/')?'classic':'v2'};
}
async function open(s,hash){
  await s.p.evaluate(h=>{location.hash=h;},hash);
  await s.p.waitForFunction(()=>{const t=document.querySelector('#ta');return t&&!t.closest('[hidden]')&&t.offsetParent;},null,{timeout:20000});
  await s.p.waitForTimeout(150);
}
// What the student sees, in the same shape for both interfaces.
const observe=s=>s.p.evaluate(()=>({
  code:document.querySelector('#ta').value,
  status:document.querySelector('#status').textContent,statusS:document.querySelector('#status').dataset.s,
  button:document.querySelector('#checkBtn').textContent,mode:document.querySelector('#checkBtn').dataset.mode,
  reset:document.querySelector('#resetBtn').textContent,done:document.querySelector('#doneBox').textContent,
  checks:[...document.querySelectorAll('#checks li')].map(li=>({s:li.dataset.s,text:li.textContent})),
  stale:document.querySelector('#checks').classList.contains('stale')||document.querySelector('#checks').hasAttribute('data-stale'),
  percent:document.querySelector('#percent').textContent}));
const type=async(s,text)=>{await s.p.click('#ta');await s.p.keyboard.press('Control+End');await s.p.keyboard.type(text);};

async function check(name,fn){
  const started=Date.now();
  try{const detail=await fn();console.log(JSON.stringify({check:name,result:'PASS',ms:Date.now()-started,...detail}));}
  catch(e){failed++;console.log(JSON.stringify({check:name,result:'FAIL',ms:Date.now()-started,error:e.message.split('\n')[0]}));}
}

const probe=await session(await newUser(),'/');
const lessons=await probe.p.evaluate(()=>[...window.TOPICS,...htmlTopics].flatMap(T=>T.steps.map((s,i)=>({s,i})).filter(x=>!x.s.questions)
  .map(x=>({topic:T.id,hash:T.id+'-'+(x.i+1),key:T.id+'/'+x.s.id,html:x.s.editor==='html',last:x.i===T.steps.length-1}))));
await probe.ctx.close();

await check('every practice lesson passes in /v2/ with its reference solution, and is saved as done',async()=>{
  const user=await newUser(),v=await session(user,'/');let passed=0;const missing=[];
  for(const l of lessons){
    if(solutions[l.key]==null){missing.push(l.key);continue;}
    await open(v,l.hash);await v.p.fill('#ta',solutions[l.key]);await v.p.click('#checkBtn');
    const st=await v.p.$eval('#status',e=>e.dataset.s);assert.equal(st,'pass',l.key+': '+await v.p.$eval('#checks',e=>e.innerText.slice(0,200)));passed++;
  }
  await saved(v.p);const srv=await server(user);
  for(const l of lessons)if(solutions[l.key]!=null){assert.equal(srv.done[l.key],true,l.key+' done');assert.equal(srv.code[l.key],solutions[l.key],l.key+' code');}
  await v.ctx.close();
  return {lessons:lessons.length,passed,withoutReference:missing.length};
});

async function sequence(lesson,ui){
  const user=await newUser(),s=await session(user,ui==='v2'?'/':'/classic/'),obs=[];
  const snap=async label=>{await saved(s.p);const srv=await server(user);obs.push({label,...await observe(s),saved:{done:!!srv.done?.[lesson.key],code:srv.code?.[lesson.key]??null}});};
  await open(s,lesson.hash);await snap('open');
  await s.p.click('#checkBtn');await snap('check the starting code');
  await s.p.click('#checkBtn');await snap('check again without a change (ignored)');
  await type(s,'\n');await snap('edit after a check (stale)');
  await s.p.click('#ta');await s.p.keyboard.press('Control+Enter');await snap('Ctrl+Enter checks');
  await s.p.fill('#ta','');await s.p.click('#ta');
  await s.p.keyboard.type(lesson.html?'<p>':'.a {');await s.p.keyboard.press('Enter');await s.p.keyboard.type('x');
  await s.p.keyboard.press('Tab');await s.p.keyboard.type('y');await snap('keyboard: Enter after an opening, Tab');
  await s.p.keyboard.press('Escape');await s.p.keyboard.press('Tab');
  const left=await s.p.evaluate(()=>document.activeElement?.id!=='ta');obs.push({label:'Esc then Tab leaves the editor',left});
  await s.p.fill('#ta',solutions[lesson.key]);await s.p.click('#checkBtn');await snap('solved');
  await s.p.click('#resetBtn');await snap('reset pressed once');
  await s.p.click('#resetBtn');await snap('reset confirmed');
  await s.p.click('#resetBtn');await s.p.waitForTimeout(3300);await snap('reset confirmation expires');
  await s.p.fill('#ta',solutions[lesson.key]);await s.p.click('#checkBtn');
  // Leave with per-lesson state changed (hint open, goal preview, read-only file, lesson scrolled): the next lesson
  // must open fresh in both interfaces (classic openStep/openLesson; /v2/ updates the same DOM in place).
  await s.p.click('#hintBtn');await s.p.click('#tabGoal');await s.p.click(lesson.html?'#tabCss':'#tabHtml');
  await s.p.evaluate(()=>{document.querySelector('#lessonScroll').scrollTop=400;});
  await s.p.click('#checkBtn');await s.p.waitForTimeout(400);obs.push({label:'next after a pass',hash:await s.p.evaluate(()=>location.hash)});
  obs.push({label:'the next lesson opens fresh',...await observe(s),...await s.p.evaluate(()=>{const sel=id=>document.querySelector(id).getAttribute('aria-selected');return {
    hint:document.querySelector('#hintBox').hidden,hintBtn:document.querySelector('#hintBtn').getAttribute('aria-expanded'),
    tabs:[sel('#tabCss'),sel('#tabHtml'),sel('#tabYou'),sel('#tabGoal')],editor:document.querySelector('#editor').hidden,htmlView:document.querySelector('#htmlView').hidden,
    goalHidden:document.querySelector('#hostGoal').hidden,goalLoaded:document.querySelector('#hostGoal img').hasAttribute('src'),
    scroll:document.querySelector('#lessonScroll').scrollTop,lessonTab:document.querySelector('#lesson').dataset.tab};})});
  await s.ctx.close();
  return obs;
}
for(const html of [false,true]){
  await check('the same actions give the same results, editor text and saved state ('+(html?'HTML':'CSS')+' lesson)',async()=>{
    const lesson=lessons.find(l=>l.html===html&&!l.last&&solutions[l.key]!=null&&l.topic!=='html-document');
    const c=await sequence(lesson,'classic'),v=await sequence(lesson,'v2');
    for(let i=0;i<c.length;i++)assert.deepEqual(v[i],c[i],c[i].label);
    return {lesson:lesson.key,steps:c.length};
  });
}

await check('previews, goal image, title preview and box explorer match the classic page',async()=>{
  const user=await newUser(),c=await session(user,'/classic/'),v=await session(user,'/');
  const css=lessons.find(l=>!l.html&&solutions[l.key]!=null),doc=lessons.find(l=>l.topic==='html-document'&&solutions[l.key]!=null),box=lessons.find(l=>l.topic==='box-model');
  const read=s=>s.p.evaluate(()=>({shadow:document.querySelector('#hostYou').shadowRoot?.innerHTML??null,
    frame:document.querySelector('#htmlYou').getAttribute('srcdoc'),title:document.querySelector('#htmlTitlePreview')?.textContent??null}));
  for(const l of [css,doc]){
    for(const s of [c,v]){await open(s,l.hash);await s.p.fill('#ta',solutions[l.key]);await s.p.dispatchEvent('#ta','input');await s.p.waitForTimeout(300);}
    // Only the visible preview: the classic page keeps one #hostYou, still holding an earlier CSS lesson when hidden.
    const rv=await read(v),rc=await read(c);for(const k of l.html?['frame','title']:['shadow'])if(rv[k]!==rc[k])throw new Error(l.key+' '+k+': v2='+JSON.stringify(rv[k]).slice(0,160)+' classic='+JSON.stringify(rc[k]).slice(0,160));
  }
  for(const s of [c,v]){await open(s,css.hash);await s.p.click('#tabGoal');await s.p.waitForFunction(()=>document.querySelector('#hostGoal img').complete);}
  const goal=s=>s.p.$eval('#hostGoal img',i=>({src:new URL(i.src).pathname.replace(/^\/classic\//,'/'),w:i.naturalWidth}));
  const gc=await goal(c),gv=await goal(v);assert.equal(gv.src,gc.src);assert.ok(gv.w>0,'goal image loads');
  for(const s of [c,v]){await open(s,box.hash);await s.p.click('#boxExplorer summary');await s.p.fill('#boxExplorer input[name="padding"]','20');await s.p.selectOption('#boxExplorer select','border-box');}
  const bx=s=>s.p.$eval('#boxExplorer',d=>({result:d.querySelector('.box-result').value||d.querySelector('.box-result').textContent,outs:[...d.querySelectorAll('label output')].map(o=>o.value||o.textContent),style:d.querySelector('.box-border').getAttribute('style')}));
  const bc=await bx(c),bv=await bx(v);assert.equal(bv.result,bc.result);assert.deepEqual(bv.outs,bc.outs);
  await c.ctx.close();await v.ctx.close();
  return {goal:gv.src,box:bv.result};
});

await check('typing in the /v2/ editor counts as coding time and checks are recorded',async()=>{
  const user=await newUser(),v=await session(user,'/');const l=lessons.find(x=>!x.html);
  await open(v,l.hash);
  for(let i=0;i<10;i++){await type(v,'/* '+i+' */');await v.p.waitForTimeout(1000);}
  await v.p.click('#checkBtn');
  await v.p.evaluate(()=>dispatchEvent(new PageTransitionEvent('pagehide')));
  let t;for(let i=0;i<40;i++){t=(await stack.sql('SELECT coalesce(sum(coding),0)::int c,coalesce(sum(checks),0)::int v FROM activity_slots WHERE student=$1',[user])).rows[0];if(t.c>0&&t.v>0)break;await new Promise(r=>setTimeout(r,500));}
  assert.ok(t.c>=5000,'coding time recorded: '+t.c);assert.equal(t.v,1,'one check recorded');
  await v.ctx.close();
  return {codingMs:t.c,checks:t.v};
});

await check('narrow screens use the Dars / Kod / Natija tabs like the classic page',async()=>{
  const user=await newUser(),v=await session(user,'/',{width:700,height:800});const l=lessons.find(x=>!x.html);
  await v.p.evaluate(h=>{location.hash=h;},l.hash);await v.p.waitForSelector('.v2-tabs button');
  const visible=()=>v.p.evaluate(()=>['.v2-pane-lesson','.v2-pane-code','.v2-pane-preview'].map(s=>getComputedStyle(document.querySelector(s)).display!=='none'));
  assert.deepEqual(await visible(),[true,false,false]);
  await v.p.click('.v2-tabs [data-tab="code"]');assert.deepEqual(await visible(),[false,true,false]);
  await v.p.click('.v2-tabs [data-tab="preview"]');assert.deepEqual(await visible(),[false,false,true]);
  await v.ctx.close();return {};
});

await check('no page errors',async()=>{assert.deepEqual(errors,[]);return {};});
await browser.close();await stack.close();
if(failed){console.log(failed+' check(s) FAILED');process.exit(1);}
