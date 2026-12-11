// Phase 2 (ordinary quizzes) of the React interface: the same action sequence is played on the classic page and on
// /v2/ with two fresh synthetic accounts, and every observation (screen and server) must be equal. Plus content
// parity for every quiz, teacher awards, and both interfaces on one account. Local stack only.
//   WORKBENCH_LOCAL_TEST_URL=postgres://postgres@127.0.0.1:PORT/postgres NODE_PATH=... CHROME_PATH=... node tests/v2-phase2.mjs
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
const newUser=async()=>{const user='qa_p2_'+randomBytes(3).toString('hex');const r=await stack.call({action:'register',username:user,password:pass,confirmation:pass},{ip:'10.12.0.'+(++n)});assert.equal(r.status,200);return user;};
const server=async user=>(await stack.sql('SELECT original,revision FROM progress WHERE student=$1',[user])).rows[0]?.original??{done:{},answers:{}};
const until=async(f,ms=20000)=>{const end=Date.now()+ms;while(Date.now()<end){if(await f())return true;await new Promise(r=>setTimeout(r,200));}return false;};

async function session(user,path){
  const ctx=await browser.newContext({viewport:{width:1366,height:768},serviceWorkers:'block'});
  const p=await ctx.newPage();p.on('pageerror',e=>errors.push(path+': '+e.message));
  await p.goto(stack.origin+path);await p.fill('#username',user);await p.fill('#password',pass);await p.click('#submitAuth');
  await p.waitForFunction(()=>!document.querySelector('#app').hidden);await saved(p);
  return {ctx,p,ui:path.startsWith('/classic/')?'classic':'v2'};
}
const saved=p=>p.waitForFunction(()=>document.querySelector('#sync').textContent==='Barcha o‘zgarishlar saqlandi'&&document.querySelector('#pending').hidden,null,{timeout:20000});
const Q={classic:{card:'#quiz .q',fb:'.q-fb'},v2:{card:'#quiz .v2-q',fb:'.v2-qfb'}};
async function open(s,hash){
  await s.p.evaluate(h=>{location.hash=h;},hash);
  await s.p.waitForFunction(sel=>document.querySelector(sel)&&!document.querySelector(sel).closest('[hidden]'),Q[s.ui].card,{timeout:20000});
  await s.p.waitForTimeout(100);
}
// What a student sees, in the same shape for both interfaces.
const observe=s=>s.p.evaluate(({card,fb})=>{
  const cards=[...document.querySelectorAll(card)];
  return {cards:cards.map(c=>({s:c.dataset.s,fb:(c.querySelector(fb)&&!c.querySelector(fb).hidden?c.querySelector(fb).textContent:''),
    checked:[...c.querySelectorAll('input[type=radio]')].findIndex(i=>i.checked)})),
    status:document.querySelector('#qStatus').textContent,statusS:document.querySelector('#qStatus').dataset.s,
    button:document.querySelector('#qBtn').textContent,percent:document.querySelector('#percent').textContent};
},Q[s.ui]);
const choose=(s,qi,oi)=>s.p.check(Q[s.ui].card+'[data-q="'+qi+'"] input[value="'+oi+'"]',{force:true});
const check=s=>s.p.click('#qBtn');

async function check_(name,fn){
  const started=Date.now();
  try{const detail=await fn();console.log(JSON.stringify({check:name,result:'PASS',ms:Date.now()-started,...detail}));}
  catch(e){failed++;console.log(JSON.stringify({check:name,result:'FAIL',ms:Date.now()-started,error:e.message.split('\n')[0]}));}
}

const probe=await session(await newUser(),'/classic/');
const quizzes=await probe.p.evaluate(()=>[...window.TOPICS,...htmlTopics].flatMap(T=>T.steps.map((s,i)=>({s,i})).filter(x=>x.s.questions)
  .map(x=>({topic:T.id,hash:T.id+'-'+(x.i+1),key:T.id+'/'+x.s.id,answers:x.s.questions.map(q=>q.answer),options:x.s.questions.map(q=>q.options.length),last:x.i===T.steps.length-1}))));
await probe.ctx.close();

await check_('every quiz shows the same questions, options, explanations and highlighted code',async()=>{
  const user=await newUser(),c=await session(user,'/classic/'),v=await session(user,'/');
  const content=async(s)=>s.p.evaluate(card=>[...document.querySelectorAll(card)].map(c=>({
    q:c.querySelector('[id^=qt]').textContent,code:c.querySelector('pre')?.innerHTML??null,
    options:[...c.querySelectorAll('label')].map(l=>l.textContent.trim())})),Q[s.ui].card);
  for(const q of quizzes){await open(c,q.hash);await open(v,q.hash);assert.deepEqual(await content(v),await content(c),q.key);}
  await c.ctx.close();await v.ctx.close();
  return {quizzes:quizzes.length};
});

await check_('the same answers give the same results, statuses, buttons and saved state',async()=>{
  const quiz=quizzes.find(q=>!q.last&&q.answers.length>=2&&!q.topic.startsWith('html-'));
  const wrong=i=>(quiz.answers[i]+1)%quiz.options[i];
  const runs={};
  for(const path of ['/classic/','/']){
    const user=await newUser(),s=await session(user,path),obs=[];const snap=async label=>{await saved(s.p);const srv=await server(user);
      obs.push({label,...await observe(s),done:!!srv.done?.[quiz.key],answers:srv.answers?.[quiz.key]??null});};
    await open(s,quiz.hash);await snap('open');
    await check(s);await snap('check with nothing chosen');
    await choose(s,0,wrong(0));await snap('first answer wrong');
    for(let i=1;i<quiz.answers.length;i++)await choose(s,i,quiz.answers[i]);
    await check(s);await snap('check: one wrong');
    await choose(s,0,quiz.answers[0]);await snap('corrected (result cleared)');
    await check(s);await snap('check: all correct');
    await choose(s,1,wrong(1));await snap('changed after pass (completion cleared)');
    await choose(s,1,quiz.answers[1]);await check(s);await snap('passed again');
    await s.p.reload();await s.p.waitForFunction(()=>!document.querySelector('#app').hidden);await open(s,quiz.hash);await snap('reopened (silent check)');
    await check(s);const next=await s.p.evaluate(()=>location.hash);obs.push({label:'next',hash:next});
    runs[s.ui]=obs;await s.ctx.close();
  }
  for(let i=0;i<runs.classic.length;i++)assert.deepEqual(runs.v2[i],runs.classic[i],runs.classic[i].label);
  assert.equal(runs.v2.find(o=>o.label==='check: all correct').done,true);
  assert.equal(runs.v2.find(o=>o.label==='changed after pass (completion cleared)').done,false);
  return {quiz:quiz.key,steps:runs.classic.length};
});

await check_('teacher awards: same notice, and a new choice keeps the award in both interfaces',async()=>{
  const quiz=quizzes.find(q=>!q.topic.startsWith('html-')&&q.answers.length>=2);
  const tc=(await stack.call({action:'teacherLogin',username:'teacher',password:stack.teacherPassword},{ip:'10.12.9.9'})).cookie;
  const runs={};
  for(const path of ['/classic/','/']){
    const user=await newUser();
    await stack.call({action:'saveProgress',expectedUser:user,revision:0,state:{done:{},code:{},answers:{}}},{cookie:(await stack.call({action:'login',username:user,password:pass},{ip:'10.12.8.'+(++n)})).cookie,ip:'10.12.8.'+n});
    const d=(await stack.call({action:'teacherDetail',username:user},{cookie:tc,ip:'10.12.9.9'})).body;
    const e=await stack.call({action:'teacherEdit',username:user,revision:d.revision,edits:{[quiz.key]:true}},{cookie:tc,ip:'10.12.9.9'});assert.equal(e.status,200,JSON.stringify(e.body));
    const s=await session(user,path),obs=[];const snap=async label=>{await saved(s.p);const srv=await server(user);obs.push({label,...await observe(s),done:!!srv.done?.[quiz.key]});};
    await open(s,quiz.hash);await snap('awarded, opened');
    await choose(s,0,(quiz.answers[0]+1)%quiz.options[0]);await snap('student chooses');
    await check(s);await snap('student checks');
    runs[s.ui]=obs;await s.ctx.close();
  }
  for(let i=0;i<runs.classic.length;i++)assert.deepEqual(runs.v2[i],runs.classic[i],runs.classic[i].label);
  assert.match(runs.v2[0].status,/^O‘qituvchi bu testni bajarilgan deb belgilagan\./);
  return {status:runs.v2[0].status};
});

await check_('answers chosen in one interface are there in the other (same account)',async()=>{
  const quiz=quizzes.find(q=>q.topic.startsWith('html-'))??quizzes[0];
  const user=await newUser(),v=await session(user,'/');
  await open(v,quiz.hash);for(let i=0;i<quiz.answers.length;i++)await choose(v,i,quiz.answers[i]);await check(v);await saved(v.p);
  const fromV2=await observe(v);await v.ctx.close();
  const c=await session(user,'/classic/');await open(c,quiz.hash);const inClassic=await observe(c);
  assert.deepEqual(inClassic.cards.map(x=>x.checked),quiz.answers);assert.equal(inClassic.statusS,'pass');assert.equal(inClassic.percent,fromV2.percent);
  await choose(c,0,(quiz.answers[0]+1)%quiz.options[0]);await saved(c.p);await c.ctx.close();
  const v2=await session(user,'/');await open(v2,quiz.hash);const back=await observe(v2);
  assert.equal(back.cards[0].checked,(quiz.answers[0]+1)%quiz.options[0]);assert.equal(back.statusS,'idle');
  assert.equal(!!(await server(user)).done?.[quiz.key],false);
  await v2.ctx.close();
  return {quiz:quiz.key};
});

await check_('quiz screens report the classic quiz activity context',async()=>{
  const user=await newUser(),v=await session(user,'/');const quiz=quizzes[0];
  await open(v,quiz.hash);
  const ctx=await v.p.evaluate(()=>window.wbV2Debug.context());
  assert.deepEqual(ctx,{view:'quiz',course:quiz.topic.startsWith('html-')?'html':'css',lesson:quiz.key});
  await v.ctx.close();return {};
});

await check_('no page errors',async()=>{assert.deepEqual(errors,[]);return {};});
await browser.close();await stack.close();
if(failed){console.log(failed+' check(s) FAILED');process.exit(1);}
