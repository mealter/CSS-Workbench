'use strict';
// Shared leaderboard for signed-in students and the teacher. One request per period (all categories come
// together), cached for the page's lifetime; manual refresh only, at most once a minute. This page loads no
// activity tracker, so browsing it never adds study or coding time.
(()=>{
const $=s=>document.querySelector(s);
const CATS=[
  {id:'overall',label:'Umumiy natija',short:'Umumiy',unit:'pct',lifetime:true},
  {id:'html',label:'HTML',short:'HTML',unit:'pct',lifetime:true},
  {id:'css',label:'CSS',short:'CSS',unit:'pct',lifetime:true},
  {id:'active',label:'Faollik',short:'Faollik',unit:'time'},
  {id:'coding',label:'Kod yozish',short:'Kod',unit:'time'},
  {id:'exercises',label:'Mashqlar',short:'Mashqlar',unit:'count'},
  {id:'streak',label:'Izchillik',short:'Izchillik',unit:'days',current:true}
];
const PERIODS=[['today','Bugun'],['week','Bu hafta'],['month','Bu oy'],['year','Bu yil'],['all','Jami']];
const COOLDOWN=60000;
const SIZES=[10,20,50],SIZE_KEY='wb.leaderboard.pageSize';
const state={cat:'overall',period:'week',role:null,data:new Map(),query:'',loadedAt:0,profile:null,profileAt:0,busy:false,page:1,size:SIZES.includes(+localStorage.getItem(SIZE_KEY))?+localStorage.getItem(SIZE_KEY):10};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MONTHS=['yanvar','fevral','mart','aprel','may','iyun','iyul','avgust','sentabr','oktabr','noyabr','dekabr'];
const MONTHS_SHORT=['Yan','Fev','Mar','Apr','May','Iyn','Iyl','Avg','Sen','Okt','Noy','Dek'];
const dayText=d=>{const [y,m,day]=d.split('-').map(Number);return day+'-'+MONTHS[m-1]+(y!==new Date().getFullYear()?' '+y:'');};
const clock=iso=>new Intl.DateTimeFormat('uz-UZ',{timeZone:'Asia/Tashkent',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(iso));
function duration(sec){
  if(!sec)return '0 daq';
  if(sec<60)return '<1 daq';
  const h=Math.floor(sec/3600),m=Math.floor(sec%3600/60);
  return h?h+' soat'+(m?' '+m+' daq':''):m+' daq';
}
const value=(cat,e)=>e[cat.id];
function show(cat,v){
  if(cat.unit==='pct')return (Math.round(v*10)/10).toString().replace('.',',')+'%';
  if(cat.unit==='time')return duration(v);
  if(cat.unit==='days')return v+' kun';
  return v+' ta';
}
// Competition ranking: equal values share a rank (1, 1, 3). Zero is not ranked.
function ranked(entries,cat){
  const list=entries.map(e=>({...e,v:value(cat,e)})).sort((a,b)=>b.v-a.v||a.name.localeCompare(b.name));
  let rank=0;
  return list.map((e,i)=>{if(e.v<=0)return {...e,rank:null};if(i===0||e.v!==list[i-1].v)rank=i+1;return {...e,rank};});
}
window.LeaderboardRank=ranked;
const PALETTE=['#4f46e5','#0e7490','#b45309','#be185d','#15803d','#7c3aed','#c2410c','#0369a1','#a21caf','#047857'];
function avatar(name,size=''){
  let h=0;for(const ch of name)h=(h*31+ch.codePointAt(0))>>>0;
  const parts=name.replace(/[_\-.]+/g,' ').trim().split(/\s+/),initials=(parts.length>1?parts[0][0]+parts[1][0]:name.slice(0,2)).toUpperCase();
  return '<span class="avatar '+size+'" data-color="'+(h%PALETTE.length)+'" aria-hidden="true">'+esc(initials)+'</span>';
}
function paint(root){for(const a of root.querySelectorAll('.avatar[data-color]'))a.style.setProperty('--av',PALETTE[a.dataset.color]);}

async function api(action,fields={}){
  const r=await fetch('/api/workbench',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action,...fields}),signal:AbortSignal.timeout(20000)});
  const data=await r.json().catch(()=>({}));
  if(!r.ok)throw Object.assign(Error(data.message||'Xizmat javob bermadi. Birozdan so‘ng qayta urining.'),{status:r.status});
  return data;
}
async function fetchPeriod(period){
  const order=state.role?[state.role]:new URLSearchParams(location.search).get('view')==='teacher'?['teacher','student']:['student','teacher'];
  let last;
  for(const role of order){
    try{
      const data=await api(role==='teacher'?'teacherLeaderboard':'leaderboard',{period});
      state.role=role;return data;
    }catch(e){last=e;if(e.status!==401&&e.status!==403)throw e;}
  }
  throw last;
}

// ---------- Controls ----------
function controls(){
  $('#cats').innerHTML=CATS.map(c=>'<button type="button" data-cat="'+c.id+'" aria-pressed="'+(c.id===state.cat)+'">'+esc(c.label)+'</button>').join('');
  $('#periods').innerHTML=PERIODS.map(([id,label])=>'<button type="button" data-period="'+id+'" aria-pressed="'+(id===state.period)+'">'+label+'</button>').join('');
  const cat=CATS.find(c=>c.id===state.cat),fixed=cat.lifetime||cat.current;
  $('#periods').classList.toggle('inactive',fixed);
  for(const b of $('#periods').children){b.disabled=fixed;b.title=fixed?'Bu reyting davrga bog‘liq emas':'';}
}
$('#cats').onclick=e=>{const b=e.target.closest('button');if(!b)return;state.cat=b.dataset.cat;sync();};
$('#periods').onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;state.period=b.dataset.period;sync();};
$('#search').oninput=e=>{state.query=e.target.value.trim().toLowerCase();state.page=1;render();};
function sync(){state.page=1;history.replaceState(null,'','#'+state.cat+'/'+state.period);controls();load();}
{
  const [c,p]=location.hash.slice(1).split('/');
  if(CATS.some(x=>x.id===c))state.cat=c;
  if(PERIODS.some(x=>x[0]===p))state.period=p;
}

// ---------- Loading ----------
function skeleton(){
  const board=$('#board');board.setAttribute('aria-busy','true');
  board.innerHTML='<div class="podium sk">'+[2,1,3].map(n=>'<div class="place p'+n+'"><span class="sk-circle"></span><span class="sk-line"></span><span class="sk-line short"></span><div class="plinth"></div></div>').join('')+
    '</div><ol class="rows">'+Array.from({length:6},()=>'<li class="row sk"><span class="sk-circle small"></span><span class="sk-line"></span><span class="sk-bar"></span></li>').join('')+'</ol>';
}
async function load(force=false){
  const period=state.period;
  if(!force&&state.data.has(period)){render();return;}
  if(state.busy)return;
  state.busy=true;if(!state.data.has(period))skeleton();
  $('#refresh').classList.add('spinning');
  try{
    const data=await fetchPeriod(period);
    state.data.set(period,data);state.loadedAt=Date.now();
    render();cooldown();
  }catch(e){
    if(e.status===401){signedOut();return;}
    if(e.status===403){fail('Avval parolingizni almashtiring, so‘ng reytingni oching.',false);return;}
    if(!state.data.has(period))fail(e.name==='TimeoutError'||e instanceof TypeError?'Internet aloqasini tekshiring.':e.message,true);
    else toast('Yangilab bo‘lmadi: '+(e.name==='TimeoutError'||e instanceof TypeError?'aloqa uzildi.':e.message));
  }finally{state.busy=false;$('#refresh').classList.remove('spinning');}
}
let timer;
function cooldown(){
  clearInterval(timer);const btn=$('#refresh'),label=$('#refreshLabel');
  const tick=()=>{
    const left=Math.ceil((state.loadedAt+COOLDOWN-Date.now())/1000);
    btn.disabled=left>0;label.textContent=left>0?'Yangilash · '+left+' s':'Yangilash';
    btn.title=left>0?'Natijalar yaqinda yangilandi':'';
    if(left<=0)clearInterval(timer);
  };
  tick();timer=setInterval(tick,1000);
}
$('#refresh').onclick=()=>{if(Date.now()-state.loadedAt<COOLDOWN)return;load(true);};
function toast(text){
  const t=document.createElement('div');t.className='toast';t.setAttribute('role','status');t.textContent=text;document.body.append(t);
  setTimeout(()=>t.classList.add('out'),3200);setTimeout(()=>t.remove(),3700);
}
function fail(message,retry){
  const board=$('#board');board.setAttribute('aria-busy','false');
  board.innerHTML='<div class="state error"><div class="state-icon" aria-hidden="true">!</div><h2>Reytingni yuklab bo‘lmadi</h2><p>'+esc(message)+'</p>'+
    (retry?'<button type="button" class="primary" id="retry">Qayta urinish</button>':'')+'</div>';
  if(retry)$('#retry').onclick=()=>load(true);
  $('#subtitle').textContent='Natijalar hozircha mavjud emas.';
}
function signedOut(){
  $('#board').setAttribute('aria-busy','false');
  for(const id of ['#cats','.filters','#note','.hero-side'])$(id).hidden=true;
  $('#subtitle').textContent='Reyting faqat tizimga kirganlarga ko‘rinadi.';
  $('#board').innerHTML='<div class="state locked"><div class="state-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></div>'+
    '<h2>Avval tizimga kiring</h2><p>Sinf reytingini o‘quvchi yoki o‘qituvchi hisobi bilan ko‘rish mumkin.</p>'+
    '<div class="state-actions"><a class="primary" href="/">O‘quvchi sifatida kirish</a><a class="secondary" href="/admin.html">O‘qituvchi kabineti</a></div></div>';
}

// ---------- Rendering ----------
function note(cat,data){
  const since=data.started?dayText(new Date(data.started).toLocaleDateString('en-CA',{timeZone:'Asia/Tashkent'})):null;
  const range=data.from?(data.from===data.to?dayText(data.to):dayText(data.from)+' – '+dayText(data.to)):'butun davr';
  if(cat.lifetime)return 'Kurs foizlari butun o‘quv davri bo‘yicha hisoblanadi, davr tanlovi ularni o‘zgartirmaydi. O‘qituvchi belgilagan qadamlar foizga kiradi va alohida ko‘rsatiladi.';
  if(cat.current)return 'Joriy izchillik: ketma-ket faol kunlar (kuniga kamida 1 daqiqa), bugun yoki kechagacha. Davr tanlovi ta’sir qilmaydi.';
  const tracked=since?'Faollik '+since+' dan beri yoziladi; undan oldingi vaqt hisoblanmaydi.':'Faollik statistikasi hali yozilmagan.';
  if(cat.id==='exercises')return (state.period==='all'?'O‘quvchining o‘zi bajargan mashqlari (o‘qituvchi belgilaganlari kirmaydi).':'Davr: '+range+'. Shu davrda o‘quvchi birinchi marta o‘zi bajargan mashqlar. ')+(state.period==='all'?'':tracked);
  return 'Davr: '+range+'. Faqat dars sahifasi ochiq va o‘quvchi faol bo‘lgan vaqt. '+tracked;
}
function chips(e,cat){
  const all=[
    ['overall','Umumiy',e.overall+'%'],['html','HTML',e.html+'%'],['css','CSS',e.css+'%'],
    ['active','Faollik',duration(e.active)],['coding','Kod',duration(e.coding)],['exercises','Mashq',e.exercises],['streak','🔥',e.streak+' kun']
  ];
  return all.filter(([id])=>id!==cat.id).map(([id,label,v])=>'<span class="chip c-'+id+'"><b>'+esc(label)+'</b> '+esc(String(v).replace('.',','))+'</span>').join('')+
    (e.awarded&&cat.lifetime?'<span class="chip awarded" title="O‘qituvchi belgilagan qadamlar (foizga kiritilgan)">+'+e.awarded+' o‘qituvchi</span>':'');
}
const medal=r=>r===1?'gold':r===2?'silver':r===3?'bronze':'';
const crown='<svg class="crown" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/></svg>';
function podium(top,cat){
  const order=[top[1],top[0],top[2]];
  return '<div class="podium" role="list" aria-label="Eng yaxshi uchlik">'+order.map((e,i)=>{
    if(!e)return '<div class="place empty" aria-hidden="true"></div>';
    const m=medal(e.rank),slot=['p2','p1','p3'][i];
    return '<div class="place '+slot+' '+m+(e.me?' me':'')+'" role="listitem" data-name="'+esc(e.name)+'">'+
      (e.rank===1?crown:'')+'<div class="halo">'+avatar(e.name,'lg')+'<span class="medal" aria-label="'+e.rank+'-o‘rin">'+e.rank+'</span></div>'+
      '<strong class="pname">'+esc(e.name)+(e.me?' <span class="you">Siz</span>':'')+(e.hidden?' <span class="hid">yashirin</span>':'')+'</strong>'+
      '<span class="pvalue">'+show(cat,e.v)+'</span>'+
      '<div class="plinth"><span>'+e.rank+'</span></div></div>';
  }).join('')+'</div>';
}
function row(e,cat,max,i){
  const pct=cat.unit==='pct'?e.v:max?e.v/max*100:0;
  const href=state.role==='teacher'&&e.id?' href="/admin.html#oquvchi/'+encodeURIComponent(e.id)+'/faollik"':'';
  const tag=href?'a':'div';
  return '<li class="row '+medal(e.rank)+(e.me?' me':'')+(e.rank?'':' unranked')+'" data-i="'+i+'" data-name="'+esc(e.name)+'">'+
    '<span class="rank">'+(e.rank?e.rank:'–')+'</span>'+avatar(e.name)+
    '<'+tag+' class="main"'+href+'><span class="name">'+esc(e.name)+(e.me?' <span class="you">Siz</span>':'')+(e.hidden?' <span class="hid">yashirin</span>':'')+'</span>'+
    '<span class="chips">'+chips(e,cat)+'</span></'+tag+'>'+
    '<span class="metric"><span class="mval">'+show(cat,e.v)+'</span><span class="track"><span class="fill" data-w="'+Math.max(0,Math.min(100,pct)).toFixed(1)+'"></span></span></span></li>';
}
function render(){
  const data=state.data.get(state.period);if(!data)return;
  const cat=CATS.find(c=>c.id===state.cat),board=$('#board');
  board.setAttribute('aria-busy','false');
  $('#viewer').textContent=state.role==='teacher'?'O‘qituvchi ko‘rinishi':'Sinf reytingi';
  $('#who').hidden=false;$('#who').textContent=state.role==='teacher'?'O‘qituvchi':(data.self?.name||'');
  $('#home').href=state.role==='teacher'?'/admin.html':'/';
  $('#profileOpen').hidden=state.role!=='student';$('#weeklyLink').hidden=state.role!=='student';
  $('#subtitle').textContent=data.entries.length+' o‘quvchi · '+cat.label+' · yangilangan '+clock(data.generatedAt);
  $('#note').textContent=note(cat,data);
  const list=ranked(data.entries,cat),q=state.query;
  const max=Math.max(0,...list.map(e=>e.v));
  let html='';
  if(state.role==='student'&&data.self?.hidden)html+='<p class="banner">Siz umumiy reytingda ko‘rinmaysiz. Natijalaringizni faqat siz va o‘qituvchi ko‘radi. <button type="button" class="link" id="hiddenProfile">Profilda o‘zgartirish</button></p>';
  if(!data.entries.length){board.innerHTML=html+'<div class="state empty"><div class="state-icon" aria-hidden="true">☆</div><h2>Hali o‘quvchilar yo‘q</h2><p>Reyting birinchi o‘quvchi ro‘yxatdan o‘tgach paydo bo‘ladi.</p></div>';wire();return;}
  const ranks=list.filter(e=>e.rank);
  if(q){
    const hits=list.filter(e=>e.name.toLowerCase().includes(q));
    if(!hits.length){board.innerHTML=html+'<div class="state empty small"><h2>Hech kim topilmadi</h2><p>«'+esc(state.query)+'» nomli o‘quvchi yo‘q.</p></div>';wire();return;}
    state.view={items:hits,offset:0,cat,max,total:list.length,search:true};
  }else{
    if(!ranks.length)html+='<div class="state empty"><div class="state-icon" aria-hidden="true">◔</div><h2>Bu davrda hali natija yo‘q</h2><p>'+
      (cat.unit==='time'||cat.id==='exercises'?'Darslar boshlangach shu yerda paydo bo‘ladi.':'Birinchi natijalar shu yerda paydo bo‘ladi.')+'</p></div>';
    else html+=podium(ranks.slice(0,3),cat);
    // The podium stays outside the pages; ranked rows follow, then students without a result yet.
    const podiumCount=Math.min(3,ranks.length);
    state.view={items:list.slice(podiumCount),offset:podiumCount,cat,max,total:list.length,search:false};
  }
  board.innerHTML=html+'<div id="list"></div>';paint(board);
  $('#hiddenProfile')?.addEventListener('click',openProfile);
  renderList();
}
// Client-side pages over the already loaded period: changing pages never calls the server.
function renderList(){
  const v=state.view,host=$('#list');if(!v||!host)return;
  const pages=Math.max(1,Math.ceil(v.items.length/state.size));state.page=Math.min(Math.max(1,state.page),pages);
  const start=(state.page-1)*state.size,slice=v.items.slice(start,start+state.size);
  const from=v.offset+start+1,to=v.offset+start+slice.length;
  const summary=v.search?v.items.length+' ta topildi ('+v.total+' o‘quvchidan) · '+(slice.length?(start+1)+'–'+(start+slice.length):'0')+' ko‘rsatilmoqda'
    :'Jami '+v.total+' o‘quvchi · '+(slice.length?from+'–'+to:'1–'+v.offset)+' ko‘rsatilmoqda';
  host.innerHTML=(slice.length?'<ol class="rows">'+slice.map((e,i)=>row(e,v.cat,v.max,i)).join('')+'</ol>':'')+pager(pages,summary);
  wire();
}
function pageList(n,cur){
  if(n<=7)return Array.from({length:n},(_,i)=>i+1);
  const set=new Set([1,n,cur-1,cur,cur+1].filter(x=>x>=1&&x<=n)),out=[];
  [...set].sort((a,b)=>a-b).forEach((x,i,a)=>{if(i&&x-a[i-1]>1)out.push(0);out.push(x);});return out;
}
function pager(pages,summary){
  const cur=state.page,arrow=d=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(d<0?'m15 18-6-6 6-6':'m9 18 6-6-6-6')+'"/></svg>';
  return '<nav class="pager" aria-label="Sahifalar"><p class="pager-info" id="pagerInfo">'+summary+'</p>'+
    (pages>1?'<div class="pager-nav"><button type="button" class="pg pg-step" data-page="'+(cur-1)+'"'+(cur===1?' disabled':'')+' aria-label="Oldingi sahifa">'+arrow(-1)+'<span>Oldingi</span></button>'+
      pageList(pages,cur).map(n=>n?'<button type="button" class="pg" data-page="'+n+'"'+(n===cur?' aria-current="page"':'')+' aria-label="'+n+'-sahifa">'+n+'</button>':'<span class="pg-gap" aria-hidden="true">…</span>').join('')+
      '<button type="button" class="pg pg-step" data-page="'+(cur+1)+'"'+(cur===pages?' disabled':'')+' aria-label="Keyingi sahifa"><span>Keyingi</span>'+arrow(1)+'</button></div>':'')+
    '<label class="pager-size">Sahifada <select id="pageSize">'+SIZES.map(n=>'<option'+(n===state.size?' selected':'')+'>'+n+'</option>').join('')+'</select></label></nav>';
}
function goPage(n,focus){
  state.page=n;renderList();
  const top=$('#list');if(top&&top.getBoundingClientRect().top<0)top.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  if(focus)$('#list .pg[aria-current]')?.focus({preventScroll:true});
}
$('#board').addEventListener('click',e=>{const b=e.target.closest('.pg');if(b&&!b.disabled)goPage(+b.dataset.page,true);});
$('#board').addEventListener('change',e=>{if(e.target.id!=='pageSize')return;state.size=+e.target.value;localStorage.setItem(SIZE_KEY,state.size);state.page=1;renderList();});
function wire(){
  const board=$('#board');paint(board);
  board.querySelectorAll('.row').forEach(r=>r.style.setProperty('--i',Math.min(+r.dataset.i,14)));
  requestAnimationFrame(()=>board.querySelectorAll('.fill').forEach(f=>f.style.setProperty('--w',f.dataset.w+'%')));
  meBar();
}
let observer;
function meBar(){
  observer?.disconnect();const bar=$('#meBar'),data=state.data.get(state.period),v=state.view;
  const at=v&&!state.query?v.items.findIndex(e=>e.me):-1,onPodium=!!$('#board .place.me');
  if(state.query||!data||(at<0&&!onPodium)){bar.hidden=true;return;}
  const cat=CATS.find(c=>c.id===state.cat),me=ranked(data.entries,cat).find(e=>e.me);
  $('#meJump').innerHTML=avatar(me.name,'sm')+'<span>Sizning o‘rningiz</span><b>'+(me.rank?'#'+me.rank:'–')+'</b><span class="mval">'+show(cat,me.v)+'</span>';paint(bar);
  const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';
  $('#meJump').onclick=()=>{
    if(at>=0){const page=Math.floor(at/state.size)+1;if(page!==state.page){state.page=page;renderList();}}
    const mine=$('#board .me');if(!mine)return;
    mine.scrollIntoView({behavior:reduce(),block:'center'});mine.classList.add('flash');setTimeout(()=>mine.classList.remove('flash'),1200);
  };
  const mine=$('#board .me');
  if(!mine){bar.hidden=false;return;}
  observer=new IntersectionObserver(([x])=>{bar.hidden=x.isIntersecting;},{threshold:.6});observer.observe(mine);
}

// ---------- Theme ----------
const THEME='wb.leaderboard.theme';
function applyTheme(t){if(t)document.documentElement.dataset.theme=t;else delete document.documentElement.dataset.theme;}
try{applyTheme(localStorage.getItem(THEME));}catch{}
$('#theme').onclick=()=>{
  const dark=document.documentElement.dataset.theme?document.documentElement.dataset.theme==='dark':matchMedia('(prefers-color-scheme: dark)').matches;
  const next=dark?'light':'dark';applyTheme(next);try{localStorage.setItem(THEME,next);}catch{}
};

// ---------- Profile (the signed-in student's own data only) ----------
async function openProfile(){
  const dialog=$('#profile');if(!dialog.open)dialog.showModal();
  if(state.profile&&Date.now()-state.profileAt<COOLDOWN){drawProfile();return;}
  $('#profileBody').innerHTML='<div class="tiles">'+Array.from({length:8},()=>'<div class="tile sk"><span class="sk-line"></span><span class="sk-line short"></span></div>').join('')+'</div><div class="sk-block"></div>';
  try{state.profile=await api('leaderboardProfile');state.profileAt=Date.now();drawProfile();}
  catch(e){
    if(e.status===401){dialog.close();signedOut();return;}
    $('#profileBody').innerHTML='<div class="state error small"><h2>Profilni yuklab bo‘lmadi</h2><p>'+esc(e.message)+'</p><button type="button" class="primary" id="profileRetry">Qayta urinish</button></div>';
    $('#profileRetry').onclick=()=>{state.profileAt=0;openProfile();};
  }
}
$('#profileOpen').onclick=openProfile;
$('#profileClose').onclick=()=>$('#profile').close();
$('#profile').addEventListener('click',e=>{if(e.target===e.currentTarget)e.currentTarget.close();});
function drawProfile(){
  const p=state.profile,since=p.started?new Date(p.started).toLocaleDateString('en-CA',{timeZone:'Asia/Tashkent'}):null;
  const total=p.days.reduce((s,d)=>s+d.active,0),coding=p.days.reduce((s,d)=>s+d.coding,0);
  const tiles=[
    ['Umumiy natija',p.overall.toString().replace('.',',')+'%','HTML '+String(p.html).replace('.',',')+'% · CSS '+String(p.css).replace('.',',')+'%','accent'],
    ['O‘zim bajargan mashqlar',p.exercises,p.awarded?'+'+p.awarded+' ta o‘qituvchi belgilagan':'Hammasi o‘zingizniki','green'],
    ['Yechilgan testlar',p.quizzes,'Barcha javoblar to‘g‘ri','violet'],
    ['Tugallangan mavzular',p.topicsCompleted+' / '+p.topicsTotal,'HTML va CSS','amber'],
    ['Joriy izchillik',p.streak.current+' kun','Eng uzuni: '+p.streak.best+' kun','fire'],
    ['Faol vaqt (1 yil)',duration(total),'Kod yozish: '+duration(coding),'teal']
  ];
  $('#profileTitle').textContent=p.name;
  $('#profileBody').innerHTML='<div class="tiles">'+tiles.map(([k,v,s,c])=>'<div class="tile t-'+c+'"><span class="tk">'+esc(k)+'</span><b class="tv">'+esc(v)+'</b><span class="ts">'+esc(s)+'</span></div>').join('')+'</div>'+
    '<section class="panel"><div class="panel-head"><h3>Yillik faollik</h3><span class="legend">Kam <i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i> Ko‘p</span></div>'+heatmap(p,since)+
    '<p class="fine">'+(since?'Faollik '+dayText(since)+' dan beri yoziladi. Chiziqli kataklar: o‘sha kunlar uchun ma’lumot yo‘q.':'Faollik hali yozilmagan.')+'</p></section>'+
    '<section class="panel"><div class="panel-head"><h3>So‘nggi 14 kun</h3><span class="legend"><i class="k-coding"></i> Kod yozish <i class="k-other"></i> Boshqa faollik</span></div>'+bars(p)+'</section>'+
    '<section class="panel privacy"><label class="switch"><input type="checkbox" id="hideMe"'+(p.hidden?' checked':'')+'><span class="knob" aria-hidden="true"></span>'+
    '<span><b>Umumiy reytingda ko‘rinmaslik</b><small>Sinfdoshlar sizni reytingda ko‘rmaydi. Profilingiz va o‘qituvchi ko‘radigan statistika o‘zgarmaydi.</small></span></label><p class="fine" id="hideStatus" role="status"></p></section>';
  for(const cell of $('#profileBody').querySelectorAll('[data-x]')){cell.style.setProperty('--x',cell.dataset.x);cell.style.setProperty('--y',cell.dataset.y);}
  for(const b of $('#profileBody').querySelectorAll('[data-h]'))b.style.setProperty('--h',b.dataset.h+'%');
  $('#hideMe').onchange=async e=>{
    const box=e.target,want=box.checked;box.disabled=true;$('#hideStatus').textContent='Saqlanmoqda…';
    try{await api('leaderboardVisibility',{hidden:want});p.hidden=want;state.data.clear();$('#hideStatus').textContent=want?'Endi umumiy reytingda ko‘rinmaysiz.':'Endi umumiy reytingda ko‘rinasiz.';load(true);}
    catch(err){box.checked=!want;$('#hideStatus').textContent='Saqlab bo‘lmadi: '+err.message;}
    finally{box.disabled=false;}
  };
}
function heatmap(p,since){
  const byDay=new Map(p.days.map(d=>[d.day,d])),end=new Date(p.today+'T00:00:00Z');
  const start=new Date(end);start.setUTCDate(start.getUTCDate()-364-((end.getUTCDay()+6)%7));
  let cells='',months='',col=0,lastMonth=-1;
  for(const d=new Date(start);d<=end;d.setUTCDate(d.getUTCDate()+1)){
    const key=d.toISOString().slice(0,10),row=(d.getUTCDay()+6)%7;
    if(row===0&&d.getUTCMonth()!==lastMonth&&d.getUTCDate()<=7){months+='<span class="mon" data-x="'+col+'" data-y="0">'+MONTHS_SHORT[d.getUTCMonth()]+'</span>';lastMonth=d.getUTCMonth();}
    const x=byDay.get(key),min=x?x.active/60:0,level=!x||min<1?0:min<15?1:min<45?2:min<90?3:4;
    const none=!since||key<since;
    const label=dayText(key)+': '+(none?'ma’lumot yo‘q':duration(x?.active||0)+(x?.exercises?', '+x.exercises+' ta mashq':''));
    cells+='<i class="hm l'+level+(none?' none':'')+(key===p.today?' today':'')+'" data-x="'+col+'" data-y="'+row+'" title="'+esc(label)+'"></i>';
    if(row===6)col++;
  }
  const activeDays=p.days.filter(d=>d.active>=60).length;
  return '<div class="heat-wrap"><div class="heat" role="img" aria-label="Yillik faollik xaritasi: '+activeDays+' ta faol kun">'+months+cells+'</div></div>';
}
function bars(p){
  const byDay=new Map(p.days.map(d=>[d.day,d])),out=[],end=new Date(p.today+'T00:00:00Z');
  for(let i=13;i>=0;i--){const d=new Date(end);d.setUTCDate(d.getUTCDate()-i);const k=d.toISOString().slice(0,10);out.push([k,byDay.get(k)]);}
  const max=Math.max(60,...out.map(([,x])=>x?.active||0));
  return '<div class="bars" role="img" aria-label="So‘nggi 14 kundagi faol vaqt">'+out.map(([k,x])=>{
    const a=x?.active||0,c=x?.coding||0;
    return '<div class="col" title="'+esc(dayText(k)+': '+duration(a)+', kod '+duration(c))+'"><div class="stack" data-h="'+(a/max*100).toFixed(1)+'">'+
      '<span class="seg-other" data-h="'+(a?((a-c)/a*100).toFixed(1):0)+'"></span><span class="seg-coding" data-h="'+(a?(c/a*100).toFixed(1):0)+'"></span></div>'+
      '<span class="day">'+Number(k.slice(8))+'</span></div>';
  }).join('')+'</div>';
}

controls();skeleton();load();
})();
