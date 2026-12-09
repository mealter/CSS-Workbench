'use strict';
// Teacher activity analytics: "Sinf faolligi", classroom interval report, per-student "Faollik" tab, parent report.
// Read-only. Uses the dashboard's teacher session (request/byId/create/sessionVersion/detail/courseSteps from admin.js).
const ActivityUI=(()=>{
  const R=window.ActivityReport;
  const STATUS={active:['Faol','ok'],idle:['Harakatsiz','warn'],away:['Boshqa oynada','away'],offline:['Aloqa yo‘q','off'],none:['Ma’lumot yo‘q','off']};
  const POLL=120000;  // the overview refreshes every 2 minutes while visible (and on demand)
  const MULTI='Bir vaqtda ikki qurilmadan foydalanilganda 5 daqiqalik oraliq chegaralarida vaqt biroz ortiqcha hisoblanishi mumkin.';
  const RECORDED='Bu Web Workbench ichida qayd etilgan faollik. U o‘quvchi platformadan tashqarida nima qilganini ko‘rsatmaydi.';
  const topicTitle=new Map(curriculum.map(t=>[t.id,t.title]));
  const lessonName=key=>{
    if(!key)return '';
    if(key.startsWith('weekly/'))return 'Haftalik test';
    const [topic]=key.split('/');return (topicTitle.get(topic)||topic)+' · '+(courseSteps.get(key)?.title||key);
  };
  const el=(tag,cls,text)=>{const e=create(tag,text);if(cls)e.className=cls;return e;};
  const pill=status=>{const [label,kind]=STATUS[status]||STATUS.none,p=el('span','pill '+kind);p.append(el('i','dot'),label);return p;};
  function ago(iso,now){
    if(!iso)return 'Ma’lumot yo‘q';
    const m=Math.max(0,Math.round((now-Date.parse(iso))/60000));
    if(m<1)return 'hozirgina';if(m<60)return m+' daqiqa oldin';if(m<1440)return Math.floor(m/60)+' soat oldin';
    return R.dateTime(iso);
  }
  const skeleton=(root,n=3,cls='sk-card')=>{root.replaceChildren(...Array.from({length:n},()=>el('div','skeleton '+cls)));root.setAttribute('aria-busy','true');};
  const done=root=>root.removeAttribute('aria-busy');
  let tip;
  function tooltip(target,lines){
    const show=()=>{tip??=document.body.appendChild(el('div','viz-tip'));tip.replaceChildren(...lines().map((l,i)=>el(i?'span':'strong','',l)));tip.hidden=false;
      const r=target.getBoundingClientRect();tip.style.left=Math.min(innerWidth-tip.offsetWidth-8,Math.max(8,r.left+r.width/2-tip.offsetWidth/2))+'px';
      tip.style.top=(r.top+scrollY-tip.offsetHeight-8<scrollY?r.bottom+scrollY+8:r.top+scrollY-tip.offsetHeight-8)+'px';};
    const hide=()=>{if(tip)tip.hidden=true;};
    target.addEventListener('pointerenter',show);target.addEventListener('pointerleave',hide);
    target.addEventListener('focus',show);target.addEventListener('blur',hide);
  }
  const SERIES=[['coding','Kod yozish','s1'],['engaged','O‘qish, dars va testlar','s2'],['idle','Harakatsiz','s3'],['away','Boshqa oynada','s4']];
  function legend(items){const l=el('div','legend');for(const [,label,cls] of items){const i=el('span');i.append(el('i','swatch '+cls),label);l.append(i);}return l;}
  const parts=d=>({coding:d.coding||0,engaged:(d.active||0)-(d.coding||0),idle:d.idle||0,away:d.away||0});

  // ---------- Sinf faolligi (live overview) ----------
  let live=null,pollTimer=0,lastLoad=0,loadingLive=false,filter='all',unavailable=false;
  const wantPoll=()=>!byId('dashboard').hidden&&!byId('overview').hidden&&document.visibilityState==='visible'&&!unavailable;
  function schedule(){clearTimeout(pollTimer);if(wantPoll())pollTimer=setTimeout(()=>refresh(),POLL);}
  async function refresh(manual){
    if(loadingLive||(!manual&&!wantPoll()))return;
    loadingLive=true;const version=sessionVersion,btn=byId('actRefresh');btn.disabled=true;btn.textContent='Yangilanmoqda…';
    if(!live)skeleton(byId('actCards'),6);
    try{
      const data=await request('teacherActivityLive');if(version!==sessionVersion)return;
      live=data;unavailable=false;drawLive();
    }catch(err){
      if(version!==sessionVersion)return;
      unavailable=/yoqilmagan/.test(err.message);
      byId('actStatus').textContent=unavailable?'Faollik statistikasi hali yoqilmagan (ma’lumotlar bazasi yangilanishi kutilmoqda).':'Faollik ma’lumotlarini yuklab bo‘lmadi. '+err.message;
      if(!live){byId('actCards').replaceChildren();done(byId('actCards'));}
    }finally{loadingLive=false;lastLoad=Date.now();btn.disabled=false;btn.textContent='Yangilash';schedule();}
  }
  function drawLive(){
    const {students,now,today}=live,cards=byId('actCards'),tiles=byId('actTiles');
    const count=s=>students.filter(x=>s.includes(x.status)).length;
    const todayActive=students.map(s=>s.today?.active||0),activeStudents=todayActive.filter(Boolean);
    const total=todayActive.reduce((a,b)=>a+b,0),tasks=students.reduce((a,s)=>a+(s.today?.exercises||0)+(s.today?.quizzes||0),0);
    tiles.replaceChildren();
    for(const [label,value,kind] of [['Faol',count(['active']),'ok'],['Harakatsiz',count(['idle']),'warn'],['Boshqa oynada',count(['away']),'away'],['Aloqa yo‘q',count(['offline','none']),'off'],
      ['Bugun jami faol vaqt',R.duration(total)],['O‘rtacha faol vaqt',activeStudents.length?R.duration(total/activeStudents.length):'—'],['Bugun bajarilgan topshiriqlar',tasks]]){
      const t=el('div','act-tile'+(kind?' '+kind:''));if(kind)t.append(el('i','dot'));t.append(el('span','',label),el('strong','',String(value)));tiles.append(t);
    }
    byId('actTiles').lastChild.title='O‘quvchilarning o‘zi bajargan mashq va mavzu testlari (o‘qituvchi belgilari hisobga olinmaydi).';
    byId('actStatus').textContent='Sahifa yangilandi: '+R.clockTime(new Date(now).toISOString())+' · Bugun: '+R.longDate(today)+(live.started?'':' · O‘quvchilardan hali xabar kelmagan');
    drawSettings();
    const order={active:0,idle:1,away:2,offline:3,none:4},sort=byId('actSort').value;
    const list=students.filter(s=>filter==='all'||(filter==='offline'?['offline','none'].includes(s.status):s.status===filter)).sort((a,b)=>
      sort==='name'?a.name.localeCompare(b.name):sort==='active'?(b.today?.active||0)-(a.today?.active||0):
      sort==='last'?(Date.parse(b.lastActive)||0)-(Date.parse(a.lastActive)||0):order[a.status]-order[b.status]||a.name.localeCompare(b.name));
    const frag=document.createDocumentFragment();
    for(const s of list){
      const card=el('button','act-card '+(STATUS[s.status]||STATUS.none)[1]);card.type='button';card.dataset.student=s.id;
      card.onclick=()=>{location.hash='oquvchi/'+encodeURIComponent(s.id)+'/faollik';};
      const head=el('div','act-card-head'),avatar=el('span','avatar',s.name.slice(0,2).toUpperCase());
      const who=el('div');who.append(el('strong','',s.name),pill(s.status));head.append(avatar,who);
      const t=s.today||{};
      const where=s.lesson?lessonName(s.lesson):s.course?(s.course==='html'?'HTML kursi':'CSS kursi'):'';
      const meta=el('p','act-meta');
      // The status is as of the student's last report (about every 5 minutes), never "right now".
      meta.append(el('span','fresh','Holat yangilangan: '+ago(s.seen,now)),el('span','','So‘nggi faollik: '+ago(s.lastActive,now)));
      if(s.status==='offline'&&s.last&&s.last!=='closed')meta.append(el('span','','Oxirgi ma’lum holat: '+STATUS[s.last][0]));
      if(where)meta.append(el('span','where',where));
      const stats=el('dl','act-stats');
      for(const [label,v] of [['Faol',R.duration(t.active)],['Kod yozish',R.duration(t.coding)],['Harakatsiz',R.duration(t.idle)],['Boshqa oynada',R.duration(t.away)],['Topshiriqlar',String((t.exercises||0)+(t.quizzes||0))]]){
        const box=el('div');box.append(el('dt','',label),el('dd','',v));stats.append(box);
      }
      card.append(head,meta,stats);frag.append(card);
    }
    cards.replaceChildren(frag);done(cards);
    if(!list.length)cards.append(el('p','muted','Bu holatda o‘quvchi yo‘q.'));
  }

  // ---------- On/off switch and monthly usage ----------
  function drawSettings(){
    const st=live?.settings,usage=byId('actUsage'),sw=byId('actSwitch');
    if(!st){usage.textContent='';sw.hidden=true;return;}
    const n=v=>String(Math.round(Number(v))).replace(/(\d)(?=(\d{3})+$)/g,'$1 ');
    usage.textContent=(live.serverOff?'Faollik qaydi server sozlamasi bilan o‘chirilgan':st.enabled?'Faollik qaydi yoqilgan':'Faollik qaydi o‘chirilgan')+
      ' · Bu oy: '+n(st.calls)+' / '+n(st.cap)+' so‘rov'+(st.over?' (oylik limit tugadi: o‘quvchilar xabari keyingi oygacha qabul qilinmaydi)':'');
    sw.hidden=false;sw.textContent=st.enabled?'Faollik qaydini o‘chirish':'Faollik qaydini yoqish';
    sw.dataset.enabled=String(st.enabled);
  }
  async function toggle(){
    const enable=byId('actSwitch').dataset.enabled!=='true';
    if(!enable&&!confirm('Faollik qaydi o‘chirilsinmi? Kurs ishlari, saqlash va kirish odatdagidek ishlaydi. O‘quvchilar brauzerlari xabar yuborishni to‘xtatadi (12 soatgacha qayta tekshirmaydi).'))return;
    const sw=byId('actSwitch'),version=sessionVersion;sw.disabled=true;
    try{const r=await request('teacherActivitySettings',{enabled:enable});if(version===sessionVersion&&live){live.settings=r.settings;drawSettings();}}
    catch(err){byId('actUsage').textContent=err.message;}
    finally{sw.disabled=false;}
  }

  // ---------- Dars hisoboti (interval) ----------
  let interval=null;
  function defaults(){
    const now=Date.now(),end=Math.floor(now/300000)*300000;
    byId('ivDate').value=R.tashkentDay(end);byId('ivTo').value=R.clockTime(new Date(end).toISOString());
    byId('ivFrom').value=R.clockTime(new Date(end-3600000).toISOString());
    if(byId('ivFrom').value>byId('ivTo').value)byId('ivFrom').value='00:00';
  }
  async function loadInterval(e){
    e?.preventDefault();
    const day=byId('ivDate').value,from=byId('ivFrom').value,to=byId('ivTo').value,out=byId('ivTable');
    if(!day||!/^\d\d:\d\d$/.test(from)||!/^\d\d:\d\d$/.test(to)||from>=to){out.replaceChildren(el('p','muted','Sana va vaqt oralig‘ini to‘g‘ri tanlang (boshlanish tugashdan oldin).'));return;}
    const snap=t=>{const [h,m]=t.split(':').map(Number);const x=h*60+Math.round(m/5)*5;return String(Math.floor(x/60)).padStart(2,'0')+':'+String(x%60).padStart(2,'0');};
    const button=byId('ivGo'),version=sessionVersion;button.disabled=true;button.textContent='Yuklanmoqda…';skeleton(out,4,'sk-row');
    try{
      interval=await request('teacherActivityInterval',{from:R.instant(day,snap(from)),to:R.instant(day,snap(to)==='24:00'?'23:55':snap(to))});
      if(version===sessionVersion)drawInterval();
    }catch(err){out.replaceChildren(el('p','muted',err.message));}
    finally{button.disabled=false;button.textContent='Hisobotni ko‘rsatish';done(out);}
  }
  function drawInterval(){
    const out=byId('ivTable'),span=Date.parse(interval.to)-Date.parse(interval.from),sort=byId('ivSort').value;
    const rows=interval.students.map(s=>({...s,tasks:s.exercises+s.quizzes,observed:s.active+s.idle+s.away}))
      .sort((a,b)=>sort==='name'?a.name.localeCompare(b.name):sort==='last'?(Date.parse(b.lastActive)||0)-(Date.parse(a.lastActive)||0):(b[sort]-a[sort])||a.name.localeCompare(b.name));
    const head=el('p','iv-head',R.longDate(R.tashkentDay(Date.parse(interval.from)))+', '+R.clockTime(interval.from)+'–'+R.clockTime(interval.to)+' (Toshkent vaqti) · '+R.duration(span));
    const notes=[el('p','note','“Kuzatilmagan” — o‘quvchi brauzeri bu vaqtda xabar yubormagan (sahifa yopiq, aloqa yo‘q yoki uzoq vaqt harakatsiz). Bu o‘quvchi darsda bo‘lmagan yoki chalg‘igan degani emas.')];
    if(!interval.started||Date.parse(interval.to)<=Date.parse(interval.started))notes.push(el('p','warn-note','Bu oraliq faollik qaydi boshlanishidan oldin: ma’lumot mavjud emas.'));
    else if(Date.parse(interval.from)<Date.parse(interval.started))notes.push(el('p','warn-note','Oraliqning bir qismi faollik qaydi boshlanishidan oldin; u qism kuzatilmagan deb ko‘rsatiladi.'));
    const table=el('table','iv');const thead=el('thead'),tr=el('tr');
    for(const h of ['O‘quvchi','Faollik taqsimoti','Faol','Kod','Harakatsiz','Boshqa oynada','Kuzatilmagan','Mashqlar','Tekshiruvlar','Testlar','So‘nggi faollik'])tr.append(el('th','',h));
    thead.append(tr);table.append(thead);const body=el('tbody');
    for(const s of rows){
      const r=el('tr'),unobserved=Math.max(0,span-s.observed),bar=el('div','stack');r.dataset[sort]=String(s[sort]??'');
      for(const [k,label,cls] of [...SERIES,['unobserved','Kuzatilmagan','s0']]){
        const v=k==='unobserved'?unobserved:parts(s)[k];if(!v)continue;
        const seg=el('span','seg '+cls);seg.style.width=(100*v/span)+'%';bar.append(seg);
      }
      bar.tabIndex=0;bar.setAttribute('role','img');
      const lines=()=>[s.name,'Kod yozish: '+R.duration(s.coding),'O‘qish, dars va testlar: '+R.duration(s.active-s.coding),'Harakatsiz: '+R.duration(s.idle),'Boshqa oynada: '+R.duration(s.away),'Kuzatilmagan: '+R.duration(unobserved)];
      bar.setAttribute('aria-label',lines().join(', '));tooltip(bar,lines);
      const name=el('th','',s.name);name.scope='row';const cell=el('td');cell.append(bar);
      r.append(name,cell,...[R.shortDuration(s.active),R.shortDuration(s.coding),R.shortDuration(s.idle),R.shortDuration(s.away),R.shortDuration(unobserved),s.exercises,s.checks+(s.checks?' ('+s.checks_ok+' ✓)':''),s.quizzes,s.lastActive?R.dateTime(s.lastActive):'—'].map(v=>el('td','num',String(v))));
      body.append(r);
    }
    table.append(body);const wrap=el('div','table-wrap');wrap.append(table);
    out.replaceChildren(head,legend([...SERIES,['u','Kuzatilmagan','s0']]),wrap,...notes);
  }

  // ---------- Per-student "Faollik" tab ----------
  let studentData=null,range=null,current='',selectedDay='';
  function setTab(which){
    const activity=which==='activity';
    byId('tabActivity').setAttribute('aria-selected',String(activity));byId('tabManage').setAttribute('aria-selected',String(!activity));
    byId('managePanel').hidden=activity;byId('activityPanel').hidden=!activity;byId('recovery').hidden=activity||!active;
    if(activity&&(!studentData||current!==active))loadStudent('hafta');
  }
  async function loadStudent(preset,custom){
    const id=active,version=sessionVersion,panel=byId('actBody');current=id;
    for(const b of byId('actPresets').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.preset===preset));
    skeleton(panel,6);
    try{
      const today=live?.today||R.tashkentDay(Date.now());
      const p=R.presets(today,live?.started||studentData?.started),choice=custom||(p[preset]||p.hafta).slice(1);
      const data=await request('teacherActivityStudent',{username:id,from:choice[0],to:choice[1],yearFrom:R.addDays(today,-370)});
      if(version!==sessionVersion||active!==id)return;
      studentData=data;
      const fresh=R.presets(data.today,data.started);
      range=custom?{label:'Sana oralig‘i',from:choice[0],to:choice[1]}:{label:(fresh[preset]||fresh.hafta)[0],from:(fresh[preset]||fresh.hafta)[1],to:(fresh[preset]||fresh.hafta)[2]};
      if(preset==='jami'&&!data.started)range.from=range.to=data.today;
      drawStudent();
    }catch(err){panel.replaceChildren(el('p','muted',err.message));}
    finally{done(panel);}
  }
  function metric(label,value,hint){const m=el('div','metric');m.append(el('span','',label),el('strong','',value));if(hint)m.append(el('small','',hint));return m;}
  function drawStudent(){
    const d=studentData,s=R.summarize(d.days,range.from,range.to,d.started,d.weekly),panel=byId('actBody');
    const head=el('div','act-student-head');
    head.append(el('h3','',range.label+': '+R.longDate(range.from)+(range.from!==range.to?' — '+R.longDate(range.to):'')));
    if(d.live){const st=el('p','act-meta');st.append(pill(d.live.status),el('span','','So‘nggi faollik: '+ago(d.live.lastActive,d.now)),el('span','',lessonName(d.live.lesson)));head.append(st);}
    const notes=[];
    if(!s.availableDays)notes.push(el('p','warn-note','Bu davr uchun ma’lumot mavjud emas: faollik qaydi '+(s.startDay?R.longDate(s.startDay)+' kuni boshlangan.':'hali boshlanmagan.')));
    else if(s.unavailableDays)notes.push(el('p','warn-note',s.unavailableDays+' kun faollik qaydi boshlanishidan ('+R.longDate(s.startDay)+') oldin — ular nol emas, “ma’lumot yo‘q” deb ko‘rsatiladi.'));
    const grid=el('div','metrics');
    grid.append(metric('Faol o‘qish vaqti',R.duration(s.active)),metric('Kod yozish',R.duration(s.coding)),metric('O‘qish va dars',R.duration(s.engaged)),
      metric('Testlar bilan ishlash',R.duration(s.quiz)),metric('Harakatsiz',R.duration(s.idle)),metric('Boshqa oynada',R.duration(s.away),'kuzatilgan seanslarda'),
      metric('Faol kunlar',s.activeDays+' / '+s.availableDays),metric('Kunlik o‘rtacha',R.duration(s.average),'faol kunlarda'),
      metric('So‘nggi faol kun',d.lastActiveDay?R.longDate(d.lastActiveDay):'—'),metric('Bajarilgan mashqlar',String(s.exercises),'o‘quvchining o‘zi, takrorlarsiz'),
      metric('Kod tekshiruvlari',String(s.checks)),metric('Muvaffaqiyatli tekshiruvlar',String(s.checks_ok)),
      metric('Mavzu testlari',String(s.quizzes),'barcha javoblar to‘g‘ri'),metric('Haftalik test topshirishlar',String(s.weeklyAttempts)),metric('Ochilgan darslar',String(s.visited),'kunlik noyob'));
    panel.replaceChildren(head,...notes,grid,courseSplit(s),dailyChart(s),weeklyChart(s),heatmap(d),exports(s),el('p','note',RECORDED+' Tahminiy ko‘rsatkich: o‘quvchining diqqati yoki o‘zlashtirishining isboti emas. '+MULTI+' O‘qituvchi belgilagan natijalar bu yerda hisobga olinmaydi.'));
  }
  function courseSplit(s){
    const box=el('section','viz');box.append(el('h4','','HTML va CSS faolligi'));
    const total=s.active_html+s.active_css;
    const bar=el('div','split');
    for(const [v,label,cls] of [[s.active_html,'HTML','s1'],[s.active_css,'CSS','s2']]){const seg=el('span','seg '+cls);seg.style.width=(total?100*v/total:0)+'%';bar.append(seg);}
    const rows=el('div','split-labels');
    for(const [label,time,ex,q,cls] of [['HTML',s.active_html,s.exercises_html,s.quizzes_html,'s1'],['CSS',s.active_css,s.exercises-s.exercises_html,s.quizzes-s.quizzes_html,'s2']]){
      const r=el('p');r.append(el('i','swatch '+cls),el('strong','',label+': '),R.duration(time)+' · '+ex+' mashq · '+q+' test');rows.append(r);
    }
    if(!total)box.append(el('p','muted','Bu davrda HTML yoki CSS darslarida faol vaqt qayd etilmagan.'));else box.append(bar);
    box.append(rows);return box;
  }
  function bars(series,label,format,small){
    const max=Math.max(1,...series.map(x=>x.total));
    const step=[300000,900000,1800000,3600000,7200000,10800000,21600000].find(v=>max/v<=4)||Math.ceil(max/4/3600000)*3600000;
    const top=Math.ceil(max/step)*step,chart=el('div','bars'+(small?' small':''));
    // Axis labels and gridlines share the same tick values and positions.
    const axis=el('div','axis'),plot=el('div','plot');axis.setAttribute('aria-hidden','true');
    for(let v=0;v<=top;v+=step){
      const pos=(100*v/top)+'%',label=el('span','',R.shortDuration(v));label.style.bottom=pos;axis.append(label);
      if(v){const line=el('i','gl');line.style.bottom=pos;plot.append(line);}
    }
    for(const x of series){
      const col=el('div','col'+(x.available?'':' na')),stack=el('div','colstack');
      if(x.available)for(const [k,,cls] of SERIES){const v=x[k];if(!v)continue;const seg=el('span','seg '+cls);seg.style.height=(100*v/top)+'%';stack.append(seg);}
      col.append(stack,el('span','tick',x.tick));col.tabIndex=-1;
      tooltip(col,()=>x.available?[x.title,'Faol: '+R.duration(x.coding+x.engaged),'Kod yozish: '+R.duration(x.coding),'Harakatsiz: '+R.duration(x.idle),'Boshqa oynada: '+R.duration(x.away)]:[x.title,'Ma’lumot yo‘q (qayd boshlanishidan oldin)']);
      plot.append(col);
    }
    chart.append(axis,plot);chart.setAttribute('role','img');chart.setAttribute('aria-label',label);
    const table=el('details','table-view'),t=el('table');table.append(el('summary','','Jadval ko‘rinishi'));
    const h=el('tr');for(const c of ['Davr','Faol','Kod yozish','Harakatsiz','Boshqa oynada'])h.append(el('th','',c));t.append(h);
    for(const x of series){const r=el('tr');r.append(el('td','',x.title),...(x.available?[x.coding+x.engaged,x.coding,x.idle,x.away].map(v=>el('td','num',R.duration(v))):[el('td','','Ma’lumot yo‘q')]));t.append(r);}
    table.append(t);return [chart,table];
  }
  function dailyChart(s){
    const box=el('section','viz');box.append(el('h4','','Kunlik faollik'));
    const days=s.series;
    if(days.length>62){box.append(el('p','muted','Kunlik grafik 62 kungacha bo‘lgan davrlar uchun ko‘rsatiladi. Haftalik grafik va yillik xaritadan foydalaning.'));return box;}
    const every=Math.ceil(days.length/16);
    box.append(legend(SERIES),...bars(days.map((d,i)=>({...parts(d),available:d.available,total:d.available?d.active+d.idle+d.away:0,title:R.dayLabel(d.day),
      tick:i%every?'':days.length<=7?R.SHORT[R.weekday(d.day)]:String(Number(d.day.slice(8)))})),'Kunlik faollik grafigi',R.duration));
    return box;
  }
  function weeklyChart(s){
    const box=el('section','viz');box.append(el('h4','','Haftalik faollik'));
    const weeks=R.weeks(s.series).slice(-26);
    box.append(...bars(weeks.map(w=>({...parts(w),available:w.available,total:w.available?w.active+w.idle+w.away:0,title:R.longDate(w.week)+' haftasi',tick:String(Number(w.week.slice(8)))+'.'+w.week.slice(5,7)})),'Haftalik faollik grafigi',R.duration,true));
    return box;
  }
  function heatmap(d){
    const box=el('section','viz');box.append(el('h4','','Yillik faollik xaritasi'));
    const end=d.today,start=R.mondayOf(R.addDays(end,-364)),byDay=new Map(d.days.map(x=>[x.day,x]));
    const startDay=d.started?R.tashkentDay(Date.parse(d.started)):null;
    const grid=el('div','heat'),months=el('div','heat-months'),cells=[];
    grid.setAttribute('role','grid');grid.setAttribute('aria-label','Oxirgi 12 oy: har bir katak bir kun');
    const level=ms=>!ms?0:ms<15*60000?1:ms<45*60000?2:ms<90*60000?3:4;
    let col=0;
    for(let day=start;day<=end;day=R.addDays(day,1)){
      const x=byDay.get(day),available=!!startDay&&day>=startDay;
      const cell=el('button','cell '+(available?'l'+level(x?.active):'na'));cell.type='button';cell.dataset.day=day;cell.tabIndex=-1;
      cell.style.gridRow=String(R.weekday(day)+1);cell.style.gridColumn=String(Math.floor(R.daysBetween(start,day)/7)+1);
      cell.setAttribute('aria-label',R.dayLabel(day)+': '+(available?R.duration(x?.active||0)+' faol':'ma’lumot yo‘q'));
      tooltip(cell,()=>[R.dayLabel(day),available?'Faol: '+R.duration(x?.active||0):'Ma’lumot yo‘q (qayd boshlanishidan oldin)',...(available&&x?['Kod yozish: '+R.duration(x.coding),'Topshiriqlar: '+(x.exercises+x.quizzes)]:[])]);
      cell.onclick=()=>select(day);
      if(day.endsWith('-01')||day===start){const m=el('span','',R.MONTHS[Number(day.slice(5,7))-1].slice(0,3));m.style.gridColumn=String(Math.floor(R.daysBetween(start,day)/7)+1);months.append(m);}
      cells.push(cell);grid.append(cell);col++;
    }
    const focusIndex=Math.max(0,cells.findIndex(c=>c.dataset.day===(selectedDay||end)));cells[focusIndex].tabIndex=0;
    grid.addEventListener('keydown',e=>{
      const i=cells.indexOf(document.activeElement);if(i<0)return;
      const move={ArrowRight:7,ArrowLeft:-7,ArrowDown:1,ArrowUp:-1,Home:-i,End:cells.length-1-i}[e.key];
      if(move===undefined)return;e.preventDefault();
      const j=Math.min(cells.length-1,Math.max(0,i+move));cells[i].tabIndex=-1;cells[j].tabIndex=0;cells[j].focus();
    });
    const days=el('div','heat-days');for(const [i,n] of R.SHORT.entries())days.append(el('span','',i%2?'':n));
    const scale=el('div','heat-scale');scale.append(el('span','','Kam'));for(const l of [0,1,2,3,4])scale.append(el('i','cell l'+l));scale.append(el('span','','Ko‘p'),el('i','cell na'),el('span','','Ma’lumot yo‘q'));
    const frame=el('div','heat-frame'),inner=el('div','heat-inner');inner.append(months,grid);frame.append(days,inner);
    const info=el('div','day-detail');info.id='dayDetail';info.setAttribute('aria-live','polite');
    box.append(frame,scale,info);
    function select(day){
      selectedDay=day;for(const c of cells)c.classList.toggle('selected',c.dataset.day===day);
      const x=byDay.get(day),available=!!startDay&&day>=startDay,w=d.weekly.find(v=>v.day===day);
      info.replaceChildren(el('h5','',R.dayLabel(day)));
      if(!available){info.append(el('p','muted','Bu kun faollik qaydi boshlanishidan oldin: ma’lumot mavjud emas.'));return;}
      const g=el('dl','act-stats');
      for(const [label,v] of [['Faol',R.duration(x?.active||0)],['Kod yozish',R.duration(x?.coding||0)],['O‘qish va dars',R.duration((x?.reading||0)+(x?.other||0))],['Testlar',R.duration(x?.quiz||0)],
        ['Harakatsiz',R.duration(x?.idle||0)],['Boshqa oynada',R.duration(x?.away||0)],['Mashqlar',String(x?.exercises||0)],['Mavzu testlari',String(x?.quizzes||0)],
        ['Tekshiruvlar',(x?.checks||0)+' ('+(x?.checks_ok||0)+' muvaffaqiyatli)'],['Ochilgan darslar',String(x?.visited||0)],['Haftalik test',String(w?.attempts||0)]]){const b=el('div');b.append(el('dt','',label),el('dd','',v));g.append(b);}
      info.append(g);
    }
    if(selectedDay&&selectedDay>=start)queueMicrotask(()=>select(selectedDay));
    return box;
  }
  function exports(s){
    const box=el('div','line exports');
    const file=(name,type,data)=>{const a=el('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);};
    const base=()=>'faollik-'+detail.name+'-'+range.from+'_'+range.to;
    const rows=()=>R.reportRows(detail.name,s,range.from,range.to);
    const flash=(b,text)=>{const old=b.textContent;b.textContent=text;setTimeout(()=>{b.textContent=old;},1500);};
    const pdf=el('button','primary','Ota-onalar uchun hisobot (PDF)');pdf.type='button';pdf.onclick=()=>{printReport(s);flash(pdf,'Chop etish oynasi ochildi');};
    const xl=el('button','','Excel (.xlsx)');xl.type='button';xl.onclick=()=>{file(base()+'.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',R.xlsx('Faollik',rows()));flash(xl,'Yuklab olindi ✓');};
    const cv=el('button','','CSV');cv.type='button';cv.onclick=()=>{file(base()+'.csv','text/csv;charset=utf-8',R.csv(rows()));flash(cv,'Yuklab olindi ✓');};
    box.append(pdf,xl,cv);return box;
  }
  // Parent report: one student only, printed through the browser (Save as PDF). Entirely Uzbek Latin.
  function printReport(s){
    const root=byId('printReport'),genuine=summarizeCourses(courseSteps,structuredClone(detail.original),true,{});
    root.replaceChildren();
    root.append(el('p','print-brand','Web Workbench · HTML va CSS o‘quv platformasi'),el('h1','','O‘quv faolligi hisoboti'));
    const info=el('dl','print-info');
    for(const [k,v] of [['O‘quvchi',detail.name],['Hisobot davri',R.longDate(range.from)+' — '+R.longDate(range.to)+' (Toshkent vaqti)'],['Tayyorlangan sana',R.dateTime(new Date().toISOString())]]){info.append(el('dt','',k),el('dd','',v));}
    root.append(info,el('p','print-note',RECORDED+' Ko‘rsatkichlar brauzer orqali o‘lchangan taxminiy qiymatlar bo‘lib, diqqat yoki bilim darajasining isboti emas. '+MULTI));
    if(s.unavailableDays)root.append(el('p','print-note',s.unavailableDays+' kun uchun ma’lumot yo‘q (faollik qaydi '+(s.startDay?R.longDate(s.startDay):'—')+' kuni boshlangan).'));
    const sum=el('table','print-table');
    for(const [k,v] of [['Faol o‘qish vaqti',R.duration(s.active)],['Kod yozish',R.duration(s.coding)],['O‘qish va dars',R.duration(s.engaged)],['Testlar bilan ishlash',R.duration(s.quiz)],
      ['Faol kunlar',s.activeDays+' / '+s.availableDays],['Kunlik o‘rtacha (faol kunlarda)',R.duration(s.average)],['HTML darslarida faol vaqt',R.duration(s.active_html)],['CSS darslarida faol vaqt',R.duration(s.active_css)],
      ['O‘zi bajargan mashqlar',String(s.exercises)],['Mavzu testlari (barcha javoblar to‘g‘ri)',String(s.quizzes)],['Kod tekshiruvlari (muvaffaqiyatli)',s.checks+' ('+s.checks_ok+')'],['Haftalik test topshirishlar',String(s.weeklyAttempts)]]){
      const r=el('tr');r.append(el('th','',k),el('td','',v));sum.append(r);
    }
    root.append(el('h2','','Umumiy ko‘rsatkichlar'),sum);
    root.append(el('h2','','Kunlik faol vaqt'));
    const chart=el('div','print-chart'),max=Math.max(1,...s.series.map(d=>d.available?d.active:0));
    for(const d of s.series.slice(-62)){const c=el('div','pc');const b=el('span','pb'+(d.available?'':' na'));b.style.height=(d.available?Math.max(1,100*d.active/max):100)+'%';c.append(b,el('small','',d.day.slice(8)));chart.append(c);}
    root.append(chart,el('p','print-note','Eng baland ustun: '+R.duration(max)+'. Kulrang chiziqli ustunlar — ma’lumot yo‘q kunlar.'));
    const daily=el('table','print-table daily');const h=el('tr');for(const c of ['Sana','Faol','Kod yozish','Mashqlar','Testlar','Tekshiruvlar'])h.append(el('th','',c));daily.append(h);
    for(const d of s.series){const r=el('tr');r.append(el('td','',R.dayLabel(d.day)),...(d.available?[R.duration(d.active),R.duration(d.coding),String(d.exercises),String(d.quizzes),String(d.checks)].map(v=>el('td','',v)):[el('td','','Ma’lumot yo‘q')]));daily.append(r);}
    root.append(el('h2','','Kunlar bo‘yicha'),daily);
    const prog=el('table','print-table');
    for(const [k,v] of [['HTML kursi (o‘quvchi o‘zi bajargan)',pct(genuine.html.percentage)],['CSS kursi (o‘quvchi o‘zi bajargan)',pct(genuine.css.percentage)],
      ['HTML kursi (o‘qituvchi belgilari bilan)',pct((detail.htmlPercentage||0)/100)],['CSS kursi (o‘qituvchi belgilari bilan)',pct(detail.percentage)]]){const r=el('tr');r.append(el('th','',k),el('td','',v));prog.append(r);}
    root.append(el('h2','','HTML va CSS bo‘yicha natijalar'),prog);
    const weeklyIn=detail.weekly.filter(w=>{const day=R.tashkentDay(Date.parse(w.at));return day>=range.from&&day<=range.to;});
    root.append(el('h2','','Haftalik testlar'));
    if(!weeklyIn.length)root.append(el('p','','Bu davrda haftalik test topshirilmagan.'));
    else{const t=el('table','print-table');for(const w of weeklyIn){const r=el('tr');r.append(el('th','',w.title+' · '+R.dateTime(new Date(w.at).toISOString())),el('td','',w.score+' / '+w.maximum));t.append(r);}root.append(t);}
    document.body.classList.add('printing');
    const clean=()=>{document.body.classList.remove('printing');window.removeEventListener('afterprint',clean);};
    window.addEventListener('afterprint',clean);
    window.print();
  }

  // ---------- wiring ----------
  function init(){
    byId('actRefresh').onclick=()=>refresh(true);byId('actSwitch').onclick=toggle;
    byId('actSort').onchange=()=>live&&drawLive();
    for(const b of byId('actFilters').querySelectorAll('button'))b.onclick=()=>{filter=b.dataset.filter;for(const x of byId('actFilters').querySelectorAll('button'))x.setAttribute('aria-pressed',String(x===b));live&&drawLive();};
    byId('ivForm').onsubmit=loadInterval;byId('ivSort').onchange=()=>interval&&drawInterval();
    byId('tabManage').onclick=()=>{location.hash='oquvchi/'+encodeURIComponent(active);};
    byId('tabActivity').onclick=()=>{location.hash='oquvchi/'+encodeURIComponent(active)+'/faollik';};
    for(const b of byId('actPresets').querySelectorAll('button'))b.onclick=()=>{byId('actCustom').hidden=b.dataset.preset!=='oraliq';if(b.dataset.preset!=='oraliq')loadStudent(b.dataset.preset);else{for(const x of byId('actPresets').querySelectorAll('button'))x.setAttribute('aria-pressed',String(x===b));}};
    byId('actCustom').onsubmit=e=>{e.preventDefault();const from=byId('actFrom').value,to=byId('actTo').value;if(!from||!to||from>to){byId('actBody').replaceChildren(el('p','muted','Boshlanish sanasi tugash sanasidan oldin bo‘lsin.'));return;}loadStudent('oraliq',[from,to]);};
    document.addEventListener('visibilitychange',()=>{if(wantPoll()&&Date.now()-lastLoad>POLL-10000)refresh();else schedule();});
    defaults();
  }
  init();
  return {
    overview(){byId('overview').hidden||refresh(true);},
    student(id,tab){if(current!==id){studentData=null;selectedDay='';}setTab(tab);},
    reset(){clearTimeout(pollTimer);live=null;interval=null;studentData=null;current='';selectedDay='';unavailable=false;drawSettings();
      for(const id of ['actTiles','actCards','ivTable','actBody','printReport'])byId(id).replaceChildren();byId('actStatus').textContent='';defaults();}
  };
})();
