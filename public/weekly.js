'use strict';
const weeklyEsc = text => String(text).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const weeklyFmt = text => weeklyEsc(text).replace(/`([^`]+)`/g,'<code>$1</code>');
const weeklyCatalog = [{id:'week-1',title:'1-hafta testi',count:30}];
const weeklyUser = () => document.getElementById('who').dataset.studentId||document.getElementById('who').textContent;
const weeklyKey = testId => 'cssworkbench.weekly.'+weeklyUser()+'.'+testId;
async function weeklyApi(action, data={},testId='week-1') {
  const response=await fetch('/api/workbench',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action,testId,expectedUser:weeklyUser(),...data})});
  if(!response.ok)throw Error('Natijani saqlashning imkoni bo‘lmadi. Internet aloqasini tekshiring va qayta urinib ko‘ring.');
  return response.json();
}
function weeklyHome(container, open) {
  container.innerHTML='<h2 class="label">Haftalik testlar</h2><div class="cards">'+weeklyCatalog.map(test=>'<article class="card" data-weekly="'+weeklyEsc(test.id)+'"><h2>'+weeklyEsc(test.title)+'</h2><p>'+test.count+' ta savol · '+test.count+' ball</p><p class="weekly-latest" role="status">Natija yuklanmoqda...</p><button class="btn primary" type="button">Testni boshlash</button></article>').join('')+'</div><p><a class="btn" href="#leaderboard">Haftalik reyting</a></p>';
  for(const test of weeklyCatalog){
    const card=container.querySelector('[data-weekly="'+test.id+'"]');
    card.querySelector('button').onclick=()=>open(test.id);
    weeklyApi('weeklyLatest',{},test.id).then(({result})=>{
      if(card.isConnected)card.querySelector('.weekly-latest').textContent=result?'So‘nggi natija: '+result.score+'/'+result.maximum+' · '+Math.round(result.percentage*100)+'%':'Hali topshirilmagan';
    }).catch(()=>{if(card.isConnected)card.querySelector('.weekly-latest').textContent='Avvalgi natijani yuklab bo‘lmadi.';});
  }
}
function openLeaderboard(container) {
  let data=null, request=0, lastSuccess='', loadedKey='';
  const modes=[['first','Birinchi natija'],['best','Eng yaxshi natija'],['latest','Oxirgi natija']];
  container.innerHTML='<div class="gx leader-wrap"><a class="leader-back" href="#home">← Bosh sahifa</a><h1>Haftalik reyting</h1><p class="leader-intro">Natijalar tanlangan urinish asosida hisoblanadi.</p><div class="leader-controls"><label>Haftalik test<select id="leader-test">'+weeklyCatalog.map(t=>'<option value="'+weeklyEsc(t.id)+'">'+weeklyEsc(t.title)+'</option>').join('')+'</select></label><label>Reyting turi<select id="leader-mode">'+modes.map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join('')+'</select></label><button type="button" class="btn" id="leader-refresh">Yangilash</button></div><p id="leader-status" role="status"></p><div id="leader-content"></div></div>';
  const select=container.querySelector('#leader-test'),mode=container.querySelector('#leader-mode'),status=container.querySelector('#leader-status'),content=container.querySelector('#leader-content');
  async function load(){
    const id=++request,testId=select.value,ranking=mode.value;
    const key=testId+'/'+ranking;
    status.textContent='Ma’lumotlar yuklanmoqda...';
    if(key!==loadedKey)content.innerHTML='';
    try{
      const result=await weeklyApi('getWeeklyLeaderboard',{mode:ranking},testId);
      if(id!==request || !container.isConnected)return;
      data=result;loadedKey=key;lastSuccess=new Date(result.refreshedAt).toLocaleString('uz-UZ');
      status.textContent='Oxirgi yangilanish: '+lastSuccess;render();
    }catch{
      if(id!==request || !container.isConnected)return;
      status.textContent='Ma’lumotlarni yuklashda xatolik yuz berdi.'+(lastSuccess?' Oxirgi yangilanish: '+lastSuccess:'');
    }
  }
  function render(){
    const label=modes.find(([id])=>id===mode.value)[1];
    if(!data.count){content.innerHTML='<div class="leader-empty">Hozircha test topshirgan o‘quvchilar yo‘q.</div>';return;}
    const entry=item=>'<div class="leader-place place-'+Math.min(item.rank,3)+'"><span>'+item.rank+'-o‘rin</span><strong>'+weeklyEsc(item.username)+'</strong><b>'+item.score+'/'+item.maximum+'</b></div>';
    content.innerHTML='<div class="leader-summary"><div><span>Ishtirokchilar soni</span><strong>'+data.count+'</strong></div><div><span>O‘rtacha ball</span><strong>'+Number(data.average.toFixed(1))+'</strong></div><div><span>Eng yuqori ball</span><strong>'+data.highest+'</strong></div></div><h2>Eng yuqori natijalar</h2><div class="leader-podium">'+data.participants.slice(0,3).map(entry).join('')+'</div><div class="leader-table-head"><div><h2>Ishtirokchilar</h2><p>'+weeklyEsc(label)+'</p></div><label>O‘quvchini qidirish<input type="search" id="leader-search" placeholder="Foydalanuvchi nomi" autocomplete="off"></label></div><div class="leader-table-scroll"><table class="leader-table"><thead><tr><th>O‘rin</th><th>Foydalanuvchi nomi</th><th>To‘g‘ri javoblar</th><th>Ball</th><th>Natija (%)</th></tr></thead><tbody></tbody></table></div><p id="leader-no-match" hidden>Hech narsa topilmadi.</p>';
    const search=container.querySelector('#leader-search'),body=container.querySelector('tbody'),empty=container.querySelector('#leader-no-match');
    function filter(){
      const query=search.value.trim().toLocaleLowerCase('uz');
      const visible=data.participants.filter(p=>p.username.toLocaleLowerCase('uz').includes(query));
      body.innerHTML=visible.map(p=>'<tr'+(p.username===weeklyUser()?' class="leader-mine"':'')+'><td>'+p.rank+'</td><td>'+weeklyEsc(p.username)+(p.username===weeklyUser()?'<span class="leader-you">Sizning natijangiz</span>':'')+'</td><td>'+p.correct+'</td><td>'+p.score+'/'+p.maximum+'</td><td>'+Number((p.percentage*100).toFixed(1))+'%</td></tr>').join('');
      empty.hidden=visible.length>0;
    }
    search.addEventListener('input',filter);filter();
  }
  select.addEventListener('change',load);mode.addEventListener('change',load);container.querySelector('#leader-refresh').addEventListener('click',load);load();
}
function weeklyPicture(n) {
  const picture={
    14:'<div class="weekly-gap"><div></div><span>↕ A</span><div></div></div>',
    18:'<div class="weekly-inset"><span>↔ A</span><b>Salom!</b></div>',
    21:'<div class="weekly-buttons"><div><small>Hozirgi ko‘rinish</small><b>Yuborish</b></div><div><small>Kutilgan natija</small><b>Yuborish</b></div></div>',
    23:'<div class="weekly-pattern horizontal"></div>',
    27:'<div class="weekly-outline"><div></div><span>↕ A</span></div>',
    28:'<div class="weekly-dashed">Namuna</div>'
  };
  const descriptions={14:'Ikki karta orasidagi A masofa',18:'Kartadagi matn va chegara orasidagi A masofa',21:'Ikki tugmaning ko‘rinishi',23:'Yuqori qatorda takrorlangan shakllar',27:'Ikkita chiziq orasidagi A masofa',28:'Chiziqli kartaning ko‘rinishi'};
  return picture[n]?'<div class="weekly-picture" role="img" aria-label="'+descriptions[n]+'">'+picture[n]+'</div>':'';
}
function weeklyOptionPicture(index) {
  return '<span class="weekly-pattern weekly-mini '+['horizontal','both','vertical','single'][index]+'" aria-hidden="true"></span>';
}
async function openWeekly(container,testId='week-1') {
  let draft;
  try{draft=JSON.parse(localStorage.getItem(weeklyKey(testId))||'null');}catch{}
  container.innerHTML='<div class="gx weekly-wrap"><p role="status">Test yuklanmoqda...</p></div>';
  try{
    if(!draft){
      const exam=await weeklyApi('weeklyGet',{},testId);
      // Fisher–Yates keeps each answer ID attached to its text throughout an attempt.
      for(const q of exam.questions)for(let i=q.options.length-1;i>0;i--){
        const bytes=new Uint32Array(1);crypto.getRandomValues(bytes);const j=bytes[0]%(i+1);
        [q.options[i],q.options[j]]=[q.options[j],q.options[i]];
      }
      draft={exam,answers:{},index:0,attemptId:crypto.randomUUID(),submitting:false};
      localStorage.setItem(weeklyKey(testId),JSON.stringify(draft));
    }
    render();
  }catch{container.innerHTML='<div class="gx weekly-wrap"><p>Testni yuklab bo‘lmadi. Internet aloqasini tekshirib, qayta urinib ko‘ring.</p><button class="btn" type="button">Qayta urinish</button></div>';container.querySelector('button').onclick=()=>openWeekly(container,testId);}
  function persist(){localStorage.setItem(weeklyKey(testId),JSON.stringify(draft));}
  function render(message=''){
    const q=draft.exam.questions[draft.index],total=draft.exam.questions.length,answered=Object.keys(draft.answers).length;
    const locked=draft.submitting;
    container.innerHTML='<div class="gx weekly-wrap"><h1>'+weeklyEsc(draft.exam.title)+'</h1><p>Savol '+(draft.index+1)+' / '+total+' · Javob berilgan savollar: '+answered+' / '+total+'</p>'+
      '<nav class="weekly-nav" aria-label="Savollar">'+draft.exam.questions.map((item,i)=>'<button type="button" class="'+(draft.answers[item.id]?'answered ':'')+(i===draft.index?'current':'')+'" data-question="'+i+'" aria-label="'+(i+1)+'-savol" '+(i===draft.index?'aria-current="step"':'')+'>'+ (i+1) +'</button>').join('')+'</nav>'+
      '<section class="weekly-question"><h2>'+weeklyFmt(q.question)+'</h2>'+(q.code?'<pre><code>'+weeklyEsc(q.code)+'</code></pre>':'')+weeklyPicture(q.illustration)+
      '<fieldset '+(locked?'disabled':'')+'><legend class="sr-only">Javobni tanlang</legend>'+q.options.map(option=>'<label class="weekly-option"><input type="radio" name="weekly-answer" value="'+weeklyEsc(option.id)+'" '+(draft.answers[q.id]===option.id?'checked':'')+'><span>'+weeklyFmt(option.label)+'</span>'+(q.illustration===24?weeklyOptionPicture(['Faqat gorizontal','Gorizontal va vertikal','Faqat vertikal','Fon rasmi umuman'].findIndex(x=>option.label.startsWith(x))):'')+'</label>').join('')+'</fieldset></section>'+
      '<div class="weekly-actions"><button class="btn" data-prev '+(draft.index===0?'disabled':'')+'>Oldingi savol</button><button class="btn" data-next '+(draft.index===total-1?'disabled':'')+'>Keyingi savol</button><button class="btn primary" data-submit>Testni yakunlash</button></div><p role="status" class="weekly-status">'+weeklyEsc(message)+'</p></div>';
    container.querySelectorAll('[data-question]').forEach(b=>b.onclick=()=>{draft.index=+b.dataset.question;persist();render();});
    container.querySelector('[data-prev]').onclick=()=>{draft.index--;persist();render();};
    container.querySelector('[data-next]').onclick=()=>{draft.index++;persist();render();};
    container.querySelectorAll('input').forEach(input=>input.onchange=()=>{
      draft.answers[q.id]=input.value;
      try{persist();render();}catch{render('Javob qurilmada saqlanmadi. Joy bo‘shatib, qayta urinib ko‘ring.');}
    });
    container.querySelector('[data-submit]').onclick=submit;
  }
  async function submit(){
    if(!draft.submitting && Object.keys(draft.answers).length<draft.exam.questions.length && !confirm('Javobsiz savollar bor. Testni yakunlaysizmi?'))return;
    draft.submitting=true;
    try{persist();}catch{render('Qurilmada saqlab bo‘lmadi. Joy bo‘shatib, qayta urinib ko‘ring.');return;}
    render('Natija saqlanmoqda...');container.querySelector('[data-submit]').disabled=true;
    try{
      const {result}=await weeklyApi('weeklySubmit',{answers:draft.answers,attemptId:draft.attemptId},testId);
      localStorage.removeItem(weeklyKey(testId));showResult(result);
    }catch(e){render(e.message+' Javoblaringiz saqlangan.');}
  }
  function showResult(result){
    const entries=Object.entries(result.topics),rates=entries.map(([,v])=>v.correct/v.total),max=Math.max(...rates),min=Math.min(...rates);
    const describe=rate=>entries.filter(([,v])=>v.correct/v.total===rate).map(([name,v])=>weeklyEsc(name)+' ('+v.correct+'/'+v.total+')').join(', ');
    const topics=max===min?'<p>Mavzular bo‘yicha natijalar: '+describe(max)+'</p>':
      '<p>Yuqoriroq natija ko‘rsatilgan mavzular: '+describe(max)+'</p><p>Ko‘proq mashq qilish kerak bo‘lgan mavzular: '+describe(min)+'</p>';
    container.innerHTML='<div class="gx weekly-wrap"><h1>Test yakunlandi</h1><p role="status">Natija muvaffaqiyatli saqlandi</p><section class="weekly-question"><h2>Natijalar</h2><p>To‘g‘ri javoblar: '+result.correct+' ta</p><p>Noto‘g‘ri javoblar: '+result.incorrect+' ta</p><p>Javobsiz qolgan savollar: '+result.unanswered+' ta</p><p><strong>To‘plangan ball: '+result.score+'/'+result.maximum+'</strong></p><p>Natija foizda: '+Math.round(result.percentage*100)+'%</p>'+(result.teacherCorrected?'<p>Umumiy ball o‘qituvchi tomonidan tuzatildi. Mavzu tafsilotlari dastlabki topshiriqqa tegishli.</p>':'')+topics+'<p>Urinish: '+result.attemptNumber+'</p></section><div class="weekly-actions"><a class="btn primary" href="#leaderboard">Haftalik reyting</a><a class="btn" href="#home">Bosh sahifaga qaytish</a></div></div>';
  }
}
