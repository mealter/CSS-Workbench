// Phase 1 (read-only screens) of the React interface, compared field by field with the classic page on the same
// synthetic account, against the local stack. Prints one JSON line per check; exit 1 on any failure.
//   WORKBENCH_LOCAL_TEST_URL=postgres://postgres@127.0.0.1:PORT/postgres NODE_PATH=... CHROME_PATH=... node tests/v2-phase1.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {randomBytes} from 'node:crypto';
import {startStack} from './v2-stack.mjs';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const solutions=JSON.parse(await fs.readFile(new URL('./reference-solutions.json',import.meta.url),'utf8'));
const htmlSolutions=JSON.parse(await fs.readFile(new URL('./html-reference-solutions.json',import.meta.url),'utf8'));

const stack=await startStack();
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
const pass='synthetic-'+randomBytes(6).toString('hex');
let failed=0;

// Synthetic class: 6 students with different progress (CSS lessons, and HTML for MAIN), so every view has content.
const cssKeys=Object.keys(solutions),htmlKeys=Object.keys(htmlSolutions);
const users=[];
for(let i=0;i<6;i++){
  const user='qa_p1_'+i+'_'+randomBytes(2).toString('hex'),ip='10.11.'+i+'.1';
  const r=await stack.call({action:'register',username:user,password:pass,confirmation:pass},{ip});
  const state={done:{},code:{},answers:{}};
  for(const k of cssKeys.slice(0,i*9))state.done[k]=true,state.code[k]=solutions[k];
  if(i===3)for(const k of htmlKeys.slice(0,4))state.done[k]=true;
  await stack.call({action:'saveProgress',expectedUser:user,state,revision:r.body.revision??0},{cookie:r.cookie,ip});
  users.push(user);
}
const MAIN=users[3];

const ctx=await browser.newContext({viewport:{width:1366,height:768},serviceWorkers:'block'});
const errors=[];
const open=async path=>{const p=await ctx.newPage();p.on('pageerror',e=>errors.push(path+': '+e.message));
  p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errors.push(path+': '+m.text());});await p.goto(stack.origin+path);return p;};
const ready=p=>p.waitForFunction(()=>!document.querySelector('#app').hidden&&document.querySelector('#sync').textContent==='Barcha o‘zgarishlar saqlandi',null,{timeout:30000});
const hash=async(p,h)=>{await p.evaluate(h=>{location.hash=h;},h);await p.waitForTimeout(150);};

async function check(name,fn){
  const started=Date.now();
  try{const detail=await fn();console.log(JSON.stringify({check:name,result:'PASS',ms:Date.now()-started,...detail}));}
  catch(e){failed++;console.log(JSON.stringify({check:name,result:'FAIL',ms:Date.now()-started,error:e.message.split('\n')[0]}));}
}

const classic=await open('/classic/');
await classic.fill('#username',MAIN);await classic.fill('#password',pass);await classic.click('#submitAuth');await ready(classic);
const v2=await open('/');await ready(v2);   // same browser profile: the session cookie is shared, as for a real student

await check('course views match the classic page (start step, label, counts, totals)',async()=>{
  const out={};
  for(const course of ['css','html']){
    await hash(classic,'course/'+course);await classic.waitForSelector('#courseView a[data-topic]');
    const c=await classic.$$eval('#courseView article.card:not(.planned)',as=>as.map(a=>{const b=a.querySelector('a[data-topic]'),m=/(\d+) qadamdan (\d+) tasi/.exec(a.textContent);
      return {topic:b.dataset.topic,href:b.getAttribute('href'),label:b.textContent,done:+m[2],total:+m[1],isNew:a.classList.contains('is-new')};}));
    const cTotal=await classic.$eval('#courseView h1 + p',e=>e.textContent);
    const cPlanned=await classic.$$eval('#courseView article.planned h2',hs=>hs.map(h=>h.textContent));
    await hash(v2,'course/'+course);await v2.waitForSelector('a[data-topic]');
    const v=await v2.$$eval('a[data-topic]',as=>as.map(b=>{const w=b.closest('section');
      return {topic:b.dataset.topic,href:b.getAttribute('href'),label:b.textContent,done:+b.dataset.done,total:+b.dataset.total,isNew:[...w.querySelectorAll('[data-tag]')].some(t=>t.textContent==='Yangi')};}));
    const vTotal=await v2.$eval('[data-course-total]',e=>e.textContent);
    const vPlanned=await v2.$$eval('section',ws=>ws.filter(w=>w.textContent.includes('Rejalashtirilgan')).map(w=>w.querySelector('h2.text-h3').textContent));
    // The classic page writes "Qayta koʻrish" with U+02BB in one view and U+2018 in the other; compare letters only.
    const norm=a=>a.map(x=>({...x,label:x.label.replace(/[ʻ‘]/g,"'")}));
    if(JSON.stringify(norm(v))!==JSON.stringify(norm(c)))throw new Error(course+' topics: '+JSON.stringify(norm(v).find((x,i)=>JSON.stringify(x)!==JSON.stringify(norm(c)[i])))+' vs '+JSON.stringify(norm(c).find((x,i)=>JSON.stringify(x)!==JSON.stringify(norm(v)[i]))));assert.equal(vTotal,cTotal,course+' total');assert.deepEqual(vPlanned,cPlanned,course+' planned');
    out[course]={topics:c.length,done:c.reduce((s,t)=>s+t.done,0)};
  }
  return out;
});

await check('topic views match the classic page (sections, steps, done marks, start)',async()=>{
  const topics=await classic.evaluate(()=>[...window.TOPICS,...htmlTopics].map(t=>t.id));
  let steps=0;
  for(const id of topics){
    await hash(classic,id);await classic.waitForSelector('#tvStart');
    const c=await classic.evaluate(()=>({start:document.querySelector('#tvStart').getAttribute('href'),label:document.querySelector('#tvStart').textContent,
      rows:[...document.querySelectorAll('.rowbtn')].map(b=>({i:+b.dataset.i,title:b.querySelector('.rowtitle').textContent,done:b.classList.contains('done')})),
      secs:[...document.querySelectorAll('.sec-no')].map(e=>e.textContent.replace(/[ʻ‘]/g,"'"))}));
    await hash(v2,id);await v2.waitForSelector('a[data-start]');
    const v=await v2.evaluate(()=>({start:document.querySelector('a[data-start]').getAttribute('href'),label:document.querySelector('a[data-start]').textContent,
      rows:[...document.querySelectorAll('a[data-i]')].map(a=>({i:+a.dataset.i,title:a.querySelector('.flex-1').textContent,done:a.dataset.done==='true'})),
      secs:[...document.querySelectorAll('section h2.font-mono')].map(e=>e.textContent.replace(/[ʻ‘]/g,"'"))}));
    assert.equal(v.start,c.start,id+' start');assert.equal(v.label.replace(/[ʻ‘]/g,"'"),c.label.replace(/[ʻ‘]/g,"'"),id+' label');
    assert.deepEqual(v.rows,c.rows,id+' rows');assert.deepEqual(v.secs,c.secs,id+' sections');
    steps+=c.rows.length;
  }
  return {topics:topics.length,steps,doneInClassic:null};
});

await check('progress summary equals the engine total shown in the header',async()=>{
  await hash(v2,'statistika');await v2.waitForSelector('dl[data-course]');
  const r=await v2.evaluate(()=>({header:document.querySelector('#percent').textContent,
    ...Object.fromEntries([...document.querySelectorAll('dl[data-course]')].map(d=>[d.dataset.course,+d.dataset.percentage]))}));
  assert.equal('CSS: '+Number((r.css*100).toFixed(1))+'% · HTML: '+Number((r.html*100).toFixed(1))+'%',r.header);
  assert.ok(r.css>0&&r.html>0,'seeded progress visible');
  const classicHeader=await classic.$eval('#percent',e=>e.textContent);assert.equal(r.header,classicHeader,'same as classic');
  return {header:r.header};
});

await check('routes: classic hash formats, activity context, back/forward, unknown → home, no classic link',async()=>{
  const ctxOf=async h=>{await hash(v2,h);return v2.evaluate(()=>window.wbV2Debug.context());};
  const T=await v2.evaluate(()=>({css:window.TOPICS[0],html:htmlTopics[0]}).css.id);
  const H=await v2.evaluate(()=>htmlTopics[0].id);
  const quizAt=await v2.evaluate(()=>window.TOPICS[0].steps.findIndex(s=>s.questions));
  const firstStep=await v2.evaluate(()=>window.TOPICS[0].steps[0].id);
  assert.deepEqual(await ctxOf('home'),{view:'home',course:null,lesson:null});
  assert.deepEqual(await ctxOf('course/html'),{view:'course',course:'html',lesson:null});
  assert.deepEqual(await ctxOf('course/css'),{view:'course',course:'css',lesson:null});
  assert.deepEqual(await ctxOf(T),{view:'topic',course:'css',lesson:null});
  assert.deepEqual(await ctxOf(H),{view:'topic',course:'html',lesson:null});
  assert.deepEqual(await ctxOf(T+'-1'),{view:'lesson',course:'css',lesson:T+'/'+firstStep});
  const q=await ctxOf(T+'-'+(quizAt+1));assert.equal(q.view,'quiz');
  assert.deepEqual(await ctxOf('weekly/week-1'),{view:'weekly',course:null,lesson:'weekly/week-1'});
  assert.deepEqual(await ctxOf('leaderboard'),{view:'leaderboard',course:null,lesson:null});
  assert.deepEqual(await ctxOf('no-such-topic-99'),{view:'home',course:null,lesson:null});
  await hash(v2,'course/css');await hash(v2,T);await v2.goBack();await v2.waitForSelector('a[data-topic]');
  assert.equal(new URL(v2.url()).hash,'#course/css');await v2.goForward();await v2.waitForSelector('a[data-start]');
  assert.equal(await v2.locator('#classicLink').count(),0,'no classic-interface link');
  return {};
});

await check('class leaderboard at /leaderboard.html: same rows as the retired classic page, skin applied, links stay on the canonical pages',async()=>{
  const read=p=>p.evaluate(()=>({subtitle:document.querySelector('#subtitle').textContent,rows:document.querySelector('#board').innerText}));
  const done=p=>p.waitForFunction(()=>/o‘quvchi ·/.test(document.querySelector('#subtitle').textContent),null,{timeout:30000});
  const cl=await open('/classic/leaderboard.html');await done(cl);const a=await read(cl);
  const lb=await open('/leaderboard.html');await done(lb);const b=await read(lb);
  assert.deepEqual(b,a,'same content');
  assert.ok(a.rows.includes(MAIN),'student listed');
  const look=await lb.evaluate(()=>({bg:getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(),theme:getComputedStyle(document.querySelector('#theme')).display,
    font:getComputedStyle(document.body).fontFamily,robots:document.querySelector('meta[name=robots]')?.content??null,version:document.querySelector('meta[name=wb-version]').content}));
  assert.equal(look.bg,'#16161d');assert.equal(look.theme,'none');assert.match(look.font,/Inter Variable/);assert.equal(look.robots,null,'indexable like the classic leaderboard');
  const version=JSON.parse(await (await fetch(stack.origin+'/version.json')).text()).version;assert.equal(look.version,version,'update detection meta');
  await Promise.all([lb.waitForURL(u=>u.pathname==='/'),lb.click('#home')]);
  await lb.goto(stack.origin+'/leaderboard.html');await done(lb);
  const weekly=await lb.$('#weeklyLink:not([hidden])');
  if(weekly){await Promise.all([lb.waitForURL(u=>u.pathname==='/'&&u.hash==='#leaderboard'),weekly.click()]);}
  await cl.close();await lb.close();
  return {subtitle:a.subtitle,weeklyLinkChecked:!!weekly};
});

await check('hashed assets are immutable and are not requested again on reload; pages revalidate',async()=>{
  const r=await fetch(stack.origin+'/');const html=await r.text();
  assert.equal(r.headers.get('cache-control'),'no-cache');
  const asset=/\/v2\/assets\/index-[\w-]{8}\.js/.exec(html)[0];
  assert.equal((await fetch(stack.origin+asset)).headers.get('cache-control'),'public, max-age=31536000, immutable');
  const vj=await fetch(stack.origin+'/version.json');assert.notEqual(vj.headers.get('cache-control'),'public, max-age=31536000, immutable');
  const p=await open('/');await ready(p);
  const before={...stack.stats.paths};await p.reload();await ready(p);
  const again=Object.keys(stack.stats.paths).filter(k=>k.startsWith('/v2/assets/')&&stack.stats.paths[k]!==before[k]);
  assert.deepEqual(again,[],'no asset re-requested');
  assert.ok(stack.stats.paths['/index.html']>before['/index.html'],'page revalidated');
  await p.close();
  return {asset};
});

await check('no page errors',async()=>{assert.deepEqual(errors,[]);return {};});

await ctx.close();await browser.close();await stack.close();
if(failed){console.log(failed+' check(s) FAILED');process.exit(1);}
