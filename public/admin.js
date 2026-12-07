'use strict';
const byId=id=>document.getElementById(id);
const labels={
  invalid_id:'Nom formatini jadvalda tekshiring',ambiguous_id:'Bir nechta qator shu nomga mos keladi',
  missing_progress:'Natijalar qatori topilmadi',invalid_credential:'Parol yozuvi yaroqsiz',
  temp_active:'Vaqtinchalik parol berilgan',temp_expired:'Vaqtinchalik parol muddati tugagan',
  wrong_current:'Joriy parol noto‘g‘ri kiritildi',wrong_password:'Parol noto‘g‘ri kiritildi',
  unknown_account:'Kiritilgan nom topilmadi',teacher_reset:'O‘qituvchi vaqtinchalik parol berdi',
  teacher_denied:'Kabinetga kirish rad etildi',password_changed:'O‘quvchi parolini yangiladi'
};
let accounts=[],active='',detail=null,expiryTimer,sessionVersion=0;
function clearRecovery(){
  byId('resetForm').reset();byId('resetForm').hidden=false;byId('manualFields').hidden=true;
  byId('resetHint').textContent='Vaqtinchalik parol 24 soat amal qiladi. O‘quvchi parolini almashtirishi kerak.';
  byId('receipt').hidden=true;byId('issued').textContent=byId('receiptText').textContent='';
  byId('selected').textContent='';byId('recovery').hidden=true;
}
function endSession(){
  clearTimeout(expiryTimer);sessionVersion++;
  byId('dashboard').hidden=byId('signOut').hidden=true;byId('teacherLogin').hidden=false;
  byId('teacherLogin').reset();byId('changeAdmin').reset();byId('query').value='';
  accounts=[];active='';detail=null;
  for(const id of ['cards','topics','quizzes','weekly','history','events','profile','student','stats','percentages','bulk'])byId(id).replaceChildren();
  byId('alias').value='';byId('detail').hidden=true;byId('overview').hidden=false;clearRecovery();
}
function startSession(until){
  byId('dashboard').hidden=byId('signOut').hidden=false;byId('teacherLogin').hidden=true;
  byId('teacherLogin').reset();clearTimeout(expiryTimer);
  expiryTimer=setTimeout(()=>{endSession();byId('notice').textContent='Seans tugadi. Qayta kiring.';},Math.max(0,until-Date.now()));
  byId('query').focus();
}
async function request(action,fields={}){
  const response=await fetch('/api/workbench',{method:'POST',credentials:'same-origin',cache:'no-store',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...fields}),signal:AbortSignal.timeout(30000)});
  const data=await response.json().catch(()=>({}));
  if(response.status===401)endSession();
  if(!response.ok)throw Error(data.message||'Xizmat javob bermadi. Birozdan so‘ng qayta urining.');
  return data;
}
// Serialize controls so a late search or reset cannot show another student's receipt.
async function run(work){
  if(document.body.inert)return;
  document.body.inert=true;byId('notice').textContent='';
  try{await work();}catch(err){byId('notice').textContent=err instanceof TypeError || err.name==='TimeoutError'?
    'Ulanish uzildi. Amal bajarilganini tekshirish uchun hisobni qayta qidiring.':err.message;}
  finally{document.body.inert=false;}
}
byId('teacherLogin').onsubmit=e=>{e.preventDefault();run(async()=>{
  const password=byId('teacherPass').value;byId('teacherPass').value='';
  const data=await request('teacherLogin',{username:byId('teacherName').value,password});startSession(data.until);await routeStudent();
});};
byId('signOut').onclick=()=>run(async()=>{await request('teacherLogout');endSession();byId('notice').textContent='Kabinetdan chiqdingiz.';});
const curriculum=[...window.TOPICS,...htmlTopics];
const courseSteps=new Map(curriculum.flatMap(topic=>topic.sections.flatMap(section=>section.steps.map(step=>[topic.id+'/'+step.id,step]))));
const pct=value=>Number((100*value).toFixed(1))+'%';
const date=value=>value?new Date(value).toLocaleString('uz-UZ'):'Ma’lumot yo‘q';
const create=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
function button(label,work){const el=create('button',label);el.onclick=()=>run(work);return el;}
function bar(label,value){const wrap=create('label',label+' · '+pct(value)),meter=create('progress');meter.max=1;meter.value=value;wrap.append(meter);return wrap;}
async function list(){
  const version=sessionVersion,result=await request('teacherList');if(version!==sessionVersion)return;
  accounts=result.accounts;active='';detail=null;clearRecovery();byId('overview').hidden=false;byId('detail').hidden=true;drawList();
}
function drawList(){
  const count=accounts.length,average=k=>pct(accounts.reduce((sum,a)=>sum+a[k],0)/(count||1));
  const stats=byId('stats');stats.replaceChildren();
  for(const [title,value] of [['O‘quvchilar',count],['Haftada faol',accounts.filter(a=>Math.max(Date.parse(a.lastLogin)||0,Date.parse(a.updated)||0)>Date.now()-7*86400000).length],['O‘rtacha HTML',average('html')],['O‘rtacha CSS',average('css')]]){
    const tile=create('div');tile.append(create('span',title),create('strong',value));stats.append(tile);
  }
  const cards=byId('cards');cards.replaceChildren();const sort=byId('sort').value;
  const filtered=accounts.filter(a=>a.name.includes(byId('query').value.trim().toLowerCase())).sort((a,b)=>
    sort==='name'?a.name.localeCompare(b.name):sort==='registered'?(Date.parse(b.registered)||0)-(Date.parse(a.registered)||0):b[sort]-a[sort]);
  for(const a of filtered){
    const card=button('',()=>{location.hash='oquvchi/'+encodeURIComponent(a.id);}),initial=create('span',a.name.slice(0,2).toUpperCase());initial.className='avatar';
    card.append(initial,create('strong',a.name),create('small',a.status==='expired'?'Parol muddati tugagan':a.status==='temporary'?'Vaqtinchalik parol':a.status==='issue'?'Tekshiruv kerak':'Faol hisob'),
      bar('HTML',a.html),bar('CSS',a.css),create('small','Oxirgi sinxronlash · '+date(a.updated)));cards.append(card);
  }
  if(!filtered.length)cards.textContent='O‘quvchi topilmadi.';
}
byId('query').oninput=byId('sort').onchange=drawList;
function routeStudent(){
  const match=/^#oquvchi\/([a-z0-9_]{1,32})$/.exec(location.hash);
  return match?openStudent(match[1]):list();
}
byId('back').onclick=()=>{location.hash='';};
window.addEventListener('hashchange',()=>{if(!byId('dashboard').hidden)run(routeStudent);});
async function openStudent(id){
  const version=sessionVersion,d=await request('teacherDetail',{username:id});if(version!==sessionVersion)return;
  active=id;detail=d;clearRecovery();byId('selected').textContent=id;byId('recovery').hidden=false;
  byId('overview').hidden=true;byId('detail').hidden=false;byId('student').textContent=d.name;
  byId('profile').textContent='Doimiy ID · '+id+' | Ro‘yxatdan o‘tgan · '+date(d.registered)+' | Oxirgi kirish · '+date(d.lastLogin);
  byId('alias').value=d.name;byId('percentages').textContent='HTML · '+pct((d.htmlPercentage||0)/100)+'   CSS · '+pct(d.percentage);
  drawCurriculum();drawWeekly();byId('undo').disabled=!d.undo;
  const ops={rename:'Nomi o‘zgardi',progress:'Natija tuzatildi',undo:'Tuzatish qaytarildi',revoke:'Seanslar bekor qilindi',reset:'Vaqtinchalik parol berildi',weekly:'Haftalik natija tuzatildi'};
  const history=byId('history');history.replaceChildren();
  const terms={correct:'To‘g‘ri',incorrect:'Noto‘g‘ri',attempt:'Urinish',revoked:'Bekor qilindi',temporary:'Vaqtinchalik parol',permanent:'Doimiy parol'};
  function format(value){
    if(value===null)return 'Asl holat';
    if(typeof value==='boolean')return value?'Bajarilgan':'Bajarilmagan';
    if(Array.isArray(value))return value.map(v=>v===null?'—':v+1).join(', ');
    if(typeof value==='object')return Object.entries(value).map(([key,v])=>(courseSteps.get(key)?.title||terms[key]||key)+' · '+format(v)).join('\n');
    return terms[value]||String(value);
  }
  for(const [at,actor,,op,prior,next,status] of d.audit){
    const item=create('li'),entry=create('details');
    entry.append(create('summary',[date(at),actor,ops[op]||op,status==='pending'?'Tasdiq kutilmoqda':''].filter(Boolean).join(' · ')));
    for(const [label,value] of [['Avval',prior],['Keyin',next]])if(value!=='null')entry.append(create('p',label),create('pre',format(JSON.parse(value))));
    item.append(entry);history.append(item);
  }
}
async function modify(action,fields={}){
  const id=active,version=sessionVersion;await request(action,{username:id,revision:detail.revision,...fields});
  if(version===sessionVersion)await openStudent(id);
}
byId('rename').onclick=()=>run(()=>modify('teacherRename',{name:byId('alias').value}));
byId('revoke').onclick=()=>run(()=>confirm('Ochiq seanslar bekor qilinsinmi?')&&modify('teacherRevoke'));
byId('undo').onclick=()=>run(()=>confirm('Oxirgi natija tuzatishi qaytarilsinmi?')&&modify('teacherUndo'));
async function edit(keys,value,bulk=false){
  if(!keys.length)throw Error('Avval mashqlarni tanlang.');
  if(bulk&&!confirm(keys.length+' ta mashq holati o‘zgartirilsinmi?'))return;
  const latest=detail,previous=byId('percentages').textContent;
  const preview=structuredClone(latest.state);
  for(const key of keys){
    if(value===null){
      if(latest.original.done[key])preview.done[key]=true;else delete preview.done[key];
      if(latest.original.answers[key])preview.answers[key]=latest.original.answers[key];else delete preview.answers[key];
    }else{
      if(Array.isArray(value))preview.answers[key]=value;
      if(value)preview.done[key]=true;else delete preview.done[key];
    }
  }
  const totals=summarizeCourses(courseSteps,preview);
  byId('percentages').textContent='HTML · '+pct(totals.html.percentage)+'   CSS · '+pct(totals.css.percentage)+' · Saqlanmoqda…';
  try{await modify('teacherEdit',{edits:Object.fromEntries(keys.map(k=>[k,value]))});}
  catch(error){if(detail===latest)byId('percentages').textContent=previous;throw error;}
}
function drawCurriculum(){
  const area=byId('topics'),quizzes=byId('quizzes'),bulk=byId('bulk');area.replaceChildren();quizzes.replaceChildren();bulk.replaceChildren();
  const all=[],selected=new Set();
  for(const topic of curriculum){
    const group=create('details'),quizGroup=create('details'),ids=[];
    group.append(create('summary',topic.title));quizGroup.append(create('summary',topic.title));
    group.append(button('Mavzudagi mashqlarni yakunlash',()=>edit(ids,true,true)));
    for(const section of topic.sections)for(const step of section.steps){
      const key=topic.id+'/'+step.id,row=create('div');row.className='exercise';
      if(step.questions){
        const original=detail.original.answers[key]||[],effective=detail.state.answers[key]||[];
        const score=answers=>step.questions.filter((q,i)=>q.answer===answers[i]).length;
        const panel=create('details');panel.append(create('summary',step.title+' · '+score(effective)+'/'+step.questions.length+(key in detail.overrides?' · O‘qituvchi tuzatgan':'')));
        panel.append(create('p',original.length?'O‘quvchi natijasi · '+score(original):'O‘quvchi javob bermagan'));
        const selectors=step.questions.map((q,i)=>{
          const label=create('label',q.q),select=create('select');select.append(new Option('Javobsiz',''));
          q.options.forEach((o,j)=>select.append(new Option(o,String(j))));select.value=effective[i]??'';label.append(select);panel.append(label);return select;
        });
        panel.append(button('Javoblarni tuzatish',()=>confirm('Test javoblariga tuzatish saqlansinmi?')&&edit([key],selectors.map(s=>s.value===''?null:Number(s.value)))));
        if(key in detail.overrides)panel.append(button('Asl javoblarni qaytarish',()=>edit([key],null)));
        quizGroup.append(panel);continue;
      }
      all.push(key);ids.push(key);const check=create('input');check.type='checkbox';
      check.onchange=()=>check.checked?selected.add(key):selected.delete(key);
      const label=create('label');label.append(check,step.title);row.append(label);
      const done=!!detail.state.done[key];row.append(create('small',(done?'Bajarilgan':'Bajarilmagan')+(key in detail.overrides?' · O‘qituvchi belgilagan':'')),
        button(done?'Bajarilmagan deb belgilash':'Bajarildi',()=>edit([key],!done)));
      if(key in detail.original.code){const code=create('details');code.append(create('summary','Saqlangan kod'),create('pre',detail.original.code[key]));row.append(code);}
      group.append(row);
    }
    area.append(group);if(quizGroup.children.length>1)quizzes.append(quizGroup);
  }
  for(const course of ['HTML','CSS','Barcha'])bulk.append(button(course+' mashqlarini yakunlash',()=>edit(all.filter(k=>course==='Barcha'||(course==='HTML')===k.startsWith('html-')),true,true)));
  bulk.append(button('Tanlanganlarni bajarilmagan deb belgilash',()=>edit([...selected],false,true)));
}
function drawWeekly(){
  const root=byId('weekly');root.replaceChildren();
  if(!detail.weekly.length)root.textContent='Urinishlar yo‘q.';
  for(const w of detail.weekly){
    const panel=create('details');panel.append(create('summary',w.title+' · '+w.score+'/'+w.maximum+' · '+date(w.at)));
    const counts=[['To‘g‘ri',w.score],['Noto‘g‘ri',w.incorrect]].map(([title,value])=>{
      const label=create('label',title),input=create('input');input.type='number';input.min=0;input.max=w.maximum;input.value=value;label.append(input);panel.append(label);return input;
    });
    panel.append(button('Natijani tuzatish',()=>confirm('Urinish natijasi tuzatilsinmi?')&&modify('teacherWeekly',{attemptId:w.id,version:w.version,correct:counts[0].valueAsNumber,incorrect:counts[1].valueAsNumber})));root.append(panel);
  }
}
byId('changeAdmin').onsubmit=e=>{e.preventDefault();run(async()=>{
  await request('teacherPassword',{currentPassword:byId('current').value,password:byId('replacement').value});endSession();byId('notice').textContent='Yangi parolingiz bilan kiring.';
});};
byId('method').onchange=()=>{byId('resetHint').textContent=byId('method').value==='permanent'?'Doimiy parol tayinlanadi. Avvalgi seanslar bekor qilinadi.':'Vaqtinchalik parol 24 soat amal qiladi. O‘quvchi parolini almashtirishi kerak.';byId('manualFields').hidden=byId('method').value==='auto';byId('temporary').value=byId('confirmTemporary').value='';};
byId('resetForm').onsubmit=e=>{e.preventDefault();run(async()=>{
  const username=byId('selected').textContent,mode=byId('method').value,version=sessionVersion;
  const fields=mode!=='auto'?{password:byId('temporary').value,confirmation:byId('confirmTemporary').value}:{};
  const result=await request('teacherReset',{username,mode,...fields});
  if(version!==sessionVersion)return;
  byId('resetForm').reset();byId('resetForm').hidden=true;
  byId('issued').textContent=result.temporaryPassword||'';
  byId('receiptText').textContent=mode==='permanent'?'Doimiy parol tayinlandi.':'Parolni '+username+' ga shaxsan bering. Amal qilish muddati: '+new Date(result.until).toLocaleString('uz-UZ')+'.';
  byId('receipt').hidden=false;
});};
byId('dismiss').onclick=()=>{clearRecovery();return run(()=>openStudent(active));};
byId('eventsButton').onclick=()=>run(async()=>{
  const version=sessionVersion,{events}=await request('teacherEvents');if(version!==sessionVersion)return;
  byId('events').replaceChildren();
  for(const event of events){
    const li=document.createElement('li');li.textContent=[new Date(event.at).toLocaleString('uz-UZ'),labels[event.reason],event.ref].filter(Boolean).join(' · ');
    byId('events').append(li);
  }
  if(!events.length)byId('events').textContent='Hozircha yozuvlar yo‘q.';
});
async function restoreSession(){
  try{const {until}=await request('teacherStatus');startSession(until);await routeStudent();}
  catch(err){if(!byId('teacherLogin').hidden && !err.message.includes('seansi'))byId('notice').textContent='Kabinetni ochib bo‘lmadi. '+err.message;}
}
window.addEventListener('pagehide',endSession);
window.addEventListener('pageshow',()=>run(restoreSession));
