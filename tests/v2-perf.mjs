// Classic page vs integrated /v2/: same stack, same synthetic accounts, same browser, same measurements.
//   WORKBENCH_LOCAL_TEST_URL=postgres://postgres@127.0.0.1:PORT/postgres NODE_PATH=... CHROME_PATH=... node tests/v2-perf.mjs [--quick]
// Writes docs/frontend-2/perf/phase0.json. API responses are delayed by LATENCY ms (default 120) to model the hosted
// function and database; static files are local, so load times are lower bounds and only the comparison is meaningful.
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {randomBytes} from 'node:crypto';
import {startStack} from './v2-stack.mjs';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const solutions=JSON.parse(await fs.readFile(new URL('./reference-solutions.json',import.meta.url),'utf8'));

const quick=process.argv.includes('--quick'),REPS=quick?1:3,CPUS=[1,4],LATENCY=Number(process.env.LATENCY??120);
const stack=await startStack({latency:LATENCY});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--enable-precise-memory-info']});
const median=a=>{const s=[...a].sort((x,y)=>x-y);return s.length?Math.round(s[Math.floor((s.length-1)/2)]*10)/10:null;};
const pctl=(a,p)=>{const s=[...a].sort((x,y)=>x-y);return s.length?Math.round(s[Math.min(s.length-1,Math.floor(p*s.length))]*10)/10:null;};
const UI={classic:'/classic/',v2:'/'};
const pass='synthetic-'+randomBytes(6).toString('hex');

// Synthetic class: 30 students with some progress, so the leaderboard and teacher dashboard have realistic content.
const keys=Object.keys(solutions);
for(let i=0;i<30;i++){
  const user='qa_perf_'+String(i).padStart(2,'0'),ip='10.9.'+i+'.1';
  const r=await stack.call({action:'register',username:user,password:pass,confirmation:pass},{ip});
  const n=(i*7)%keys.length,state={done:{},code:{},answers:{}};
  for(const k of keys.slice(0,n)){state.done[k]=true;state.code[k]=solutions[k];}
  await stack.call({action:'saveProgress',expectedUser:user,state,revision:r.body.revision??0},{cookie:r.cookie,ip});
}
const MAIN='qa_perf_05';   // has progress in several topics

async function session({cpu,cookies}={}){
  const ctx=await browser.newContext({viewport:{width:1366,height:768},serviceWorkers:'block'});
  if(cookies)await ctx.addCookies(cookies);
  const page=await ctx.newPage();
  const cdp=await ctx.newCDPSession(page);
  await cdp.send('Network.enable');await cdp.send('Performance.enable');
  if(cpu>1)await cdp.send('Emulation.setCPUThrottlingRate',{rate:cpu});
  const net={requests:0,bytes:0,api:{},external:0};
  cdp.on('Network.requestWillBeSent',e=>{net.requests++;const u=e.request.url;if(!u.startsWith(stack.origin))net.external++;
    if(u.endsWith('/api/workbench')){try{const a=JSON.parse(e.request.postData).action;net.api[a]=(net.api[a]||0)+1;}catch{}}});
  cdp.on('Network.loadingFinished',e=>{net.bytes+=e.encodedDataLength;});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',d=>d.accept());
  await page.addInitScript(()=>{
    window.__events=[];
    new PerformanceObserver(l=>{for(const e of l.getEntries())if(e.interactionId||e.name==='keydown'||e.name==='input')window.__events.push({name:e.name,duration:e.duration});}).observe({type:'event',durationThreshold:16,buffered:true});
  });
  return {ctx,page,cdp,net,errors,reset(){net.requests=0;net.bytes=0;net.api={};net.external=0;}};
}
const ready=p=>p.waitForFunction(()=>{const s=document.querySelector('#sync');return !document.querySelector('#app').hidden&&s&&s.textContent==='Barcha o‘zgarishlar saqlandi'&&document.querySelector('#pending').hidden&&(window.__ready=performance.now());},null,{timeout:60000,polling:'raf'});
const authReady=p=>p.waitForFunction(()=>!document.querySelector('#auth').hidden&&!document.querySelector('#credentials').inert&&(window.__authReady=performance.now()),null,{timeout:60000,polling:'raf'});
// v2 is "ready" only when React has also painted the home (course cards); the classic page renders its home synchronously.
const painted=(p,ui)=>ui==='v2'?p.waitForFunction(()=>document.querySelector('[data-course="css"]')&&(window.__painted=performance.now()),null,{timeout:60000,polling:'raf'}):p.evaluate(()=>window.__painted=window.__ready);
async function heap(s){await s.cdp.send('HeapProfiler.enable');await s.cdp.send('HeapProfiler.collectGarbage');const h=await s.cdp.send('Runtime.getHeapUsage');
  const m=await s.cdp.send('Performance.getMetrics');const g=k=>m.metrics.find(x=>x.name===k)?.value;
  return {heapMB:Math.round(h.usedSize/1048576*10)/10,nodes:g('Nodes'),listeners:g('JSEventListeners'),documents:g('Documents')};}

const results={latencyMs:LATENCY,reps:REPS,chrome:browser.version(),date:new Date().toISOString(),ui:{}};
let loginCookies=null;
for(const ui of Object.keys(UI)){
  const out=results.ui[ui]={};
  for(const cpu of CPUS){
    const r={coldAuth:[],fcp:[],coldRequests:[],coldKB:[],external:[],loginToReady:[],loginApi:[],warmReady:[],warmRequests:[],warmKB:[],warmApi:[],heap:[],errors:[]};
    for(let rep=0;rep<REPS;rep++){
      // Cold first visit, nobody signed in.
      let s=await session({cpu});
      await s.page.goto(stack.origin+UI[ui]);await authReady(s.page);
      r.coldAuth.push(await s.page.evaluate(()=>window.__authReady));
      r.fcp.push(await s.page.evaluate(()=>performance.getEntriesByName('first-contentful-paint')[0]?.startTime??null));
      r.coldRequests.push(s.net.requests);r.coldKB.push(s.net.bytes/1024);r.external.push(s.net.external);
      // Login to ready (server confirmed, home painted).
      s.reset();
      await s.page.fill('#username',MAIN);await s.page.fill('#password',pass);
      const t0=await s.page.evaluate(()=>{const t=performance.now();document.querySelector('#submitAuth').click();return t;});
      await ready(s.page);await painted(s.page,ui);
      r.loginToReady.push(await s.page.evaluate(t0=>Math.max(window.__ready,window.__painted)-t0,t0));
      r.loginApi.push(JSON.stringify(s.net.api));
      loginCookies=await s.ctx.cookies();
      // Warm reload: signed in, HTTP cache primed (ETag revalidation as on Netlify).
      s.reset();
      await s.page.reload();await ready(s.page);await painted(s.page,ui);
      r.warmReady.push(await s.page.evaluate(()=>Math.max(window.__ready,window.__painted)));
      r.warmRequests.push(s.net.requests);r.warmKB.push(s.net.bytes/1024);r.warmApi.push(JSON.stringify(s.net.api));
      r.heap.push(await heap(s));
      r.errors.push(...s.errors);
      await s.ctx.close();
    }
    out['cpu'+cpu]={
      coldToSignInMs:median(r.coldAuth),fcpMs:median(r.fcp),coldRequests:median(r.coldRequests),coldKB:median(r.coldKB),externalRequests:median(r.external),
      loginToReadyMs:median(r.loginToReady),loginApiCalls:r.loginApi[0],
      warmReloadToReadyMs:median(r.warmReady),warmRequests:median(r.warmRequests),warmKB:median(r.warmKB),warmApiCalls:r.warmApi[0],
      heapMB:median(r.heap.map(h=>h.heapMB)),domNodes:median(r.heap.map(h=>h.nodes)),jsListeners:median(r.heap.map(h=>h.listeners)),errors:[...new Set(r.errors)],
    };
    console.log(ui,'cpu'+cpu,JSON.stringify(out['cpu'+cpu]));
  }
  // Background traffic of an open, idle, signed-in page over 65 s (activity analytics, update check, autosave).
  const s=await session({cookies:loginCookies});
  await s.page.goto(stack.origin+UI[ui]);await ready(s.page);s.reset();
  await s.page.waitForTimeout(quick?35000:65000);
  out.idle={seconds:quick?35:65,requests:s.net.requests,api:s.net.api};
  console.log(ui,'idle',JSON.stringify(out.idle));
  await s.ctx.close();
}

// Interactions, measured the same way in both interfaces (the teacher dashboard in /v2/ once it exists).
const V2_ADMIN=await fs.access(new URL('../public/admin.html',import.meta.url)).then(()=>true,()=>false);
for(const ui of ['classic','v2'])for(const cpu of CPUS){
  const into=results.ui[ui].interactions??={};
  const base=ui==='v2'?'/':'/classic/';
  const s=await session({cpu,cookies:loginCookies});
  const page=s.page;
  await page.goto(stack.origin+base);await ready(page);
  const nav=[],validate=[];
  const lessons=await page.evaluate(()=>TOPICS[0].steps.map((st,i)=>st.questions?-1:i).filter(i=>i>=0).slice(0,6).map(i=>TOPICS[0].id+'-'+(i+1)));
  for(const h of lessons){
    nav.push(await page.evaluate(h=>new Promise(res=>{const t=performance.now();location.hash=h;
      const want=h.split('-').pop()+' / ';   // the new step is shown (both interfaces write "<n> / <total>" in #stepCount)
      const tick=()=>{const ta=document.querySelector('#ta'),c=document.querySelector('#stepCount');if(ta&&ta.offsetParent&&c&&c.textContent.startsWith(want))requestAnimationFrame(()=>res(performance.now()-t));else requestAnimationFrame(tick);};requestAnimationFrame(tick);}),h));
  }
  // Exercise validation with the reference solution of each lesson.
  for(const h of lessons.slice(0,4)){
    await page.evaluate(h=>{location.hash=h;},h);await page.waitForTimeout(150);
    const key=await page.evaluate(()=>{const [t,n]=location.hash.slice(1).split(/-(?=\d+$)/);const T=TOPICS.find(x=>x.id===t);return T.id+'/'+T.steps[n-1].id;});
    if(!solutions[key])continue;
    await page.fill('#ta',solutions[key]);await page.waitForTimeout(200);
    validate.push(await page.evaluate(()=>new Promise(res=>{const t=performance.now();document.querySelector('#checkBtn').click();
      requestAnimationFrame(()=>requestAnimationFrame(()=>res(performance.now()-t)));})));
  }
  // Editor: 60 keystrokes; Event Timing durations (input delay + handler + next paint).
  await page.evaluate(h=>{location.hash=h;},lessons[1]);await page.waitForTimeout(300);
  await page.click('#ta');await page.keyboard.press('Control+End');
  await page.evaluate(()=>{window.__events=[];});
  await page.keyboard.type('\n.extra { color: rebeccapurple; padding: 12px 16px; margin: 0; }',{delay:40});
  await page.waitForTimeout(800);
  const ev=(await page.evaluate(()=>window.__events)).filter(e=>e.name==='keydown'||e.name==='keypress'||e.name==='input').map(e=>e.duration);
  // Leaderboard page.
  const lb=performance.now();
  await page.goto(stack.origin+base+'leaderboard.html');
  await page.waitForFunction(()=>/o‘quvchi ·/.test(document.querySelector('#subtitle').textContent),null,{timeout:30000});
  const leaderboardMs=performance.now()-lb;
  await page.evaluate(()=>{window.__events=[];});
  await page.click('#search');await page.keyboard.type('perf_1',{delay:60});await page.waitForTimeout(500);
  const lbEv=(await page.evaluate(()=>window.__events)).map(e=>e.duration);
  await s.ctx.close();
  function summary(){return {
    lessonNavigationMs:{median:median(nav),max:Math.max(...nav)},
    validationMs:{median:median(validate),max:Math.max(...validate)},
    editorEventMs:{count:ev.length,p50:pctl(ev,.5),p95:pctl(ev,.95),max:ev.length?Math.max(...ev):null,note:'only events slower than 16 ms are reported by Event Timing'},
    leaderboardPageMs:Math.round(leaderboardMs),leaderboardSearchEventMaxMs:lbEv.length?Math.max(...lbEv):0};}
  // Teacher dashboard.
  const t=await session({cpu});
  const t0=performance.now();
  if(ui==='v2'&&!V2_ADMIN){await t.ctx.close();into['cpu'+cpu]=summary();console.log(ui+' interactions cpu'+cpu,JSON.stringify(into['cpu'+cpu]));continue;}
  await t.page.goto(stack.origin+base+'admin.html');await t.page.fill('#teacherName','teacher');await t.page.fill('#teacherPass',stack.teacherPassword);
  await t.page.evaluate(()=>document.querySelector('[data-go="oquvchilar"]')?.click());   // /v2/ dashboard section; no-op on the classic page
  await t.page.click('#teacherLogin button');await t.page.waitForSelector('#cards button',{timeout:60000});
  const teacherMs=performance.now()-t0;
  await t.page.evaluate(()=>{window.__events=[];});
  const q0=performance.now();await t.page.fill('#query','qa_perf_1');
  await t.page.waitForFunction(()=>[...document.querySelectorAll('#cards button')].every(b=>b.textContent.includes('qa_perf_1')),null,{timeout:10000});
  const filterMs=performance.now()-q0;
  const teacherApi={...t.net.api};
  await t.ctx.close();
  into['cpu'+cpu]={...summary(),
    teacherLoginToCardsMs:Math.round(teacherMs),teacherFilterMs:Math.round(filterMs),teacherApiCalls:teacherApi,
  };
  console.log(ui+' interactions cpu'+cpu,JSON.stringify(into['cpu'+cpu]));
}
results.v2Bundle=await bundle();
async function bundle(){
  const {gzipSync}=await import('node:zlib');const dir=new URL('../public/v2/assets/',import.meta.url);const out={};
  for(const f of await fs.readdir(dir)){if(!/\.(js|css)$/.test(f))continue;const b=await fs.readFile(new URL(f,dir));out[f]={kb:Math.round(b.length/102.4)/10,gzipKB:Math.round(gzipSync(b).length/102.4)/10};}
  return out;
}
await fs.mkdir(new URL('../docs/frontend-2/perf/',import.meta.url),{recursive:true});
await fs.writeFile(new URL('../docs/frontend-2/perf/'+(process.env.PERF_NAME||'phase0')+(quick?'-quick':'')+'.json',import.meta.url),JSON.stringify(results,null,2)+'\n');
await browser.close();await stack.close();
console.log('done');
