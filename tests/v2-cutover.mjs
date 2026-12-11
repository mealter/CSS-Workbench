// Cutover to Web Workbench 2.0 as the only interface, with the production headers and redirects of netlify.toml
// (applied by tests/v2-stack.mjs): the canonical URLs serve the new pages, old /v2/ bookmarks land on the same page,
// nothing breaks under the stricter Content-Security-Policy of /admin.html and /leaderboard.html, and a student or
// teacher coming from the classic page keeps their session, coursework and local drafts. Synthetic accounts only.
//   WORKBENCH_LOCAL_TEST_URL=postgres://postgres@127.0.0.1:PORT/postgres NODE_PATH=... CHROME_PATH=... node tests/v2-cutover.mjs
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {randomBytes} from 'node:crypto';
import {startStack} from './v2-stack.mjs';
const {chromium}=createRequire(import.meta.url)('playwright-core');

const stack=await startStack();
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
const pass='synthetic-'+randomBytes(6).toString('hex');
let n=0,failed=0;
const newUser=async()=>{const user='qa_cut_'+randomBytes(3).toString('hex');const r=await stack.call({action:'register',username:user,password:pass,confirmation:pass},{ip:'10.9.0.'+(++n)});assert.equal(r.status,200);return user;};
const server=async user=>(await stack.sql('SELECT original FROM progress WHERE student=$1',[user])).rows[0]?.original??{code:{}};
const until=async(f,ms=20000)=>{const end=Date.now()+ms;while(Date.now()<end){if(await f())return true;await new Promise(r=>setTimeout(r,250));}return false;};
async function check(name,fn){
  const started=Date.now();
  try{const detail=await fn();console.log(JSON.stringify({check:name,result:'PASS',ms:Date.now()-started,...detail}));}
  catch(e){failed++;console.log(JSON.stringify({check:name,result:'FAIL',ms:Date.now()-started,error:e.message.split('\n')[0]}));}
}
/** A browser profile whose pages record script errors and every Content-Security-Policy violation. */
async function profile(){
  const ctx=await browser.newContext({viewport:{width:1366,height:800},serviceWorkers:'block'}),problems=[];
  const page=async()=>{const p=await ctx.newPage();p.on('dialog',d=>d.accept());p.on('pageerror',e=>problems.push('pageerror '+e.message));
    p.on('console',m=>{if(/Content Security Policy|Refused to/i.test(m.text()))problems.push('csp '+m.text().slice(0,200));});return p;};
  return {ctx,page,problems};
}
const studentReady=p=>p.waitForFunction(()=>!document.querySelector('#app').hidden||!document.querySelector('#auth').hidden);
const studentLogin=async(p,user)=>{await p.fill('#username',user);await p.fill('#password',pass);await p.click('#submitAuth');await p.waitForFunction(()=>!document.querySelector('#app').hidden,null,{timeout:20000});};
const saved=p=>p.waitForFunction(()=>document.querySelector('#sync').textContent==='Barcha o‘zgarishlar saqlandi'&&document.querySelector('#pending').hidden,null,{timeout:20000}).then(()=>true,()=>false);
const teacherLogin=async p=>{await p.fill('#teacherName','teacher');await p.fill('#teacherPass',stack.teacherPassword);await p.click('#teacherLogin button');await p.waitForFunction(()=>!document.getElementById('dashboard').hidden,null,{timeout:20000});};

await check('the canonical URLs serve Web Workbench 2.0; no classic page and no classic-interface option remain',async()=>{
  const pr=await profile(),user=await newUser();
  const s=await pr.page();await s.goto(stack.origin+'/');await studentReady(s);
  assert.ok(await s.$('[data-react-slot="backdrop"]'),'student page is the new interface');await studentLogin(s,user);await saved(s);
  await s.click('#profileButton');assert.equal(await s.locator('#classicLink').count(),0);
  await s.evaluate(()=>{location.hash='sozlamalar';});await s.waitForTimeout(400);
  assert.doesNotMatch(await s.evaluate(()=>document.body.innerText),/Klassik interfeys/i);
  const t=await pr.page();await t.goto(stack.origin+'/admin.html');await t.waitForSelector('#tSubmit');await teacherLogin(t);
  assert.ok(await t.$('.t-side'),'teacher page is the new dashboard');
  assert.doesNotMatch(await t.evaluate(()=>document.body.innerText),/Klassik interfeys/i);
  const l=await pr.page();await l.goto(stack.origin+'/leaderboard.html');
  assert.equal(await l.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()),'#16161d','leaderboard has the new skin');
  for(const gone of ['/classic.html','/v2/assets/']){const r=await fetch(stack.origin+gone);assert.equal(r.status,404,gone);}
  assert.equal((await fetch(stack.origin+'/account.css')).status,200,'(test-only fixture route)');
  assert.deepEqual(pr.problems,[]);await pr.ctx.close();
  return {};
});

await check('old /v2/ bookmarks redirect permanently to the same page, keeping the query and the #route',async()=>{
  const cases=[['/v2','/'],['/v2/','/'],['/v2/index.html','/'],['/v2/admin.html','/admin.html'],['/v2/leaderboard.html?view=teacher','/leaderboard.html?view=teacher']];
  for(const [from,to] of cases){const r=await fetch(stack.origin+from,{redirect:'manual'});assert.equal(r.status,301,from);assert.equal(r.headers.get('location'),to,from);}
  const pr=await profile(),p=await pr.page();
  await p.goto(stack.origin+'/v2/#course/css');assert.equal(new URL(p.url()).pathname+new URL(p.url()).hash,'/#course/css');
  await p.goto(stack.origin+'/v2/leaderboard.html?view=teacher#active/week');
  const u=new URL(p.url());assert.equal(u.pathname+u.search+u.hash,'/leaderboard.html?view=teacher#active/week');
  await p.goto(stack.origin+'/v2/admin.html#oquvchilar');assert.equal(new URL(p.url()).pathname+new URL(p.url()).hash,'/admin.html#oquvchilar');
  assert.deepEqual(pr.problems,[]);await pr.ctx.close();
  return {cases:cases.length};
});

await check('no Content-Security-Policy violation: teacher dashboard with a wallpaper and the gallery, both leaderboard views, student page',async()=>{
  const csp=(await fetch(stack.origin+'/admin.html')).headers.get('content-security-policy');
  assert.match(csp,/default-src 'self'/,'the strict policy is applied in this test');
  const pr=await profile();
  await pr.ctx.addInitScript(()=>{if(!sessionStorage.getItem('seeded')){localStorage.setItem('wb.teacher.appearance',JSON.stringify({wallpaper:'forest-river',dim:0.85}));sessionStorage.setItem('seeded','1');}});
  const t=await pr.page();await t.goto(stack.origin+'/admin.html');await t.waitForSelector('.t-wall-img[data-loaded]');await teacherLogin(t);
  for(const sec of ['umumiy','oquvchilar','faollik','haftalik','hisobotlar','reyting','sozlamalar']){await t.evaluate(s=>document.querySelector('[data-go="'+s+'"]')?.click(),sec);await t.waitForTimeout(300);}
  await t.waitForSelector('.t-wall-grid');await t.waitForFunction(()=>[...document.querySelectorAll('.t-wall-thumb img')].slice(0,5).every(i=>i.complete&&i.naturalWidth>0));
  await t.click('[data-wallpaper="pixel-city"]');await t.waitForSelector('.t-wall-img[data-loaded]');
  const ok=await t.evaluate(()=>getComputedStyle(document.querySelector('.t-wall-img')).imageRendering);assert.equal(ok,'pixelated');
  const lt=await pr.page();await lt.goto(stack.origin+'/leaderboard.html?view=teacher');await lt.waitForFunction(()=>/o‘quvchi/.test(document.querySelector('#subtitle').textContent),null,{timeout:30000});
  const user=await newUser(),s=await pr.page();await s.goto(stack.origin+'/');await studentReady(s);await studentLogin(s,user);await saved(s);
  const ls=await pr.page();await ls.goto(stack.origin+'/leaderboard.html');await ls.waitForFunction(()=>/o‘quvchi/.test(document.querySelector('#subtitle').textContent),null,{timeout:30000});
  assert.deepEqual(pr.problems,[]);await pr.ctx.close();
  return {};
});

await check('a student signed in on the classic page keeps the session, coursework and an unsent local draft on the new page',async()=>{
  const user=await newUser(),pr=await profile();
  const c=await pr.page();await c.goto(stack.origin+'/classic/');await studentReady(c);await studentLogin(c,user);await saved(c);
  const T=await c.evaluate(()=>{const T=window.TOPICS[0];const i=T.steps.findIndex(s=>!s.questions);return {key:T.id+'/'+T.steps[i].id,hash:T.id+'-'+(i+1)};});
  const T2=await c.evaluate(()=>{const T=window.TOPICS[0];const i=T.steps.findIndex((s,j)=>!s.questions&&j>T.steps.findIndex(x=>!x.questions));return {key:T.id+'/'+T.steps[i].id,hash:T.id+'-'+(i+1)};});
  // One edit saved on the server, then one that stays only in this browser (server unreachable) when the page closes.
  await c.evaluate(h=>{location.hash=h;},T.hash);await c.waitForSelector('#ta');await c.fill('#ta','h1{color:teal} /* CUT-saved */');assert.ok(await saved(c));
  stack.control.offline=true;
  await c.evaluate(h=>{location.hash=h;},T2.hash);await c.waitForSelector('#ta');await c.fill('#ta','h1{color:plum} /* CUT-draft-only */');await c.waitForTimeout(1500);
  const draftKeys=await c.evaluate(()=>Object.keys(localStorage).filter(k=>k.includes('.draft.')));
  assert.ok(draftKeys.length>=1,'a local draft exists');
  await c.close({runBeforeUnload:false});
  assert.equal(JSON.stringify((await server(user)).code||{}).includes('CUT-draft-only'),false,'draft not on the server yet');
  stack.control.offline=false;
  const v=await pr.page();await v.goto(stack.origin+'/');await studentReady(v);
  assert.equal(await v.isVisible('#app'),true,'still signed in (same session cookie)');
  assert.ok(await until(async()=>JSON.stringify((await server(user)).code||{}).includes('CUT-draft-only')),'the classic-page draft is sent from the new page');
  assert.ok(await saved(v));
  const code=(await server(user)).code;assert.match(code[T.key],/CUT-saved/);assert.match(code[T2.key],/CUT-draft-only/);
  await v.evaluate(h=>{location.hash=h;},T2.hash);await v.waitForSelector('#ta');assert.match(await v.inputValue('#ta'),/CUT-draft-only/);
  assert.deepEqual(pr.problems,[]);await pr.ctx.close();
  return {draftKeys:draftKeys.length};
});

await check('a teacher signed in on the classic dashboard is still signed in on the new one',async()=>{
  const pr=await profile(),c=await pr.page();await c.goto(stack.origin+'/classic/admin.html');await c.waitForSelector('#teacherName');
  await c.fill('#teacherName','teacher');await c.fill('#teacherPass',stack.teacherPassword);await c.click('#teacherLogin button');
  await c.waitForFunction(()=>!document.getElementById('dashboard').hidden,null,{timeout:20000});await c.close();
  const t=await pr.page();await t.goto(stack.origin+'/admin.html');
  await t.waitForFunction(()=>!document.getElementById('dashboard').hidden,null,{timeout:20000});
  assert.equal(await t.isVisible('#teacherLogin'),false,'no sign-in needed');
  assert.deepEqual(pr.problems,[]);await pr.ctx.close();
  return {};
});

await browser.close();await stack.close();
console.log(failed?failed+' FAILED':'All cutover checks passed.');
process.exit(failed?1:0);
