'use strict';
function createAccount({legacyKey,topics,read,restore,activity}) {
  const el=id=>document.getElementById(id);
  const saved='Barcha o‘zgarishlar saqlandi', saving='Saqlanmoqda...', offline='Internet aloqasi mavjud emas', failed='Sinxronlashda xatolik yuz berdi';
  const login='Tizimga kirish', register='Ro‘yxatdan o‘tish';
  const steps=new Map(topics.flatMap(t=>t.steps.map(s=>[t.id+'/'+s.id,s])));
  const cssCount=Array.from(steps.keys()).filter(key=>!key.startsWith('html-')).length;
  const htmlCount=steps.size-cssCount;
  let user='',revision=0,dirty=false,busy=false,registering=false,timer=0,delay=0,conflict=null,serial=0,closing=false;
  let lastSnapshot='',localOK=true,inFlight=null;
  let draftKey='',base='',otherKey='',invalid=false,pendingSent='';
  const identityKey=legacyKey+'.session-change';
  window.addEventListener('storage',event=>{
    if(event.key===identityKey) location.reload();
  });
  function status(t){
    el('sync').textContent=conflict?'Nusxani tanlang.':t;
    el('pending').hidden=!dirty;
    el('pending').textContent=localOK?'Qurilmada saqlandi. Server hali tasdiqlamadi.':'Qurilmada saqlanmadi. Sahifani yopmang.';
    el('manualSync').disabled=busy||!!conflict||closing||invalid||!navigator.onLine;
  }
  function stamp(receipt){
    const confirmed=receipt.syncedAt||receipt.lastUpdated;
    if(!confirmed)return;
    const date=new Date(confirmed);
    el('lastSync').dateTime=date.toISOString();
    el('lastSync').textContent='Oxirgi sinxronlash: '+date.toLocaleString('uz-UZ');
  }
  const prefix=()=>legacyKey+'.'+user+'.draft.';
  // Key-order-independent form (the database does not keep object key order).
  const sorted=v=>Array.isArray(v)?v.map(sorted):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sorted(v[k])])):v;
  const canonical=text=>{try{return JSON.stringify(sorted(JSON.parse(text)));}catch{return '';}};
  function persist() {
    try {localStorage.setItem(draftKey,JSON.stringify({state:read(),revision,base,...(pendingSent?{inflight:pendingSent}:{})}));localOK=true;return true;}
    catch {localOK=false;status('Qurilmada joy yetarli emas. Sahifani yopmang.');return false;}
  }
  async function api(action,data={},keepalive=false) {
    const version=(document.querySelector('meta[name="wb-version"]')||{}).content||'';
    const res=await fetch('/api/workbench',{method:'POST',credentials:'same-origin',keepalive,headers:{'Content-Type':'application/json',...(version?{'X-WB-Version':version}:{})},
      body:JSON.stringify({action,...data}),signal:AbortSignal.timeout(30000)});
    const b=await res.json().catch(()=>null);
    if(!res.ok || !b)throw Object.assign(Error(b?.message||'Server javob bermadi. Ulanishni tekshirib, qayta urining.'),{status:res.status});
    return b;
  }
  let corrections={};
  function protect(state){
    for(const [key,value] of Object.entries(corrections)){
      if(Array.isArray(value)){
        state.answers[key]=[...value];
        if(steps.get(key)?.questions.every((q,i)=>q.answer===value[i]))state.done[key]=true;
        else delete state.done[key];
      }else if(value)state.done[key]=true;else delete state.done[key];
    }
    return state;
  }
  function updatePercent() {
    const totals=summarizeCourses(steps,protect(read()),true,corrections);
    el('percent').textContent='CSS: '+Number((totals.css.percentage*100).toFixed(1))+'% · HTML: '+Number((totals.html.percentage*100).toFixed(1))+'%';
  }
  function queue(ms) {
    clearTimeout(timer);
    if(user && dirty && !conflict && !closing) timer=setTimeout(sync,ms);
  }
  function changed(now) {
    if(!user || closing) return;
    updatePercent();
    const next=JSON.stringify(read());
    if(next===lastSnapshot){if(now && dirty)queue(0);return;}
    lastSnapshot=next;
    serial++; dirty=true; invalid=false;
    persist();status(navigator.onLine?(busy?saving:'Sinxronlash kutilmoqda'):offline);queue(delay || (now?0:4000));
  }
  function showConflict(snapshot) {
    conflict=snapshot;
    el('conflictText').textContent='Boshqa nusxa ham saqlangan. Qaysi nusxani ishlatasiz?';
    el('resolve').hidden=false; status('Nusxani tanlang.');
  }
  // Merge individual lesson keys against the common saved version. Changes
  // on different devices can then coexist even when they belong to different courses.
  function mergeSnapshot(cloud,preference,clashes) {
    let original;
    try {original=JSON.parse(base);} catch {original=null;}
    // Older drafts did not store a common ancestor. Preserve non-overlapping
    // entries from both copies and ask about differing values for the same key.
    if(!original || typeof original!=='object')original={done:{},code:{},answers:{}};
    corrections=cloud.overrides||{};
    const local=protect(read()),merged={};
    for(const field of ['done','code','answers']){
      if(!original[field] || !local[field] || !cloud.state[field])return null;
      merged[field]={};
      const keys=new Set([...Object.keys(original[field]),...Object.keys(local[field]),...Object.keys(cloud.state[field])]);
      for(const key of keys){
        const prior=original[field][key],left=local[field][key],right=cloud.state[field][key];
        const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
        const changedLocal=!equal(left,prior),changedCloud=!equal(right,prior);
        if(changedLocal && changedCloud && !equal(left,right)){if(!preference)return null;clashes?.add(key);}
        const choice=typeof preference==='object' ? preference[key.startsWith('html-')?'html':'css'] : preference;
        const value=changedLocal && changedCloud && !equal(left,right) ? (choice==='local'?left:right) : (changedLocal?left:right);
        if(value!==undefined)merged[field][key]=value;
      }
    }
    return protect(merged);
  }
  // Two copies changed the same lesson differently (for example home and school). Saving never stops for this:
  // the server-confirmed copy stays active for those lessons, every other change from both copies is merged, and
  // the differing versions are kept in this browser (per account, up to 5 per lesson) so nothing is discarded.
  // Restoring swaps one lesson only; the version it replaces is kept in its place, and a confirmed completion is
  // never removed by a restore.
  const backupKey=()=>legacyKey+'.'+user+'.device-copy';
  const KEEP=5,same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  function pick(state,keys){const out={};for(const k of keys)out[k]={done:state.done[k],code:state.code[k],answers:state.answers[k]};return out;}
  function put(state,versions){for(const [k,v] of Object.entries(versions))for(const f of ['done','code','answers']){if(v[f]===undefined)delete state[f][k];else state[f][k]=v[f];}return state;}
  const content=v=>({done:v.done,code:v.code,answers:v.answers});
  function readCopy(){
    try{const c=JSON.parse(localStorage.getItem(backupKey())||'null');if(!c?.other||typeof c.other!=='object')return {other:{}};
      for(const k of Object.keys(c.other))if(!Array.isArray(c.other[k]))c.other[k]=[{from:'device',at:c.at||0,...c.other[k]}];
      return c;}catch{return {other:{}};}
  }
  function writeCopy(copy){try{localStorage.setItem(backupKey(),JSON.stringify({v:2,other:copy.other}));return true;}catch{return false;}}
  // Adds a version to a lesson's list unless an identical one is already kept (newest first, at most KEEP).
  function keep(copy,key,version){
    const list=(copy.other[key]||[]).filter(v=>!same(content(v),content(version)));
    copy.other[key]=[version,...list].slice(0,KEEP);
  }
  function showRecovered(){
    const copy=readCopy(),current=user?protect(read()):null,items=[];
    if(current)for(const [k,list] of Object.entries(copy.other)){
      if(!steps.has(k))continue;
      list.forEach((v,i)=>{if(!same(content(v),pick(current,[k])[k]))items.push([k,i,v]);});
    }
    el('recovered').hidden=!items.length;if(!items.length)return;
    el('recoveredText').textContent='Ba’zi mashqlar ikki joyda turlicha o‘zgartirilgan. Hozir ochiq turgani — serverda saqlangan nusxa. Quyidagi tugmalardagi nusxalar faqat shu brauzerda saqlangan; tanlasangizgina serverga yuboriladi:';
    el('recoveredList').replaceChildren(...items.slice(0,15).map(([k,i,v])=>{
      const b=document.createElement('button');b.type='button';b.className='btn small';b.dataset.key=k;b.dataset.index=String(i);
      const when=v.at?' ('+new Date(v.at).toLocaleString('uz-UZ',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+')':'';
      b.textContent='↺ '+(steps.get(k).title||k)+' — '+(v.from==='server'?'avvalgi server nusxasi':'shu qurilmadagi nusxa')+when;
      b.onclick=()=>swapCopy(k,i);return b;}));
  }
  function swapCopy(key,index=0){
    const copy=readCopy(),chosen=copy.other[key]?.[index];if(!chosen||conflict)return;
    const current=protect(read()),now=pick(current,[key])[key],next=content(chosen);
    // A completion the server already confirmed stays completed whichever code version is open.
    if(now.done&&!next.done){next.done=true;if(steps.get(key)?.questions)next.answers=now.answers;}
    copy.other[key].splice(index,1);
    if(!same(content(now),next))copy.other[key].unshift({from:'server',at:Date.now(),...now});
    copy.other[key]=copy.other[key].slice(0,KEEP);
    if(!writeCopy(copy))return;   // never swap if the replaced version could not be kept
    restore(protect(put(current,{[key]:next})));
    changed(true);showRecovered();
  }
  function autoResolve(cloud){
    const clashes=new Set(),local=protect(read());
    if(!mergeSnapshot(cloud,'cloud',clashes))return false;
    const copy=readCopy(),at=Date.now();
    for(const [k,v] of Object.entries(pick(local,clashes)))keep(copy,k,{from:'device',at,...v});
    // If the device versions cannot be stored, stop and ask (the old prompt) rather than drop them.
    if(!writeCopy(copy))return false;
    adoptSnapshot(cloud,'cloud');showRecovered();
    return true;
  }
  el('recoveredClose').onclick=()=>{el('recovered').hidden=true;};
  function adoptSnapshot(cloud,preference) {
    const merged=mergeSnapshot(cloud,preference);
    if(!merged)return false;
    revision=cloud.revision;base=JSON.stringify(cloud.state);
    restore(merged);serial++;stamp(cloud);updatePercent();
    lastSnapshot=JSON.stringify(read());dirty=lastSnapshot!==base;
    if(dirty){persist();status('Sinxronlash kutilmoqda');queue(0);}
    else {localStorage.removeItem(draftKey);status(saved);}
    return true;
  }
  function sync(keepalive=false) {
    if(busy)return inFlight;
    if(!user||!dirty||closing||conflict||invalid)return;
    inFlight=send(keepalive);
    return inFlight;
  }
  async function send(keepalive) {
    if(!navigator.onLine){status(offline);return;}
    const version=serial, sent=JSON.stringify(read());
    clearTimeout(timer);busy=true;status(saving);pendingSent=sent;
    try {
      const payload={expectedUser:user,state:JSON.parse(sent),revision};
      const small=keepalive && new Blob([JSON.stringify(payload)]).size<60000;
      const result=await api('saveProgress',payload,small);
      revision=result.revision;base=sent;delay=0;stamp(result);
      pendingSent='';
      if(version===serial){dirty=false;localStorage.removeItem(draftKey);updatePercent(result.percentage);status(saved);}
      else {persist();status('Sinxronlash kutilmoqda');queue(0);}
    } catch(e) {
      if(e.status===401){location.reload();return;}
      if(e.status===409) {
        try {const cloud=await api('getProgress',{expectedUser:user});if(!adoptSnapshot(cloud)&&!autoResolve(cloud))showConflict(cloud);return;} catch(err){if(err.status===401){location.reload();return;}}
      }
      invalid=e.status===413||e.status===422;
      if(invalid){status(e.message);return;}
      delay=Math.min(120000,Math.max(2000,delay*2));
      status(!navigator.onLine?offline:failed);
      queue(delay+Math.floor(Math.random()*delay/2));
    } finally {busy=false;pendingSent='';status(el('sync').textContent);}
  }
  function listDrafts() {
    return Object.keys(localStorage).filter(k=>k.startsWith(prefix()) && k!==draftKey);
  }
  function showImport() {
    otherKey=listDrafts()[0]||'';
    let legacy=false;
    try {legacy=Object.values(JSON.parse(localStorage.getItem(legacyKey)||'{}')).some(x=>x && Object.keys(x).length);}catch{}
    el('importOld').hidden=!otherKey && !legacy;
    el('importOld').textContent=otherKey?'Qurilmadagi qoralamani ochish':'Eski natijalarni import qilish';
  }
  async function enter(name,snapshot) {
    user=name;corrections=snapshot.overrides||{};
    const tabKey=legacyKey+'.'+user+'.tab';
    let previous;
    try{previous=sessionStorage.getItem(tabKey);}catch{/* Local drafts can still be claimed using Web Locks. */}
    const previousKey=previous && prefix()+previous;
    const candidates=listDrafts();
    if(previousKey && candidates.includes(previousKey)){
      candidates.splice(candidates.indexOf(previousKey),1);candidates.unshift(previousKey);
    }
    // Keep the lease until the browser discards this document. Reuse an
    // abandoned key in place, even if localStorage has no space for a copy.
    function claim(key){
      return new Promise((resolve,reject)=>{
        navigator.locks.request(key,{ifAvailable:true},lock=>{
          resolve(Boolean(lock));
          if(lock)return new Promise(()=>{});
        }).catch(reject);
      });
    }
    let cached=null;
    for(const key of candidates){
      if(navigator.locks ? !(await claim(key)) : key!==previousKey)continue;
      const raw=localStorage.getItem(key);
      if(raw){
        let item;
        try{item=JSON.parse(raw);}catch{continue;}
        if(!item?.state?.code || !item.state.answers || !item.state.done)continue;
        cached=item;draftKey=key;break;
      }
    }
    if(!cached){
      draftKey=prefix()+crypto.randomUUID();
      if(navigator.locks)await claim(draftKey);
    }
    try{sessionStorage.setItem(tabKey,draftKey.slice(prefix().length));}catch{/* The account-scoped draft remains available. */}
    const cloudBase=JSON.stringify(snapshot.state);
    revision=snapshot.revision;base=cloudBase;
    el('auth').hidden=true;el('app').hidden=false;el('who').dataset.studentId=user;el('who').textContent=snapshot.displayName||user;
    const state=protect(cached?cached.state:snapshot.state);
    const summaries=summarizeCourses(steps,state,true,corrections),fraction=summaries.css.percentage;
    restore(state);updatePercent(fraction);stamp(snapshot);
    lastSnapshot=JSON.stringify(state);
    dirty=snapshot.totalSteps!==cssCount || snapshot.htmlTotal!==htmlCount || snapshot.htmlPercentage!==Math.round(summaries.html.percentage*1000)/10 || snapshot.htmlMarks!==summaries.html.marks || lastSnapshot!==cloudBase || (typeof snapshot.percentage==='number' && fraction!==snapshot.percentage);
    if(dirty){
      revision=cached?cached.revision:snapshot.revision;
      if(cached && revision!==snapshot.revision)base=typeof cached.base==='string'?cached.base:'';
      // The tab was closed while a save was in flight and that save reached the server: it is the common ancestor.
      if(cached && typeof cached.inflight==='string' && canonical(cached.inflight)===canonical(cloudBase)){revision=snapshot.revision;base=cloudBase;}
      persist();status('Sinxronlash kutilmoqda');
      if(revision!==snapshot.revision && lastSnapshot!==cloudBase){if(!adoptSnapshot(snapshot)&&!autoResolve(snapshot))showConflict(snapshot);}
      else {revision=snapshot.revision;base=cloudBase;queue(0);}
    }else{localStorage.removeItem(draftKey);status(saved);}
    showImport();showRecovered();
    el('password').value=el('confirmation').value='';
    // Activity analytics run beside coursework and can never fail it.
    try{activity?.start(user);}catch{}
  }
  async function importDraft(key){
    if(busy||conflict||closing) return;
    if(!confirm(otherKey?'Saqlanmagan qoralamani ochasizmi?':'Bu qurilmadagi eski natijalar siznikimi? Hisobingizga qo‘shilsinmi?')) return;
    clearTimeout(timer);el('app').inert=true;
    try {
      const original=localStorage.getItem(key),item=JSON.parse(original);
      const data=otherKey?item.state:item;
      const current=read(),merged={};
      for(const field of ['done','code','answers']) merged[field]={...data[field],...current[field]};
      // A legacy pass and a newer unfinished answer set may refer to the same quiz.
      for(const topic of topics) for(const step of topic.steps){
        const id=topic.id+'/'+step.id;
        if(step.questions && corrections[id]!==true && !step.questions.every((q,i)=>merged.answers[id]?.[i]===q.answer)) delete merged.done[id];
      }
      if(otherKey){if(dirty && !confirm('Joriy qoralama o‘rniga tanlangan nusxa ochilsinmi?')) return;
        const cloud=await api('getProgress',{expectedUser:user});
        restore(data);revision=item.revision;base=typeof item.base==='string'?item.base:'';changed(true);showConflict(cloud);
      } else {restore(merged);changed(true);}
      if(persist() && localStorage.getItem(key)===original) localStorage.removeItem(key);
      showImport();
    } catch {status(failed);}
    finally {el('app').inert=false;if(dirty&&!conflict)queue(0);}
  };
  el('importOld').onclick=()=>{
    const key=otherKey||legacyKey;
    if(key!==legacyKey && navigator.locks){
      return navigator.locks.request(key,{ifAvailable:true},lock=>{
        if(lock)return importDraft(key);
        status('Qoralama boshqa ochiq sahifada tahrirlanmoqda.');
      });
    }
    return importDraft(key);
  };
  el('keepLocal').onclick=()=>{
    const cloud=conflict;conflict=null;el('resolve').hidden=true;
    if(!adoptSnapshot(cloud,'local')){revision=cloud.revision;base=JSON.stringify(cloud.state);dirty=true;persist();queue(0);}
  };
  el('useCloud').onclick=()=>{
    if(!confirm('Qurilmadagi nusxa bulutdagi nusxa bilan almashtirilsinmi?'))return;
    const cloud=conflict;conflict=null;el('resolve').hidden=true;
    if(adoptSnapshot(cloud,'cloud'))return;
    revision=cloud.revision;base=JSON.stringify(cloud.state);lastSnapshot=base;stamp(cloud);restore(cloud.state);
    dirty=false;conflict=null;el('resolve').hidden=true;localStorage.removeItem(draftKey);updatePercent();status(saved);
  };
  function chooseCourses(preference){
    const cloud=conflict;
    if(!cloud)return;
    conflict=null;el('resolve').hidden=true;
    if(!adoptSnapshot(cloud,preference))showConflict(cloud);
  }
  el('htmlLocalCssCloud').onclick=()=>chooseCourses({html:'local',css:'cloud'});
  el('cssLocalHtmlCloud').onclick=()=>chooseCourses({html:'cloud',css:'local'});
  el('logout').onclick=async()=>{
    if(closing) return;
    if(dirty && !persist()) return;
    el('app').inert=true;clearTimeout(timer);
    if(navigator.onLine && dirty && !conflict && !invalid){
      if(inFlight)await inFlight;
      if(dirty)await sync();
    }
    closing=true;clearTimeout(timer);
    try{activity?.stop();}catch{}
    try {await api('logout');localStorage.setItem(identityKey,crypto.randomUUID());location.reload();} catch {closing=false;el('app').inert=false;status(failed);queue(2000);}
  };
  function mode() {
    el('repeat').hidden=!registering;el('confirmation').required=registering;
    el('authTitle').textContent=el('submitAuth').textContent=registering?register:login;
    el('switchAuth').textContent=registering?login:register;
    el('password').autocomplete=registering?'new-password':'current-password';
    el('authMsg').textContent='';
  }
  el('switchAuth').onclick=()=>{registering=!registering;mode();};
  el('visible').onchange=()=>{el('password').type=el('confirmation').type=el('visible').checked?'text':'password';};
  function loading(on){el('credentials').inert=on;el('credentials').setAttribute('aria-busy',String(on));}
  const dialog=el('passwordDialog');
  let changeUser='',forcedChange=false;
  function openChange(name,forced){
    changeUser=name;forcedChange=forced;el('changeForm').reset();
    el('changeHint').textContent=forced?'Vaqtinchalik parolingizni joriy parol maydoniga kiriting va yangi parol tanlang.':'Yangi parolni saqlash uchun joriy parolingizni kiriting.';
    el('closeChange').textContent=forced?'Chiqish':'Bekor qilish';
    el('changeMsg').textContent='';dialog.showModal();
  }
  function acceptSession(result){
    el('password').value=el('confirmation').value='';
    if(result.mustChangePassword){openChange(result.user,true);return;}
    return enter(result.user,result);
  }
  el('openChange').onclick=()=>openChange(user,false);
  dialog.onclose=()=>el('changeForm').reset();
  dialog.oncancel=e=>{if(forcedChange || el('changeForm').inert)e.preventDefault();};
  el('closeChange').onclick=async()=>{
    if(!forcedChange){dialog.close();return;}
    try{await api('logout');location.reload();}
    catch{el('changeMsg').textContent='Chiqib bo‘lmadi. Internet aloqasini tekshiring.';}
  };
  el('changeForm').onsubmit=async e=>{
    e.preventDefault();const form=el('changeForm');if(form.inert)return;
    form.inert=true;el('changeMsg').textContent='Saqlanmoqda…';
    try{
      await api('changePassword',{expectedUser:changeUser,currentPassword:el('currentPassword').value,
        newPassword:el('newPassword').value,confirmation:el('changeConfirm').value});
      form.reset();
      if(forcedChange){location.reload();return;}
      dialog.close();el('passwordNotice').textContent='Parolingiz yangilandi.';
    }catch(err){el('changeMsg').textContent=err.message||'Ulanishni tekshiring va qayta urining.';}
    finally{form.inert=false;}
  };
  el('credentials').onsubmit=async e=>{
    e.preventDefault();
    let warning='';
    const name=el('username').value.normalize('NFKC').trim().toLowerCase();
    if(!/^[a-z][a-z0-9_]{2,31}$/.test(name) && (registering || !/^[0-9]{1,32}$/.test(name))) warning=registering?'Nom 3–32 belgidan iborat bo‘lsin. Lotin harfi bilan boshlang. Harf, raqam yoki pastki chiziq ishlating.':'Foydalanuvchi nomini tekshiring. Nom ichida bo‘sh joy bo‘lmasin.';
    else if(!el('password').value)warning='Parolni kiriting.';
    else if(registering && el('password').value.length<8) warning='Parol kamida 8 belgidan iborat bo‘lsin.';
    else if(registering && el('password').value!==el('confirmation').value) warning='Parollar mos kelmadi.';
    if(warning){el('authMsg').textContent=warning;return;}
    loading(true);el('authMsg').textContent='Kuting...';
    try {
      const result=await api(registering?'register':'login',{username:el('username').value,password:el('password').value,confirmation:el('confirmation').value});
      try{localStorage.setItem(identityKey,crypto.randomUUID());}catch{/* The server still verifies the expected account. */}
      try{await acceptSession(result);}
      catch(err){
        if(!['SecurityError','QuotaExceededError'].includes(err.name))throw err;
        if(registering){registering=false;mode();}
        el('authMsg').textContent='Hisob tasdiqlandi. Qoralamalarni ochish uchun saytga brauzer xotirasidan foydalanishga ruxsat bering va sahifani yangilang.';
      }
    }catch(err){el('authMsg').textContent=err.status?err.message:'Xizmatga ulanib bo‘lmadi. Qayta urinib ko‘ring.';}
    finally{loading(false);}
  };
  el('manualSync').onclick=async()=>{
    if(busy || conflict || closing)return;
    delay=0;
    if(dirty){await sync();return;}
    inFlight=refresh();await inFlight;
  };
  async function refresh(){
    busy=true;status(saving);
    try{
      const cloud=await api('getProgress',{expectedUser:user});
      corrections=cloud.overrides||{};
      // The editor remains live during this explicit refresh.
      if(dirty){
        if(cloud.revision!==revision && !adoptSnapshot(cloud) && !autoResolve(cloud))showConflict(cloud);
        return;
      }
      revision=cloud.revision;base=JSON.stringify(cloud.state);
      const summaries=summarizeCourses(steps,cloud.state,true,corrections),fraction=summaries.css.percentage;
      const canonical=JSON.stringify(cloud.state);
      if(canonical!==lastSnapshot)restore(cloud.state);
      lastSnapshot=canonical;updatePercent(fraction);stamp(cloud);
      dirty=cloud.totalSteps!==cssCount || cloud.htmlTotal!==htmlCount || cloud.htmlPercentage!==Math.round(summaries.html.percentage*1000)/10 || cloud.htmlMarks!==summaries.html.marks || canonical!==base || fraction!==cloud.percentage;
      if(dirty)persist();
      status(dirty?'Sinxronlash kutilmoqda':saved);
    }catch(e){if(e.status===401)location.reload();else status(navigator.onLine?failed:offline);}
    finally{busy=false;status(el('sync').textContent);if(dirty&&!conflict)queue(0);}
  }
  function flushOnLeave(){
    if(dirty){persist();if(navigator.onLine && !conflict)sync(true);}
  }
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flushOnLeave();});
  window.addEventListener('pagehide',flushOnLeave);
  window.addEventListener('online',()=>{delay=0;queue(0);if(user&&!dirty)status(saved);});
  window.addEventListener('offline',()=>{if(user)status(offline);});
  setInterval(()=>{if(dirty&&!busy&&!delay)sync();},60000);
  // Used by the update notice: a reload is offered only once the server has confirmed every change.
  const unsaved=()=>!!user&&(dirty||busy||!!conflict||invalid);
  async function flush(){
    if(!user)return true;
    try{if(busy)await inFlight;if(dirty&&navigator.onLine&&!conflict)await sync();if(busy)await inFlight;}catch{}
    return !unsaved();
  }
  return {changed,unsaved,flush,awarded:key=>corrections[key]===true,async start(){
    loading(true);
    try{const s=await api('getSession',{withProgress:true});await acceptSession(s);}
    catch(e){if(e.status!==401)el('authMsg').textContent=e.status?e.message:'Hisobni yuklab bo‘lmadi. Ulanish va brauzer xotirasini tekshiring.';}
    finally{loading(false);}
  }};
}

