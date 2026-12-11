// Phase 5 (teacher dashboard) in /v2/: the dashboard shell (web2/integrated/admin.html) around public/admin.html's
// elements, with the classic scripts unchanged. The teacher suites run against it with WB_ADMIN_PATH=/v2/admin.html; this adds what they do not cover:
// same content as the classic dashboard, readable skin, links staying in /v2/ (both ways with the leaderboard),
// update detection meta, noindex. Local stack, synthetic accounts.
//   WORKBENCH_LOCAL_TEST_URL=postgres://postgres@127.0.0.1:PORT/postgres NODE_PATH=... CHROME_PATH=... node tests/v2-phase5.mjs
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
let failed=0;
const errors=[];
const keys=Object.keys(solutions),users=[];
for(let i=0;i<5;i++){
  const user='qa_p5_'+i+'_'+randomBytes(2).toString('hex'),ip='10.15.'+i+'.1';
  const r=await stack.call({action:'register',username:user,password:pass,confirmation:pass},{ip});
  const state={done:{},code:{},answers:{}};for(const k of keys.slice(0,i*7))state.done[k]=true,state.code[k]=solutions[k];
  await stack.call({action:'saveProgress',expectedUser:user,state,revision:r.body.revision??0},{cookie:r.cookie,ip});users.push(user);
}
async function check(name,fn){
  const started=Date.now();
  try{const detail=await fn();console.log(JSON.stringify({check:name,result:'PASS',ms:Date.now()-started,...detail}));}
  catch(e){failed++;console.log(JSON.stringify({check:name,result:'FAIL',ms:Date.now()-started,error:e.message.split('\n').slice(0,process.env.VERBOSE?40:1).join(' | ')}));}
}
const ctx=await browser.newContext({viewport:{width:1366,height:900},serviceWorkers:'block'});
const open=async path=>{const p=await ctx.newPage();p.on('pageerror',e=>errors.push(path+': '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errors.push(path+': '+m.text());});await p.goto(stack.origin+path);return p;};
const signIn=async p=>{await p.evaluate(()=>document.querySelector('[data-go="oquvchilar"]')?.click());if(await p.isVisible('#teacherLogin')){await p.fill('#teacherName','teacher');await p.fill('#teacherPass',stack.teacherPassword);await p.click('#teacherLogin button');}await p.waitForSelector('#cards button',{timeout:60000});};
// Engine-rendered text only: the shell's [data-shell] decorations (roster activity column) are left out.
const content=p=>p.evaluate(()=>({stats:[...document.querySelectorAll('#stats > div')].map(t=>t.textContent),
  cards:[...document.querySelectorAll('#cards > button')].map(b=>[...b.children].filter(c=>!c.hasAttribute('data-shell')).map(c=>c.textContent))}));

let v,c;
await check('the /v2/ dashboard shows the same class overview and student cards as the classic one',async()=>{
  v=await open('/admin.html');await signIn(v);c=await open('/classic/admin.html');await signIn(c);
  await v.waitForTimeout(500);await c.waitForTimeout(500);
  const a=await content(v),b=await content(c);assert.deepEqual(a,b);assert.equal(a.cards.length,users.length);
  return {cards:a.cards.length};
});

await check('student detail and activity views open from the same hash routes',async()=>{
  const id=await v.$eval('#cards button',b=>b.innerText.split('\n')[0]);
  await v.click('#cards button');await v.waitForFunction(()=>location.hash.startsWith('#oquvchi/'));
  const hash=await v.evaluate(()=>location.hash);
  await c.evaluate(h=>{location.hash=h;},hash);await c.waitForTimeout(800);await v.waitForTimeout(800);
  const detail=p=>p.evaluate(()=>['detail','recovery'].map(id=>document.getElementById(id).textContent.replace(/\s+|←/g,'').replace(/\d{1,2}:\d{2}(:\d{2})?/g,'T')));
  await v.waitForSelector('#detail:not([hidden])');const [dv,dc]=[await detail(v),await detail(c)];
  for(const i of [0,1]){const a=dv[i],b=dc[i];let k=0;while(k<a.length&&a[k]===b[k])k++;assert.equal(a,b,['#detail','#recovery'][i]+' differs at '+k+': '+a.slice(k-40,k+60)+' ≠ '+b.slice(k-40,k+60));}
  return {hash,first:id};
});

await check('skin: Serenity surfaces with the classic chart colours, readable contrast, one appearance, noindex, update meta',async()=>{
  const look=await v.evaluate(()=>{const s=getComputedStyle(document.documentElement);const g=n=>s.getPropertyValue(n).trim();
    return {card:g('--card'),text:g('--text'),s1:g('--s1'),h3:g('--h3'),ok:g('--ok'),font:getComputedStyle(document.body).fontFamily,
      robots:[...document.querySelectorAll('meta[name=robots]')].map(m=>m.content),version:document.querySelector('meta[name=wb-version]').content};});
  assert.equal(look.card,'#1f1f28');assert.equal(look.text,'#dcd7ba');
  assert.deepEqual([look.s1,look.h3,look.ok],['#338ced','#519ced','#0aac23'],'classic dark chart colours kept');
  assert.match(look.font,/Inter Variable/);assert.ok(look.robots.length&&look.robots.every(r=>/noindex/.test(r)),'noindex');
  const version=JSON.parse(await (await fetch(stack.origin+'/version.json')).text()).version;assert.equal(look.version,version);
  // The light/dark preference does not change the skin.
  await v.emulateMedia({colorScheme:'light'});assert.equal(await v.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--card').trim()),'#1f1f28');
  await v.emulateMedia({colorScheme:'dark'});
  return {};
});

await check('links use the canonical pages: home, leaderboard, and the leaderboard’s student links back to the dashboard',async()=>{
  await v.goto(stack.origin+'/admin.html');await signIn(v);
  await v.waitForSelector('#lbLink:not([hidden])');
  await Promise.all([v.waitForURL(u=>u.pathname==='/leaderboard.html'&&u.search==='?view=teacher'),v.click('#lbLink')]);
  await v.waitForSelector('#board a[href*="admin.html#oquvchi/"]',{timeout:30000});
  await Promise.all([v.waitForURL(u=>u.pathname==='/admin.html'&&/^#oquvchi\/.+\/faollik$/.test(u.hash)),v.click('#board a[href*="admin.html#oquvchi/"] >> nth=0')]);
  await v.goto(stack.origin+'/admin.html');await signIn(v);
  assert.equal(await v.$eval('.t-auth-foot a',a=>a.href),stack.origin+'/','sign-in card links to the student page');
  assert.equal(await v.locator('#tClassic, a:has-text("Klassik interfeys")').count(),0,'no classic-interface link');
  return {};
});

await check('shell: sections switch without requests; sign-in validates, shows busy state and engine errors in the card',async()=>{
  // A fresh context: no teacher session cookie, so the sign-in card shows.
  const own=await browser.newContext({viewport:{width:1366,height:900},serviceWorkers:'block'}),p=await own.newPage();
  p.on('pageerror',e=>errors.push('shell: '+e.message));await p.goto(stack.origin+'/admin.html');
  await p.click('#tSubmit');
  assert.equal(await p.isVisible('#teacherNameErr'),true);assert.equal(await p.getAttribute('#teacherName','aria-invalid'),'true');
  await p.fill('#teacherName','teacher');await p.fill('#teacherPass','wrong-password-1234');
  await p.check('#tShowPass');assert.equal(await p.getAttribute('#teacherPass','type'),'text');
  await p.click('#tSubmit');
  await p.waitForFunction(()=>document.getElementById('notice').textContent.length>0&&document.getElementById('tAuthCard').getAttribute('aria-busy')==='false');
  assert.equal(await p.evaluate(()=>document.getElementById('notice').parentElement.id),'tAuthNotice');
  assert.equal(await p.getAttribute('#teacherPass','type'),'password','typed password hidden again after submit');
  await p.fill('#teacherName','teacher');await p.fill('#teacherPass',stack.teacherPassword);await p.click('#teacherLogin button');
  await p.waitForSelector('#cards button',{state:'attached',timeout:60000});
  let calls=0;p.on('request',r=>{if(r.url().includes('/api/'))calls++;});
  for(const [sec,el] of [['oquvchilar','#cards'],['faollik','#activitySection'],['hisobotlar','#intervalSection'],['sozlamalar','#eventsButton'],['profil','#changeAdmin'],['umumiy','#stats']]){
    if(sec==='profil'){await p.click('#tUserBtn');await p.click('#tUserMenu [data-go="profil"] >> nth=0');}
    else await p.click('.t-nav [data-go="'+sec+'"]');
    assert.equal(await p.isVisible(el),true,sec+' shows '+el);
  }
  assert.equal(calls,0,'switching sections makes no requests');
  assert.equal(await p.evaluate(()=>document.getElementById('notice').parentElement.id),'tAppNotice');
  assert.match(await p.textContent('#tActMirror'),/Faol/,'overview mirrors the live class tiles');
  const rows=await p.$$eval('#cards > button .t-act b',b=>b.length);assert.equal(rows,users.length,'activity column on every roster row');
  await p.click('.t-nav [data-go="oquvchilar"]');await p.click('#cards button');await p.waitForSelector('#detail:not([hidden])');
  assert.equal(await p.getAttribute('.t-nav [data-go="oquvchilar"]','aria-current'),'page');
  await p.click('.t-nav [data-go="faollik"]');await p.waitForSelector('#overview:not([hidden]) #activitySection');
  assert.equal(await p.evaluate(()=>location.hash),'');
  await own.close();return {};
});

await check('no page errors',async()=>{assert.deepEqual(errors,[]);return {};});
await ctx.close();await browser.close();await stack.close();
if(failed){console.log(failed+' check(s) FAILED');process.exit(1);}
