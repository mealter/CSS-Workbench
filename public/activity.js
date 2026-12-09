'use strict';
// Educational activity inside Web Workbench only. Records durations per 5-minute slot and a few counters:
// no keystrokes, no code, no mouse coordinates, no other sites or applications, no device fingerprint.
// Completely independent of coursework saving: every failure here is swallowed.
(function(root){
const SLOT=300000,            // bucket size (server merges and caps every slot at 300 s across tabs/devices)
  IDLE_AFTER=120000,          // no meaningful interaction for 120 s → idle (reading/thinking time allowed)
  AWAY_GRACE=8000,            // a shorter loss of focus is treated as a continuation, not as away
  PAUSE_AFTER=1800000,        // 30 min of continuous idle or away → stop counting and reporting (sustained absence)
  CODING_WINDOW=45000,        // active time within 45 s of an editor change is coding time
  MAX_GAP_VISIBLE=30000,      // longer gaps between clock samples = suspended/asleep → not counted
  MAX_GAP_HIDDEN=200000,      // hidden tabs are throttled by browsers (timers ~1/min)
  // Uploading is separate from measuring: time is measured continuously and kept per slot on the device;
  // only the upload cadence below is coarse, to keep hosting usage low.
  REPORT_EVERY=300000,        // routine upload about every 5 minutes (±30 s jitter)
  REPORT_JITTER=30000,
  FIRST_REPORT=30000,         // first upload 30 s after the page starts (a quick reload sends nothing extra)
  RETRY_BASE=60000,           // failed upload: 60 s, doubling, at most 15 minutes
  RETRY_MAX=900000,
  OFF_HOLD=12*3600000;        // switched off by the teacher / monthly limit: ask again after 12 hours
const QUIZ_VIEWS=new Set(['quiz','weekly']);

// Pure accounting core. `t` is monotonic time (performance.now()); `wall0` maps it to the page clock.
// `covered()` says another tab of this browser is in use right now: this tab's away time is then not counted
// (it is the same wall time, already counted by the tab the student is using).
function createActivityCore({now,wall0,context,covered}){
  const t0=now();
  let last=t0,lastInteraction=t0,lastEdit=-Infinity,present=true,awayAt=null,align=0,dirty=false;
  let slots=new Map(),visits=[];
  const clock=t=>wall0+(t-t0);
  function classify(t){
    const graceEnd=!present&&awayAt!==null?awayAt+AWAY_GRACE:Infinity;
    if(t>=graceEnd)return t<awayAt+PAUSE_AFTER?{cat:'away',until:awayAt+PAUSE_AFTER}:{cat:null,until:Infinity};
    const activeEnd=lastInteraction+IDLE_AFTER;
    if(t<activeEnd){
      const ctx=context()||{};
      if(ctx.view==='lesson'&&t<lastEdit+CODING_WINDOW)return {cat:'coding',course:ctx.course,until:Math.min(lastEdit+CODING_WINDOW,activeEnd,graceEnd)};
      return {cat:QUIZ_VIEWS.has(ctx.view)?'quiz':ctx.view==='lesson'?'reading':'other',course:ctx.course,until:Math.min(activeEnd,graceEnd)};
    }
    if(t<activeEnd+PAUSE_AFTER)return {cat:'idle',until:Math.min(activeEnd+PAUSE_AFTER,graceEnd)};
    return {cat:null,until:graceEnd};
  }
  const key=w=>Math.floor((w+align)/SLOT)*SLOT-align;
  function bucket(k){if(!slots.has(k))slots.set(k,{a:0,c:0,r:0,q:0,o:0,i:0,w:0,h:0,s:0,v:0,p:0});return slots.get(k);}
  function add(from,to,{cat,course}){
    let w=clock(from);const end=clock(to);
    while(w<end){
      const k=key(w),stop=Math.min(end,k+SLOT),d=stop-w,b=bucket(k);
      if(cat==='idle')b.i+=d;else if(cat==='away')b.w+=d;
      else{b.a+=d;b[{coding:'c',reading:'r',quiz:'q',other:'o'}[cat]]+=d;if(course==='html')b.h+=d;else if(course==='css')b.s+=d;}
      dirty=true;w=stop;
    }
  }
  function advance(t=now()){
    if(t<=last)return;
    // A long silent gap means the page was suspended (sleep, frozen tab, closed lid): never count it.
    if(t-last>(present?MAX_GAP_VISIBLE:MAX_GAP_HIDDEN)){last=t;return;}
    let from=last,shadow=null;
    while(from<t){
      const c=classify(from),to=Math.min(t,c.until);
      if(c.cat==='away'&&shadow===null)shadow=!!(covered&&covered());
      if(c.cat&&!(c.cat==='away'&&shadow))add(from,to,c);
      from=to;
    }
    last=t;
  }
  function live(t=now()){
    const c=classify(t).cat;
    if(c==='idle'||c==='away')return c;
    if(c)return 'active';
    return 'paused';
  }
  function round(b){
    const r=Math.round,c=r(b.c),q=r(b.q),rd=r(b.r),o=r(b.o),a=c+q+rd+o;
    let i=r(b.i),w=r(b.w);
    if(a+i+w>SLOT){w=Math.max(0,SLOT-a-i);i=Math.min(i,SLOT-a);}
    const h=Math.min(a,r(b.h)),s=Math.min(a-h,r(b.s)),v=Math.min(100,b.v),p=Math.min(v,b.p);
    return [a,c,rd,q,o,i,w,h,s,v,p];
  }
  function serialize(){
    return [...slots].map(([k,b])=>[Math.round(k),...round(b)]).filter(s=>s.slice(1).some(Boolean));
  }
  return {
    advance,live,classify,clock:()=>clock(now()),
    interact(t=now()){advance(t);lastInteraction=t;},
    edit(t=now()){advance(t);lastInteraction=lastEdit=t;},
    presence(isPresent,t=now()){
      advance(t);
      if(isPresent===present)return;
      present=isPresent;
      if(present){awayAt=null;lastInteraction=t;}else awayAt=t;
    },
    visit(step,t=now()){visits.push([Math.round(clock(t)),step]);dirty=true;},
    check(ok,t=now()){const b=bucket(key(clock(t)));b.v++;if(ok)b.p++;dirty=true;},
    setAlign(value){align=((value%SLOT)+SLOT)%SLOT;},
    get present(){return present;},
    // Non-destructive copy for crash recovery; drain() hands the accrual over to a batch.
    peek(){return {slots:serialize(),visits:visits.slice()};},
    drain(){const out={slots:serialize(),visits};slots=new Map();visits=[];dirty=false;return out;},
    get dirty(){return dirty;}
  };
}

const uuid=()=>crypto.randomUUID();
function createActivityTracker({prefix,context,editor,request,notice}){
  let core=null,user='',tab='',storeKey='',queue=[],timer=0,sending=null,lastSent=-Infinity,reported='',retryAt=0,failures=0;
  let releaseLock=null,stopped=true,lastPersist=0,pausedReported=false,disabled=false,due=0,startedAt=0,period=REPORT_EVERY,backlog=false;
  const offKey=()=>prefix+user+'.activity-off';
  function switchedOff(){try{const at=Number(localStorage.getItem(offKey()));return at>0&&Date.now()-at<OFF_HOLD&&at<=Date.now()+60000;}catch{return false;}}
  const perf=()=>performance.now();
  const listeners=[];
  const on=(target,type,fn,opts)=>{target.addEventListener(type,fn,opts);listeners.push(()=>target.removeEventListener(type,fn,opts));};
  const safe=fn=>(...args)=>{try{return fn(...args);}catch{/* analytics never interrupt the student */}};
  const isPresent=()=>document.visibilityState==='visible'&&document.hasFocus();
  // Same-browser tabs: the tab in use leaves a heartbeat (tab id + wall time, nothing else) in localStorage.
  const beatKey=()=>prefix+user+'.activity-present';
  function beat(){
    try{
      if(core.present&&['active','idle'].includes(core.live()))localStorage.setItem(beatKey(),JSON.stringify({tab,at:Date.now()}));
      else if(JSON.parse(localStorage.getItem(beatKey())||'null')?.tab===tab)localStorage.removeItem(beatKey());
    }catch{}
  }
  function covered(){
    try{const b=JSON.parse(localStorage.getItem(beatKey())||'null');return !!b&&b.tab!==tab&&Math.abs(Date.now()-b.at)<20000;}catch{return false;}
  }
  function persist(){
    try{
      const open=core?.dirty?core.peek():null;
      if(!queue.length&&!(open&&(open.slots.length||open.visits.length)))localStorage.removeItem(storeKey);
      else localStorage.setItem(storeKey,JSON.stringify({queue,open}));
      lastPersist=perf();
    }catch{/* storage full or blocked: keep the queue in memory */}
  }
  function enqueue(){
    const {slots,visits}=core.drain();
    if(slots.length||visits.length)queue.push({id:uuid(),slots,visits});
    // Keep at most 200 batches (about 16 hours offline); the oldest are dropped first.
    if(queue.length>200)queue.splice(0,queue.length-200);
  }
  function lockKey(key){return 'workbench-activity:'+key;}
  function hold(key){
    if(!navigator.locks)return Promise.resolve(()=>{});
    return new Promise(resolve=>{
      navigator.locks.request(lockKey(key),{ifAvailable:true},lock=>{
        if(!lock){resolve(null);return;}
        return new Promise(release=>resolve(release));
      }).catch(()=>resolve(null));
    });
  }
  // Batches left by closed or crashed tabs of the same account are adopted once (their lock is free).
  async function adopt(){
    if(!navigator.locks)return;
    const mine=prefix+user+'.activity.';
    for(const key of Object.keys(localStorage)){
      if(!key.startsWith(mine)||key===storeKey)continue;
      const release=await hold(key);
      if(!release)continue;
      try{
        const item=JSON.parse(localStorage.getItem(key)||'null');
        if(item&&Array.isArray(item.queue))queue.push(...item.queue.filter(b=>b&&typeof b.id==='string'&&Array.isArray(b.slots)&&Array.isArray(b.visits)));
        if(item?.open&&(item.open.slots?.length||item.open.visits?.length))queue.push({id:uuid(),slots:item.open.slots||[],visits:item.open.visits||[]});
        localStorage.removeItem(key);
      }catch{try{localStorage.removeItem(key);}catch{}}
      finally{release();}
    }
    persist();
  }
  function schedule(){
    if(stopped||disabled)return;
    const state=core.live(),next=lastSent===-Infinity?startedAt+FIRST_REPORT:lastSent+period;
    // State changes are not uploaded early: the teacher sees when each status was last updated.
    if(state==='paused')due=pausedReported?Infinity:next;   // sustained absence: one last upload, then silence
    else{pausedReported=false;due=next;}
    if(backlog)due=Math.min(due,lastSent+5000);              // more than 12 queued batches (after offline): drain them
    if(retryAt>perf())due=Math.max(due,retryAt);
  }
  function liveState(){
    const s=core.live();
    return s==='paused'?(core.present?'idle':'away'):s;
  }
  async function send(final=false){
    // A final report may overlap a regular one: the server ignores batch IDs it has already applied.
    if((sending&&!final)||disabled||!user)return sending;
    core.advance();enqueue();persist();
    const state=final?'closed':liveState(),ctx=(context&&safe(context)())||{};
    const batches=queue.slice(0,12);
    const body={action:'activityReport',expectedUser:user,tab,state,course:ctx.course==='html'||ctx.course==='css'?ctx.course:null,
      lesson:typeof ctx.lesson==='string'?ctx.lesson:null,sentAt:Math.round(core.clock()),batches};
    const text=JSON.stringify(body);
    lastSent=perf();period=REPORT_EVERY+(Math.random()*2-1)*REPORT_JITTER;
    const paused=core.live()==='paused';
    sending=(async()=>{
      try{
        const res=await request(text,final&&text.length<60000);
        if(res.ok){
          const data=await res.json().catch(()=>({}));
          const sent=new Set(batches.map(b=>b.id));queue=queue.filter(b=>!sent.has(b.id));
          if(Number.isFinite(data.now))core.setAlign(data.now-core.clock());
          failures=0;retryAt=0;reported=state;backlog=queue.length>0;if(paused&&!backlog)pausedReported=true;persist();
          return;
        }
        // Session ended, password change required, feature off: stop quietly (coursework handles sessions).
        // 404: analytics are switched off (teacher, owner or monthly limit): drop the queue, ask again in 12 h.
        if([401,403,404].includes(res.status)){disabled=res.status===404;if(disabled){queue=[];persist();try{localStorage.setItem(offKey(),String(Date.now()));}catch{}}stopTimers();return;}
        // Malformed or oversized: drop these batches so they cannot block later reports.
        if([400,413].includes(res.status)){const sent=new Set(batches.map(b=>b.id));queue=queue.filter(b=>!sent.has(b.id));persist();failures=0;return;}
        throw Error('retry');
      }catch{
        // Bounded exponential backoff with jitter (15 s … 10 min). Batches stay queued and keep their IDs.
        failures++;retryAt=perf()+Math.min(RETRY_MAX,RETRY_BASE*2**Math.min(failures-1,6))*(0.75+Math.random()/2);
      }finally{sending=null;if(!stopped)schedule();}
    })();
    return sending;
  }
  let previous='';
  function tick(){
    if(stopped)return;
    core.advance();beat();
    const t=perf(),current=core.live();
    if(core.dirty&&t-lastPersist>15000)persist();
    // Time-driven transitions (active → idle → paused) are reported like event-driven ones.
    if(current!==previous){previous=current;schedule();}
    if(t>=due&&!sending&&navigator.onLine!==false)send();
  }
  function stopTimers(){try{if(JSON.parse(localStorage.getItem(beatKey())||'null')?.tab===tab)localStorage.removeItem(beatKey());}catch{}clearInterval(timer);timer=0;stopped=true;for(const off of listeners.splice(0))off();if(releaseLock){releaseLock();releaseLock=null;}}
  function wake(){if(core.live()!=='paused'&&pausedReported){pausedReported=false;}schedule();}
  function bind(){
    let lastMove=0;
    const interact=safe(()=>{const before=core.live();core.interact();if(before==='paused'||before!==core.live())wake();});
    const cheap=safe(()=>{const t=perf();if(t-lastMove<1000)return;lastMove=t;interact();});
    for(const type of ['keydown','pointerdown','input','change','touchstart'])on(document,type,interact,{capture:true,passive:true});
    for(const type of ['pointermove','wheel','scroll'])on(document,type,cheap,{capture:true,passive:true});
    if(editor){
      const edit=safe(()=>{const before=core.live();core.edit();if(before!==core.live())wake();});
      on(editor,'input',edit,{passive:true});on(editor,'keydown',edit,{passive:true});
    }
    const presence=safe(()=>{core.presence(isPresent());beat();wake();if(!core.present)persist();});
    // An iframe (HTML preview) taking focus fires blur on the window but keeps document.hasFocus() true.
    on(window,'blur',()=>setTimeout(presence,0));on(window,'focus',presence);on(document,'visibilitychange',presence);
    on(window,'online',safe(()=>{retryAt=0;failures=0;schedule();}));
    on(document,'freeze',safe(()=>{core.advance();enqueue();persist();}));
    on(document,'resume',safe(()=>{core.presence(isPresent());schedule();}));
    on(window,'pagehide',safe(()=>{core.advance();send(true);}));
    on(window,'pageshow',safe(e=>{if(e.persisted){core.presence(isPresent());core.interact();lastSent=-Infinity;schedule();}}));
  }
  async function start(name){
      if(!stopped||disabled)return;
      user=name;
      if(switchedOff()){disabled=true;return;}
      tab=uuid();storeKey=prefix+user+'.activity.'+tab;queue=[];failures=0;retryAt=0;reported='';lastSent=-Infinity;pausedReported=false;backlog=false;startedAt=perf();period=REPORT_EVERY;
      core=createActivityCore({now:perf,wall0:Date.now(),context:safe(()=>context()||{}),covered});
      core.presence(isPresent());core.interact();
      stopped=false;
      releaseLock=await hold(storeKey);
      bind();timer=setInterval(safe(tick),5000);
      if(notice)safe(notice)();
      await adopt().catch(()=>{});
      schedule();
    }
  // Logout: stop() sends one final best-effort report and never waits on the network.
  const api={
    start:name=>{start(name).catch(()=>{});},
    stop:safe(()=>{if(stopped)return;send(true);stopTimers();}),
    visited:safe(step=>{if(!stopped&&step)core.visit(step);}),
    checked:safe(ok=>{if(!stopped)core.check(!!ok);}),
    // Read-only diagnostics for automated tests: no personal data.
    debug:()=>({state:core?.live(),queued:queue.length,failures,stopped,disabled})
  };
  return api;
}
root.createActivityTracker=createActivityTracker;
root.createActivityCore=createActivityCore;
root.ACTIVITY_CONSTANTS={SLOT,IDLE_AFTER,AWAY_GRACE,PAUSE_AFTER,CODING_WINDOW,MAX_GAP_VISIBLE,MAX_GAP_HIDDEN,REPORT_EVERY,REPORT_JITTER,FIRST_REPORT,RETRY_BASE,RETRY_MAX,OFF_HOLD};
if(typeof module!=='undefined')module.exports={createActivityCore,ACTIVITY_CONSTANTS:root.ACTIVITY_CONSTANTS};
})(typeof window!=='undefined'?window:globalThis);
