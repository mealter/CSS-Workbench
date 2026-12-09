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
  byId('receipt').hidden=true;byId('issued').textContent=byId('receiptText').textContent='';resetState('');
  byId('selected').textContent='';byId('recovery').hidden=true;
}
function endSession(){
  clearTimeout(expiryTimer);sessionVersion++;
  byId('dashboard').hidden=byId('signOut').hidden=byId('lbLink').hidden=true;byId('teacherLogin').hidden=false;
  byId('teacherLogin').reset();byId('changeAdmin').reset();byId('query').value='';
  accounts=[];active='';detail=null;
  for(const id of ['cards','topics','quizzes','weekly','history','events','profile','student','stats','percentages','bulk'])byId(id).replaceChildren();
  byId('alias').value='';byId('detail').hidden=true;byId('overview').hidden=false;clearRecovery();
  if(window.ActivityUI)ActivityUI.reset();
}
function startSession(until){
  byId('dashboard').hidden=byId('signOut').hidden=byId('lbLink').hidden=false;byId('teacherLogin').hidden=true;
  byId('teacherLogin').reset();clearTimeout(expiryTimer);
  expiryTimer=setTimeout(()=>{endSession();byId('notice').textContent='Seans tugadi. Qayta kiring.';},Math.max(0,until-Date.now()));
  byId('query').focus();
}
async function request(action,fields={}){
  const response=await fetch('/api/workbench',{method:'POST',credentials:'same-origin',cache:'no-store',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...fields}),signal:AbortSignal.timeout(30000)});
  const data=await response.json().catch(()=>({}));
  if(response.status===401)endSession();
  if(!response.ok)throw Object.assign(Error(data.message||'Xizmat javob bermadi. Birozdan so‘ng qayta urining.'),{status:response.status});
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
  // Activity analytics load separately and never block the dashboard.
  ActivityUI.overview();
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
  const pages=Math.max(1,Math.ceil(filtered.length/cardPage.size));cardPage.page=Math.min(Math.max(1,cardPage.page),pages);
  const start=(cardPage.page-1)*cardPage.size;
  for(const a of filtered.slice(start,start+cardPage.size)){
    const card=button('',()=>{location.hash='oquvchi/'+encodeURIComponent(a.id);}),initial=create('span',a.name.slice(0,2).toUpperCase());initial.className='avatar';
    card.append(initial,create('strong',a.name),create('small',a.status==='expired'?'Parol muddati tugagan':a.status==='temporary'?'Vaqtinchalik parol':a.status==='issue'?'Tekshiruv kerak':'Faol hisob'),
      bar('HTML',a.html),bar('CSS',a.css),create('small','Oxirgi sinxronlash · '+date(a.updated)));cards.append(card);
  }
  if(!filtered.length)cards.textContent='O‘quvchi topilmadi.';
  drawPager(filtered.length,pages,start);
}
// Client-side pages over the list already loaded by teacherList; no extra requests.
const cardPage={page:1,size:[10,20,50].includes(+localStorage.getItem('wb.admin.pageSize'))?+localStorage.getItem('wb.admin.pageSize'):20};
function drawPager(total,pages,start){
  const nav=byId('cardsPager');nav.replaceChildren();nav.hidden=!total;if(!total)return;
  const cur=cardPage.page,go=n=>{cardPage.page=n;drawList();byId('cards').scrollIntoView({block:'start'});byId('cardsPager').querySelector('[aria-current]')?.focus({preventScroll:true});};
  nav.append(create('span',total+' o‘quvchidan '+(start+1)+'–'+Math.min(total,start+cardPage.size)+' ko‘rsatilmoqda'));
  const button=(label,fn)=>{const b=create('button',label);b.type='button';b.onclick=fn;return b;};
  if(pages>1){
    const group=create('span');group.className='pages';
    const step=(label,n,off)=>{const b=button(label,()=>go(n));b.disabled=off;return b;};
    group.append(step('‹ Oldingi',cur-1,cur===1));
    const shown=pages<=7?Array.from({length:pages},(_,i)=>i+1):[...new Set([1,pages,cur-1,cur,cur+1].filter(n=>n>=1&&n<=pages))].sort((a,b)=>a-b);
    shown.forEach((n,i)=>{if(i&&n-shown[i-1]>1)group.append(create('span','…'));const b=button(String(n),()=>go(n));if(n===cur)b.setAttribute('aria-current','page');b.setAttribute('aria-label',n+'-sahifa');group.append(b);});
    group.append(step('Keyingi ›',cur+1,cur===pages));nav.append(group);
  }
  const label=create('label','Sahifada '),select=create('select');
  for(const n of [10,20,50]){const o=create('option',String(n));o.selected=n===cardPage.size;select.append(o);}
  select.onchange=()=>{cardPage.size=+select.value;localStorage.setItem('wb.admin.pageSize',cardPage.size);cardPage.page=1;drawList();};
  label.append(select);nav.append(label);
}
// Update notice guard: typed passwords or an unsaved rename are not reloaded away.
window.wbUpdateGuard={
  unsaved:()=>[...document.querySelectorAll('input[type=password]')].some(i=>i.value)||(!!detail&&!byId('detail').hidden&&byId('alias').value!==detail.name),
  flush:async()=>!window.wbUpdateGuard.unsaved(),
  blockedText:()=>'Kiritilgan ma’lumot hali saqlanmagan. Uni saqlang yoki tozalang, keyin yangilang.'
};
byId('query').oninput=byId('sort').onchange=()=>{cardPage.page=1;drawList();};
function routeStudent(){
  const match=/^#oquvchi\/([a-z0-9_]{1,32})(\/faollik)?$/.exec(location.hash);
  if(match&&match[1]===active&&detail){ActivityUI.student(active,match[2]?'activity':'manage');return;}
  return match?openStudent(match[1]).then(()=>{if(active===match[1])ActivityUI.student(active,match[2]?'activity':'manage');}):list();
}
byId('back').onclick=()=>{location.hash='';};
window.addEventListener('hashchange',()=>{if(!byId('dashboard').hidden)run(routeStudent);});
async function openStudent(id){
  const version=sessionVersion,d=await request('teacherDetail',{username:id});if(version!==sessionVersion)return;
  active=id;detail=d;clearRecovery();byId('selected').textContent=id;byId('recovery').hidden=false;
  byId('overview').hidden=true;byId('detail').hidden=false;byId('student').textContent=d.name;
  byId('profile').textContent='Doimiy ID · '+id+' | Ro‘yxatdan o‘tgan · '+date(d.registered)+' | Oxirgi kirish · '+date(d.lastLogin);
  byId('alias').value=d.name;byId('percentages').textContent='HTML · '+pct((d.htmlPercentage||0)/100)+'   CSS · '+pct(d.percentage);
  drawCurriculum();drawWeekly();
  const undo=typeof d.undo==='number'?d.undo:Array.isArray(d.undo)?d.undo.length:d.undo?1:0;byId('undo').disabled=!undo;byId('undo').textContent='Oxirgi tuzatishni qaytarish'+(undo?' ('+undo+')':'');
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
  const id=active,version=sessionVersion;
  try{await request(action,{username:id,revision:detail.revision,...fields});}
  catch(e){
    // The student saved meanwhile (common during a lesson): load the current record so the next press applies.
    if(e.status===409&&version===sessionVersion){await openStudent(id);throw Error('O‘quvchi shu payt ishlayapti, ma’lumotlar yangilandi. Amalni yana bir marta bosing.');}
    throw e;
  }
  if(version===sessionVersion)await openStudent(id);
}
byId('rename').onclick=()=>run(()=>modify('teacherRename',{name:byId('alias').value}));
byId('revoke').onclick=()=>run(()=>confirm('Ochiq seanslar bekor qilinsinmi?')&&modify('teacherRevoke'));
byId('undo').onclick=()=>run(()=>confirm('Oxirgi o‘qituvchi tuzatishi qaytarilsinmi? Oldingi holat aynan tiklanadi.')&&modify('teacherUndo'));
// Teacher completion. The overlay never writes student code or answers: `true`/`false` award or
// withdraw completion (practical steps and quizzes alike), `null` returns to the student's own work.
const isQuiz=key=>!!courseSteps.get(key)?.questions;
const correctCount=(key,answers)=>courseSteps.get(key).questions.filter((q,i)=>q.answer===(answers||[])[i]).length;
function genuine(key){
  if(!detail.original.done[key])return false;
  return !isQuiz(key)||correctCount(key,detail.original.answers[key])===courseSteps.get(key).questions.length;
}
const effective=key=>!!detail.state.done[key];
function overlay(original,overrides){
  const state=structuredClone(original);
  for(const [key,value] of Object.entries(overrides)){
    if(Array.isArray(value))state.answers[key]=value;
    if(value)state.done[key]=true;else delete state.done[key];
  }
  return state;
}
// The smallest overlay change that makes every key complete (or incomplete).
function plan(keys,complete){
  const edits={};
  for(const key of keys){
    if(effective(key)===complete)continue;
    // Removing the overlay is enough when the student's own work already has the wanted state.
    edits[key]=genuine(key)===complete&&Object.hasOwn(detail.overrides,key)?null:complete;
  }
  return edits;
}
async function apply(edits,message){
  const keys=Object.keys(edits);
  if(!keys.length){byId('notice').textContent='O‘zgartirish kerak emas: tanlangan qadamlar allaqachon shu holatda.';return;}
  if(message&&!confirm(message+'\n'+keys.length+' ta qadam o‘zgaradi. Bu amalni “Oxirgi tuzatishni qaytarish” bilan bekor qilish mumkin.'))return;
  const latest=detail,previous=byId('percentages').textContent,overrides={...latest.overrides};
  for(const [key,value] of Object.entries(edits))if(value===null)delete overrides[key];else overrides[key]=value;
  const totals=summarizeCourses(courseSteps,overlay(latest.original,overrides),true,overrides);
  byId('percentages').textContent='HTML · '+pct(totals.html.percentage)+'   CSS · '+pct(totals.css.percentage)+' · Saqlanmoqda…';
  try{await modify('teacherEdit',{edits});}
  catch(error){if(detail===latest)byId('percentages').textContent=previous;throw error;}
}
const complete=(keys,message)=>apply(plan(keys,true),message);
function stepStatus(key){
  const has=Object.hasOwn(detail.overrides,key),value=detail.overrides[key],done=effective(key);
  let text=done?'Bajarilgan':'Bajarilmagan';
  if(has)text+=Array.isArray(value)?' · O‘qituvchi javoblarni tuzatgan':value===true?' · O‘qituvchi belgilagan':' · O‘qituvchi bekor qilgan';
  else if(done)text+=' · O‘quvchi bajargan';
  if(isQuiz(key)){
    const n=courseSteps.get(key).questions.length,answers=detail.original.answers[key];
    text+=' · O‘quvchi natijasi '+(answers?correctCount(key,answers)+'/'+n:'yo‘q');
  }
  return text;
}
function drawCurriculum(){
  const area=byId('topics'),quizzes=byId('quizzes'),bulk=byId('bulk');
  const open=new Set([...document.querySelectorAll('#topics details[data-topic][open],#quizzes details[data-topic][open]')].map(d=>d.parentElement.id+'/'+d.dataset.topic));
  area.replaceChildren();quizzes.replaceChildren();bulk.replaceChildren();
  const selected=new Set(),keys=[...courseSteps.keys()];
  const html=keys.filter(k=>k.startsWith('html-')),css=keys.filter(k=>!k.startsWith('html-'));
  const group=(title,...buttons)=>{const box=create('div'),list=create('div');box.className='actions';list.className='buttons';list.append(...buttons);box.append(create('strong',title),list);bulk.append(box);};
  group('Butun kurs',
    button('Barcha amaliy mashqlarni yakunlash',()=>complete(keys.filter(k=>!isQuiz(k)),'Barcha amaliy mashqlar bajarilgan deb belgilansinmi?')),
    button('Barcha mavzu testlarini yakunlash',()=>complete(keys.filter(isQuiz),'Barcha mavzu testlari o‘qituvchi tomonidan bajarilgan deb belgilansinmi? O‘quvchi javoblari o‘zgarmaydi.')),
    button('HTML kursini 100% yakunlash',()=>complete(html,'HTML kursidagi barcha mashq va testlar bajarilgan deb belgilansinmi?')),
    button('CSS kursini 100% yakunlash',()=>complete(css,'CSS kursidagi barcha mashq va testlar bajarilgan deb belgilansinmi?')),
    button('Ikkala kursni 100% yakunlash',()=>complete(keys,'HTML va CSS kurslaridagi barcha mashq va testlar bajarilgan deb belgilansinmi?')));
  group('Tanlanganlar',
    button('Bajarildi deb belgilash',()=>apply(plan([...selected],true),'Tanlangan qadamlar bajarilgan deb belgilansinmi?')),
    button('Bajarilmagan deb belgilash',()=>apply(plan([...selected],false),'Tanlangan qadamlar bajarilmagan deb belgilansinmi?')),
    button('Asl holatga qaytarish',()=>apply(Object.fromEntries([...selected].filter(k=>Object.hasOwn(detail.overrides,k)).map(k=>[k,null])),'Tanlangan qadamlardagi o‘qituvchi belgilari olib tashlansinmi?')));
  group('O‘qituvchi belgilari',
    button('Barcha o‘qituvchi belgilarini olib tashlash',()=>apply(Object.fromEntries(Object.keys(detail.overrides).map(k=>[k,null])),'Bu o‘quvchidagi barcha o‘qituvchi belgilari va javob tuzatishlari olib tashlansinmi? O‘quvchining o‘z natijalari qoladi.')));
  for(const topic of curriculum){
    const box=create('details'),ids=[],quizGroup=create('details');
    box.dataset.topic=quizGroup.dataset.topic=topic.id;box.open=open.has('topics/'+topic.id);quizGroup.open=open.has('quizzes/'+topic.id);
    const topicKeys=topic.sections.flatMap(section=>section.steps.map(step=>topic.id+'/'+step.id));
    const doneCount=topicKeys.filter(effective).length;
    box.append(create('summary',(topic.isNew?'Yangi · ':'')+topic.title+' · '+doneCount+'/'+topicKeys.length+' · '+pct(doneCount/topicKeys.length)));
    quizGroup.append(create('summary',topic.title));
    const actions=create('div');actions.className='line';
    actions.append(button('Mavzuni 100% yakunlash',()=>complete(topicKeys,topic.title+' mavzusidagi barcha mashq va testlar bajarilgan deb belgilansinmi?')),
      button('Mavzudagi amaliy mashqlar',()=>complete(topicKeys.filter(k=>!isQuiz(k)),topic.title+' mavzusidagi amaliy mashqlar bajarilgan deb belgilansinmi?')),
      button('Mavzu testlari',()=>complete(topicKeys.filter(isQuiz),topic.title+' mavzusidagi testlar o‘qituvchi tomonidan bajarilgan deb belgilansinmi?')));
    box.append(actions);
    for(const section of topic.sections)for(const step of section.steps){
      const key=topic.id+'/'+step.id,row=create('div'),done=effective(key);row.className='exercise';row.dataset.key=key;ids.push(key);
      const check=create('input');check.type='checkbox';check.onchange=()=>check.checked?selected.add(key):selected.delete(key);
      const label=create('label'),kind=create('span',step.questions?'Test':'Amaliy');kind.className='kind';
      label.append(check,kind,step.title);
      const controls=create('div');controls.className='controls';
      controls.append(button(done?'Bajarilmagan deb belgilash':'Bajarildi',()=>apply(plan([key],!done))));
      if(Object.hasOwn(detail.overrides,key))controls.append(button('Asl holat',()=>apply({[key]:null})));
      row.append(label,create('small',stepStatus(key)),controls);
      if(key in detail.original.code){const code=create('details');code.append(create('summary','Saqlangan kod'),create('pre',detail.original.code[key]));row.append(code);}
      box.append(row);
      if(step.questions)quizGroup.append(quizPanel(key,step));
    }
    area.append(box);if(quizGroup.children.length>1)quizzes.append(quizGroup);
  }
}
// Read-only view of the student's own answers, with the optional per-answer correction overlay.
function quizPanel(key,step){
  const original=detail.original.answers[key]||[],corrected=Array.isArray(detail.overrides[key])?detail.overrides[key]:null;
  const panel=create('details'),n=step.questions.length;
  panel.append(create('summary',step.title+' · '+stepStatus(key)));
  const list=create('ol');list.className='questions';
  const selectors=step.questions.map((q,i)=>{
    const item=create('li'),text=create('span',q.q),select=create('select'),own=original[i];
    text.className='question-text';text.id='q-'+key.replace(/[^a-z0-9]/gi,'-')+'-'+i;select.setAttribute('aria-labelledby',text.id);
    select.append(new Option('Javobsiz',''));q.options.forEach((o,j)=>select.append(new Option(o,String(j))));
    select.value=(corrected?corrected[i]:own)??'';
    const note=create('small',own==null?'O‘quvchi javob bermagan':'O‘quvchi javobi: '+q.options[own]+(own===q.answer?' · to‘g‘ri':' · noto‘g‘ri'));
    item.append(text,select,note);list.append(item);return select;
  });
  panel.append(list);
  const controls=create('div');controls.className='line';
  controls.append(button('Javoblar tuzatishini saqlash',()=>confirm('Bu o‘quvchi javoblari ustidan o‘qituvchi tuzatishi sifatida saqlanadi. Davom etilsinmi?')&&apply({[key]:selectors.map(s=>s.value===''?null:Number(s.value))})));
  if(corrected)controls.append(button('Asl javoblarni qaytarish',()=>apply({[key]:null})));
  panel.append(controls,create('small','Asl natija · '+(original.length?correctCount(key,original)+'/'+n:'javob yo‘q')));
  return panel;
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
// Password reset: feedback stays inside the form (the page notice is far above it), invalid input
// never reaches the API, and the button is disabled while one request is in flight.
function resetState(kind,text){
  const status=byId('resetStatus'),button=byId('resetSubmit'),busy=kind==='busy';
  status.hidden=!text;status.textContent=text||'';status.dataset.kind=kind||'';
  button.disabled=busy;button.setAttribute('aria-busy',String(busy));
  for(const id of ['method','temporary','confirmTemporary'])byId(id).disabled=busy;
}
function resetProblem(){
  if(byId('method').value==='auto')return null;
  const password=byId('temporary').value,confirmation=byId('confirmTemporary').value;
  if(password.length<8||!password.trim())return ['temporary','Parol kamida 8 ta belgidan iborat bo‘lishi kerak.'];
  if(password.length>128)return ['temporary','Parol 128 ta belgidan oshmasligi kerak.'];
  if(password!==confirmation)return ['confirmTemporary','Kiritilgan parollar bir-biriga mos emas.'];
  return null;
}
byId('resetForm').oninput=()=>{if(byId('resetStatus').dataset.kind==='error')resetState('');};
byId('resetForm').onsubmit=async e=>{
  e.preventDefault();
  if(byId('resetSubmit').disabled)return;
  const problem=resetProblem();
  if(problem){resetState('error',problem[1]);byId(problem[0]).focus();return;}
  const username=byId('selected').textContent,mode=byId('method').value,version=sessionVersion;
  const fields=mode!=='auto'?{password:byId('temporary').value,confirmation:byId('confirmTemporary').value}:{};
  resetState('busy','Parol yangilanmoqda...');
  let result;
  try{result=await request('teacherReset',{username,mode,...fields});}
  catch(err){
    if(version!==sessionVersion||byId('dashboard').hidden){byId('notice').textContent='Seansingiz tugagan. Qayta tizimga kiring.';return;}
    const offline=err instanceof TypeError||err.name==='TimeoutError';
    resetState('error','Parolni yangilashda xatolik yuz berdi. Qayta urinib ko‘ring. '+(offline?'Ulanish uzildi: avval o‘quvchi hisobini qayta oching, parol o‘zgargan bo‘lishi mumkin.':err.message));
    byId('resetSubmit').focus();return;
  }
  if(version!==sessionVersion)return;
  resetState('');byId('resetForm').reset();byId('resetForm').hidden=true;
  byId('issued').textContent=result.temporaryPassword||'';
  byId('receiptText').textContent=mode==='permanent'?'Doimiy parol tayinlandi. O‘quvchining avvalgi seanslari bekor qilindi.':'Parolni '+username+' ga shaxsan bering. Amal qilish muddati: '+new Date(result.until).toLocaleString('uz-UZ')+'.';
  byId('receipt').hidden=false;byId('receipt').focus();
};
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
