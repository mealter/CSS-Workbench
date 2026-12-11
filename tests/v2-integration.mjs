// Integration safety checks for the React interface (/v2/) running the unchanged engines, against the local stack.
//   WORKBENCH_LOCAL_TEST_URL=postgres://postgres@127.0.0.1:PORT/postgres NODE_PATH=... CHROME_PATH=... node tests/v2-integration.mjs
// Synthetic accounts in a fresh, disposable localhost database. Each check prints one JSON line; exit 1 on any failure.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {randomBytes} from 'node:crypto';
import {startStack} from './v2-stack.mjs';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const solutions=JSON.parse(await fs.readFile(new URL('./reference-solutions.json',import.meta.url),'utf8'));

const stack=await startStack();
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
const pass='synthetic-'+randomBytes(6).toString('hex');
let n=0,failed=0;
const newUser=async()=>{const user='qa_v2_'+randomBytes(3).toString('hex');const r=await stack.call({action:'register',username:user,password:pass,confirmation:pass},{ip:'10.8.0.'+(++n)});assert.equal(r.status,200);return user;};
const server=async user=>(await stack.sql('SELECT original,revision FROM progress WHERE student=$1',[user])).rows[0]??{original:{code:{},done:{}},revision:0};
const serverHas=async(user,text)=>Object.values((await server(user)).original.code||{}).some(v=>String(v).includes(text));
const until=async(f,ms=20000)=>{const end=Date.now()+ms;while(Date.now()<end){if(await f())return true;await new Promise(r=>setTimeout(r,250));}return false;};

async function profile(){
  const ctx=await browser.newContext({viewport:{width:1366,height:768},serviceWorkers:'block'});
  const errors=[];
  const open=async path=>{const p=await ctx.newPage();p.on('dialog',d=>d.accept());p.on('pageerror',e=>errors.push(e.message));
    await p.goto(stack.origin+path);await p.waitForFunction(()=>!document.querySelector('#app').hidden||!document.querySelector('#auth').hidden);return p;};
  return {ctx,open,errors};
}
const login=async(p,user)=>{await p.fill('#username',user);await p.fill('#password',pass);await p.click('#submitAuth');await p.waitForFunction(()=>!document.querySelector('#app').hidden,null,{timeout:20000});};
const saved=(p,ms=20000)=>p.waitForFunction(()=>document.querySelector('#sync').textContent==='Barcha o‘zgarishlar saqlandi'&&document.querySelector('#pending').hidden,null,{timeout:ms}).then(()=>true,()=>false);
// CSS practice lessons of the first topic: {key, hash} (same keys and URLs the classic page uses).
const lessons=p=>p.evaluate(()=>{const T=window.TOPICS[0];return T.steps.map((s,i)=>({s,i})).filter(x=>!x.s.questions).map(x=>({key:T.id+'/'+x.s.id,hash:T.id+'-'+(x.i+1)}));});
const v2edit=(p,key,code)=>p.evaluate(([k,c])=>window.wbV2Debug.edit(k,c),[key,code]);
const classicEdit=async(p,hash,code)=>{await p.evaluate(h=>{location.hash=h;},hash);await p.waitForSelector('#ta');await p.waitForTimeout(200);await p.fill('#ta',code);};
const view=p=>p.evaluate(()=>({sync:document.querySelector('#sync').textContent,pending:!document.querySelector('#pending').hidden,recovered:!document.querySelector('#recovered').hidden,
  percent:document.querySelector('#percent').textContent,debug:window.wbV2Debug&&{boots:wbV2Debug.boots,accounts:wbV2Debug.accounts,trackers:wbV2Debug.trackers}}));

async function check(name,fn){
  const started=Date.now();
  try{const detail=await fn();console.log(JSON.stringify({check:name,result:'PASS',ms:Date.now()-started,...detail}));}
  catch(e){failed++;console.log(JSON.stringify({check:name,result:'FAIL',ms:Date.now()-started,error:e.message.split('\n')[0]}));}
}

await check('1 React remounting cannot erase unsaved work',async()=>{
  const user=await newUser(),pr=await profile();const p=await pr.open('/v2/');await login(p,user);await saved(p);
  const [l]=await lessons(p);
  await pr.ctx.setOffline(true);
  await v2edit(p,l.key,'h1{color:teal} /* R1 offline before remount */');
  for(let i=0;i<5;i++)await p.evaluate(()=>window.wbV2Debug.remount());
  await p.waitForTimeout(300);
  const draft=await p.evaluate(u=>Object.keys(localStorage).filter(k=>k.startsWith('cssworkbench.v1.'+u+'.draft.')).map(k=>localStorage.getItem(k)).join(''),user);
  assert.ok(draft.includes('R1 offline before remount'),'draft kept on the device');
  const v=await view(p);assert.deepEqual(v.debug,{boots:1,accounts:1,trackers:1});assert.ok(v.pending,'pending notice shown');
  await pr.ctx.setOffline(false);await p.evaluate(()=>dispatchEvent(new Event('online')));
  assert.ok(await saved(p),'saved after reconnect');assert.ok(await serverHas(user,'R1 offline'),'server has the edit');
  assert.deepEqual(pr.errors,[]);await pr.ctx.close();
  return {engines:v.debug};
});

await check('2+3 listeners and activity tracking are registered once, across remounts',async()=>{
  const user=await newUser(),pr=await profile();
  await pr.ctx.addInitScript(()=>{
    const watched=['pagehide','visibilitychange','storage','online','offline','freeze','keydown','beforeunload'];
    window.__listeners={};const add=EventTarget.prototype.addEventListener,remove=EventTarget.prototype.removeEventListener;
    const name=(t,type)=>(t===window?'window':t===document?'document':'other')+':'+type;
    EventTarget.prototype.addEventListener=function(type,...a){if(watched.includes(type)&&(this===window||this===document))window.__listeners[name(this,type)]=(window.__listeners[name(this,type)]||0)+1;return add.call(this,type,...a);};
    EventTarget.prototype.removeEventListener=function(type,...a){if(watched.includes(type)&&(this===window||this===document))window.__listeners[name(this,type)]=(window.__listeners[name(this,type)]||0)-1;return remove.call(this,type,...a);};
  });
  const p=await pr.open('/v2/');const reports=[];
  p.on('request',r=>{if(r.url().endsWith('/api/workbench')&&r.postDataJSON()?.action==='activityReport')reports.push(Date.now());});
  await login(p,user);await saved(p);await p.waitForTimeout(500);
  const before=await p.evaluate(()=>({...window.__listeners}));
  for(let i=0;i<10;i++)await p.evaluate(()=>window.wbV2Debug.remount());
  await p.waitForTimeout(500);
  const after=await p.evaluate(()=>({...window.__listeners}));
  assert.deepEqual(after,before,'engine-level window/document listeners unchanged by remounts');
  // Classic page for reference: the same engines register the same listeners.
  const c=await pr.open('/');await saved(c);const classic=await c.evaluate(()=>({...window.__listeners}));await c.close();
  // The first analytics upload leaves ~30 s after start; one tracker means exactly one upload in the first 45 s.
  await p.waitForTimeout(45000);
  const dbg=await p.evaluate(()=>({tracker:window.workbenchActivityDebug(),engines:{boots:wbV2Debug.boots,accounts:wbV2Debug.accounts,trackers:wbV2Debug.trackers}}));
  assert.equal(reports.length,1,'one activity upload, got '+reports.length);
  assert.deepEqual(dbg.engines,{boots:1,accounts:1,trackers:1});
  await pr.ctx.close();
  return {v2:after,classic,activityUploadsIn45s:reports.length,tracker:dbg.tracker};
});

await check('4 navigation does not interrupt a pending save',async()=>{
  const user=await newUser(),pr=await profile();const p=await pr.open('/v2/');await login(p,user);await saved(p);
  const [l]=await lessons(p);
  stack.control.apiDelay=a=>a==='saveProgress'?2500:0;
  try{
    // Open the step inside /v2/ (a hash route), edit, then leave immediately (no debounce wait) through the nav's
    // "Klassik interfeys" link (account menu), which opens the same step in the classic page.
    await p.getByRole('link',{name:/Davom etish/}).click();await p.waitForURL(u=>/^#[a-z-]+-\d+$/.test(u.hash));
    await v2edit(p,l.key,'h1{color:navy} /* N1 typed then left at once */');
    await Promise.all([p.waitForURL(u=>!u.pathname.startsWith('/v2/')),p.click('#profileButton').then(()=>p.click('#classicLink'))]);
    await p.waitForFunction(()=>!document.querySelector('#app').hidden);
    assert.ok(await until(()=>serverHas(user,'N1 typed then left')),'the save sent on leaving reached the server');
    assert.ok(await saved(p),'classic page settles to saved');
    await p.waitForSelector('#ta');const ta=await p.inputValue('#ta');
    assert.ok(ta.includes('N1 typed then left'),'classic editor shows the edit');
  }finally{stack.control.apiDelay=null;}
  assert.deepEqual(pr.errors,[]);await pr.ctx.close();
  return {};
});

await check('5 switching between classic and React keeps progress intact',async()=>{
  const user=await newUser(),pr=await profile();let c=await pr.open('/');await login(c,user);await saved(c);
  const ls=await lessons(c);const solved=ls.find(l=>solutions[l.key]);
  await classicEdit(c,solved.hash,solutions[solved.key]);await c.click('#checkBtn');assert.ok(await saved(c));
  const classicPercent=(await view(c)).percent,rev1=(await server(user)).revision;
  await c.close();
  // Open React with no edits: nothing is re-saved, the revision does not move.
  let v=await pr.open('/v2/');assert.ok(await saved(v));await v.waitForSelector('[data-course="css"]');
  const v2Percent=(await view(v)).percent,cssCard=await v.locator('[data-course="css"]').textContent();
  assert.equal(v2Percent,classicPercent,'same percentage line');assert.match(cssCard,/1\/\d+ mashq/);
  await v.waitForTimeout(5000);assert.equal((await server(user)).revision,rev1,'no spurious save from opening React');
  const other=ls.find(l=>l!==solved);
  await v2edit(v,other.key,'p{margin:0} /* S2 from react */');assert.ok(await saved(v));await v.close();
  c=await pr.open('/');assert.ok(await saved(c));
  await c.evaluate(h=>{location.hash=h;},other.hash);await c.waitForTimeout(300);
  assert.ok((await c.inputValue('#ta')).includes('S2 from react'),'classic editor shows the React edit');
  const s=await server(user);assert.equal(s.original.done[solved.key],true,'completion kept');assert.ok(String(s.original.code[solved.key]).length>0);
  assert.equal((await view(c)).percent,classicPercent,'percentage unchanged by the round trip');
  assert.deepEqual(pr.errors,[]);await pr.ctx.close();
  return {percent:classicPercent};
});

await check('6 recovery copies stay available in both interfaces',async()=>{
  const user=await newUser(),school=await profile(),home=await profile();
  let a=await school.open('/v2/');await login(a,user);await saved(a);const [l]=await lessons(a);
  await school.ctx.setOffline(true);await v2edit(a,l.key,'h1{color:red} /* DEV-A school copy */');await a.waitForTimeout(300);await a.close();
  await school.ctx.setOffline(false);
  const h=await home.open('/');await login(h,user);await saved(h);await classicEdit(h,l.hash,'h1{color:green} /* HOME-B */');assert.ok(await saved(h));await home.ctx.close();
  a=await school.open('/v2/');assert.ok(await saved(a,25000),'school settles');
  assert.ok(await serverHas(user,'HOME-B'),'server-confirmed copy stays active');
  await a.waitForSelector('#recovered:not([hidden]) #recoveredList button');
  const label=await a.locator('#recoveredList button').first().textContent();
  // The same copy is offered by the classic page in the same browser (shared device-copy key).
  const c=await school.open('/');await saved(c);assert.ok(!(await c.locator('#recovered').isHidden()),'classic page lists the copy too');await c.close();
  await a.locator('#recoveredList button').first().click();assert.ok(await saved(a));
  assert.ok(await serverHas(user,'DEV-A school copy'),'restored copy saved');
  const copy=await a.evaluate(u=>localStorage.getItem('cssworkbench.v1.'+u+'.device-copy'),user);
  assert.ok(copy.includes('HOME-B'),'the replaced version is kept as a copy');
  assert.deepEqual(school.errors,[]);await school.ctx.close();
  return {offered:label.trim()};
});

await check('7 session expiry and sign-in again keep the work',async()=>{
  const user=await newUser(),pr=await profile();const p=await pr.open('/v2/');await login(p,user);await saved(p);const [l]=await lessons(p);
  await pr.ctx.clearCookies();
  await v2edit(p,l.key,'h1{color:plum} /* E1 after expiry */');
  await p.waitForFunction(()=>!document.querySelector('#auth').hidden,null,{timeout:20000});   // 401 → reload → sign-in form
  const draft=await p.evaluate(u=>Object.keys(localStorage).some(k=>k.startsWith('cssworkbench.v1.'+u+'.draft.')&&localStorage.getItem(k).includes('E1 after expiry')),user);
  assert.ok(draft,'draft survives the expired session');
  await login(p,user);assert.ok(await saved(p));assert.ok(await serverHas(user,'E1 after expiry'),'saved after signing in again');
  await pr.ctx.close();
  return {};
});

await check('8 classic and React tabs open together never silently overwrite',async()=>{
  const user=await newUser(),pr=await profile();
  const c=await pr.open('/');await login(c,user);await saved(c);
  const v=await pr.open('/v2/');assert.ok(await saved(v));
  const [l1,l2]=await lessons(c);
  await classicEdit(c,l1.hash,'h1{color:olive} /* TAB-classic same lesson */');assert.ok(await saved(c));
  await v2edit(v,l2.key,'p{color:gray} /* TAB-react other lesson */');
  await v2edit(v,l1.key,'h1{color:maroon} /* TAB-react same lesson */');
  assert.ok(await saved(v,25000),'React tab settles');
  const s=await server(user);
  assert.ok(String(s.original.code[l2.key]).includes('TAB-react other lesson'),'non-overlapping edit merged');
  const winner=String(s.original.code[l1.key]),loser=winner.includes('TAB-classic')?'TAB-react same lesson':'TAB-classic same lesson';
  const copy=await v.evaluate(u=>localStorage.getItem('cssworkbench.v1.'+u+'.device-copy')||'',user);
  assert.ok(copy.includes(loser),'the other version of the same lesson is kept as a recovery copy');
  assert.ok(!(await v.locator('#recovered').isHidden()),'and offered to the student');
  // Signing out in one tab signs out the other (shared identity key), so no tab keeps writing for an old session.
  await v.click('#profileButton');await v.click('#logout');await c.waitForFunction(()=>!document.querySelector('#auth').hidden,null,{timeout:20000});
  assert.deepEqual(pr.errors,[]);await pr.ctx.close();
  return {serverKept:winner.match(/TAB-\w+/)[0],copyKept:loser};
});

await browser.close();await stack.close();
console.log(failed?failed+' check(s) FAILED':'ALL PASS');process.exit(failed?1:0);
