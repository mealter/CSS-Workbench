import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,createHmac,randomBytes,scryptSync} from 'node:crypto';
import {fixture} from './local-backend.mjs';
import progress from '../server/progress.cjs';

function classroom(t){
  const f=fixture();t.after(f.close);
  const accessKey=randomBytes(32).toString('base64url');
  process.env.TEACHER_KEY_SHA256=createHash('sha256').update(accessKey).digest('hex');
  const call=(action,fields={},cookie='',headers={})=>f.api({action,...fields},cookie,headers);
  const register=(username='pupil',password='Exact pass 9 ')=>
    call('register',{username,password,confirmation:password});
  const login=(password,username='pupil')=>call('login',{username,password});
  async function teacher(){
    const r=await call('teacherLogin',{accessKey});assert.equal(r.status,200);
    assert.match(r.headers.get('set-cookie'),/HttpOnly; Secure; SameSite=Strict; Max-Age=900/);
    return cookieOf(r);
  }
  return {...f,accessKey,call,register,login,teacher};
}
const cookieOf=r=>r.headers.get('set-cookie').split(';')[0];
const restoreFields=(currentPassword,newPassword)=>({expectedUser:'pupil',currentPassword,newPassword,confirmation:newPassword});

test('existing scrypt credentials, username variants, exact password bytes and Sheet types',async t=>{
  const f=classroom(t),pass=' e\u0301 Parol9 ';
  const salt=randomBytes(16).toString('hex');
  const hash=['scrypt',32768,8,3,salt,scryptSync(pass,salt,64,{N:32768,r:8,p:3,maxmem:67108864}).toString('hex')].join('$');
  // Emulate an already populated historical sheet; login must never rotate the credential.
  const state=progress.empty();state.code['borders/border-style']='original draft';
  function seed(id,display){
    f.tabs.Users.appendRow([id,' '+hash+' ']);f.tabs.Progress.appendRow([id,0,104,0,0,JSON.stringify(state),new Date(),0,25,0,17]);
    if(display)for(const tab of [f.tabs.Users,f.tabs.Progress])tab.displayed.set([tab.getLastRow(),1].join(','),display);
  }
  seed('  PuPiL\u00a0');seed(true,'ИСТИНА');seed(7,'0007');
  const tag=createHmac('sha256',process.env.GAS_SECRET).update(hash).digest('hex');
  const payload='pupil.'+tag+'.'+(Math.floor(Date.now()/1000)+600);
  const oldCookie='__Host-workbench='+payload+'.'+createHmac('sha256',process.env.SESSION_SECRET).update(payload).digest('base64url');
  assert.equal((await f.call('getSession',{withProgress:true},oldCookie)).status,200);
  for(const [login,expected] of [['\u00a0ＰＵＰＩＬ ','pupil'],[' TRUE ','true'],['0007','0007']]){
    const r=await f.login(pass,login);assert.equal(r.status,200);const b=await r.json();assert.equal(b.user,expected);
    assert.equal(b.revision,17);assert.deepEqual(b.state,state);
    assert.ok(f.tabs.Users.rows.slice(1).every(row=>row[1]===' '+hash+' '));
    const before=f.tabs.Progress.rows.find(row=>row[0]===(expected==='0007'?7:expected==='true'?true:'  PuPiL\u00a0'))[0];
    const advanced={...state,code:{'borders/border-style':'new draft'}};
    assert.equal((await f.call('saveProgress',{expectedUser:expected,revision:17,state:advanced},cookieOf(r))).status,200);
    assert.ok(f.tabs.Progress.rows.some(row=>row[0]===before && row[10]===18));
  }
  for(const password of [pass.trim(),pass.normalize('NFC'),pass.toLowerCase()])assert.equal((await f.login(password)).status,401);
  assert.equal((await f.register('0007')).status,400);
  assert.equal((await f.register('PUPIL')).status,409);
  const r=await f.login(pass,'7');assert.equal(r.status,401);
});

test('teacher-only search, session checks, generated temporary password and data preservation',async t=>{
  const f=classroom(t),student=cookieOf(await f.register());
  f.tabs.Users.rows[0].push('Student ID','Teacher note');f.tabs.Users.rows[1].push('ID-93','existing note');
  const state=progress.empty();state.code['borders/border-style']='saved draft';state.done['borders/border-style']=true;
  // Use a real quiz key from the published curriculum.
  const {default:topics}=await import('../public/curriculum.js');
  const quiz=topics[0].sections.flatMap(s=>s.steps).find(s=>s.questions);
  state.answers={[topics[0].id+'/'+quiz.id]:quiz.questions.map(q=>q.answer)};state.done[topics[0].id+'/'+quiz.id]=true;
  assert.equal((await f.call('saveProgress',{expectedUser:'pupil',revision:0,state},student)).status,200);
  assert.equal((await f.call('weeklySubmit',{expectedUser:'pupil',testId:'week-1',attemptId:crypto.randomUUID(),answers:{}},student)).status,200);
  const oldProgress=JSON.stringify(f.tabs.Progress.rows),oldWeekly=JSON.stringify(f.tabs.WeeklyTests.rows);
  const teacher=await f.teacher(),fields={username:'pupil',query:'pup',mode:'auto'};
  for(const action of ['teacherSearch','teacherReset','teacherEvents','teacherStatus','teacherLogout']){
    for(const cookie of ['',student])assert.equal((await f.call(action,fields,cookie)).status,401);
    assert.equal((await f.call(action,fields,teacher,{origin:'https://another.invalid'})).status,403);
  }
  assert.notEqual((await f.call('adminHash',{password:'other-pass'})).status,200);
  const search=await (await f.call('teacherSearch',fields,teacher)).json();
  assert.deepEqual(Object.keys(search.accounts[0]).sort(),['issues','ref','user']);
  const reset=await f.call('teacherReset',fields,teacher);assert.equal(reset.status,200);
  const {temporaryPassword,until}=await reset.json();
  assert.ok(temporaryPassword.length>=20 && until>Date.now());assert.equal(reset.headers.get('cache-control'),'no-store');
  assert.equal((await f.call('getSession',{},student)).status,401);
  assert.equal((await f.call('getProgress',{expectedUser:'pupil'},student)).status,401);
  assert.equal((await f.login('Exact pass 9 ')).status,401);
  const entry=await f.login(temporaryPassword),temp=cookieOf(entry);
  assert.deepEqual(await entry.json(),{user:'pupil',mustChangePassword:true});
  for(const action of ['getProgress','saveProgress','weeklyLatest','weeklyGet','weeklySubmit','getWeeklyLeaderboard']){
    const data={expectedUser:'pupil',state,revision:1,testId:'week-1',mode:'first'};
    if(action==='weeklySubmit'){delete data.state;delete data.revision;delete data.mode;data.answers={};data.attemptId=crypto.randomUUID();}
    assert.equal((await f.call(action,data,temp)).status,403);
  }
  assert.equal((await (await f.call('getSession',{withProgress:true},temp)).json()).mustChangePassword,true);
  const changed=await f.call('changePassword',restoreFields(temporaryPassword,'Fresh password 73'),temp);
  assert.equal(changed.status,200);
  assert.equal((await f.login(temporaryPassword)).status,401);
  assert.equal((await f.call('getSession',{},temp)).status,401);
  const restored=await f.login('Fresh password 73');assert.equal(restored.status,200);
  assert.deepEqual((await restored.json()).state,state);
  const leaderboard=await (await f.call('getWeeklyLeaderboard',{expectedUser:'pupil',testId:'week-1',mode:'first'},cookieOf(restored))).json();
  assert.equal(leaderboard.participants[0].username,'pupil');
  assert.equal(JSON.stringify(f.tabs.Progress.rows),oldProgress);assert.equal(JSON.stringify(f.tabs.WeeklyTests.rows),oldWeekly);
  assert.equal(f.tabs.Users.rows.length,2);
  assert.deepEqual(f.tabs.Users.rows[1].slice(2),['ID-93','existing note']);
  assert.equal((await f.call('teacherLogout',{},teacher)).status,200);
  assert.equal((await f.call('teacherSearch',fields,teacher)).status,401);
});

test('manual password, expiry, self-service checks and credential-safe diagnostics',async t=>{
  const f=classroom(t),student=cookieOf(await f.register()), teacher=await f.teacher();
  const log=[],original=console.warn;console.warn=value=>log.push(value);t.after(()=>{console.warn=original;});
  const wrong='Private Wrong 03',manual=' Private Temporary 17 ';
  const unknown=await f.login(wrong,'unlisted'),invalid=await f.login(wrong);
  assert.deepEqual(await unknown.json(),await invalid.json());
  assert.equal((await f.call('changePassword',restoreFields(wrong,'New pass 12'),student)).status,400);
  assert.equal((await f.call('changePassword',{...restoreFields('Exact pass 9 ','New pass 12'),expectedUser:'different'},student)).status,401);
  assert.equal((await f.call('changePassword',{...restoreFields('Exact pass 9 ','New pass 12'),confirmation:''},student)).status,400);
  const normal=await f.call('changePassword',restoreFields('Exact pass 9 ','Student replacement'),student);
  assert.equal(normal.status,200);assert.equal((await f.call('getSession',{},student)).status,401);
  const reset={username:'pupil',mode:'manual',password:manual,confirmation:manual};
  assert.equal((await f.call('teacherReset',{...reset,confirmation:'different'},teacher)).status,400);
  const result=await f.call('teacherReset',reset,teacher);
  assert.deepEqual(Object.keys(await result.json()),['until']);
  const temp=cookieOf(await f.login(manual));
  f.tabs.Users.rows[1][1]=f.tabs.Users.rows[1][1].replace(/^temp:\d+:/,'temp:'+(Date.now()-5000)+':');
  assert.match((await (await f.login(manual)).json()).message,/muddati tugagan/);
  assert.equal((await f.call('changePassword',restoreFields(manual,'New pass 12'),temp)).status,401);
  const {events}=await (await f.call('teacherEvents',{},teacher)).json();
  assert.ok(events.some(e=>e.reason==='unknown_account') && events.some(e=>e.reason==='wrong_password'));
  const ref=(await (await f.call('teacherSearch',{query:'pup'},teacher)).json()).accounts[0].ref;
  assert.ok(events.some(e=>e.ref===ref && e.reason==='wrong_current'));
  for(const secret of [wrong,manual,f.accessKey,'pupil','scrypt$','127.0.0.1','Exact pass 9 '])
    assert.equal(JSON.stringify([events,log]).includes(secret),false);
  const second=await f.teacher();assert.equal((await f.call('teacherEvents',{},teacher)).status,401);
  const props=f.ctx.PropertiesService.getScriptProperties(),active=JSON.parse(props.getProperty('auth:teacher'));
  props.setProperty('auth:teacher',JSON.stringify({...active,until:Date.now()-1}));
  assert.equal((await f.call('teacherReset',reset,second)).status,401);
});

test('ambiguous names, malformed credentials, orphaned progress and upstream failures',async t=>{
  const f=classroom(t);await f.register();const teacher=await f.teacher();
  const p=f.tabs.Progress.rows[1],identity=f.tabs.Users.rows[1][0];
  const search=async()=>(await (await f.call('teacherSearch',{query:'pupil'},teacher)).json()).accounts[0].issues;
  f.tabs.Users.rows.push([' PUPIL ','damaged']);assert.ok((await search()).includes('ambiguous_id'));
  assert.equal((await f.call('teacherReset',{username:'pupil',mode:'auto'},teacher)).status,503);
  assert.equal((await f.login('Exact pass 9 ')).status,503);f.tabs.Users.rows.pop();
  f.tabs.Progress.rows.pop();assert.equal((await f.login('Exact pass 9 ')).status,503);f.tabs.Progress.rows.push(p);
  const saved=JSON.stringify(p);f.tabs.Users.rows.pop();
  assert.equal((await f.register()).status,503);assert.equal(JSON.stringify(p),saved);
  f.tabs.Users.rows.push([identity,'damaged']);assert.equal((await f.login('Exact pass 9 ')).status,401);
  assert.ok((await search()).includes('invalid_credential'));
  const reset=await f.call('teacherReset',{username:'pupil',mode:'auto'},teacher);
  assert.equal((await f.login((await reset.json()).temporaryPassword)).status,200);
  f.control.quota=true;assert.equal((await f.login('unavailable')).status,503);
});

test('successful sign-ins release their reservation; reset releases a locked student',async t=>{
  const f=classroom(t);await f.register();await f.register('second');const teacher=await f.teacher();
  for(let i=0;i<14;i++)assert.equal((await f.login('Exact pass 9 ')).status,200);
  for(let i=0;i<12;i++)assert.equal((await f.login('wrong pass')).status,401);
  assert.equal((await f.login('Exact pass 9 ')).status,429);
  assert.equal((await f.login('Exact pass 9 ','second')).status,200);
  const reset=await f.call('teacherReset',{username:'pupil',mode:'auto'},teacher);
  assert.equal((await f.login((await reset.json()).temporaryPassword)).status,200);
});

test('teacher setup, wrong key, teacher throttling and upstream configuration diagnostics',async t=>{
  const f=classroom(t);
  const config=process.env.TEACHER_KEY_SHA256;
  delete process.env.TEACHER_KEY_SHA256;
  assert.equal((await f.call('teacherLogin',{accessKey:f.accessKey})).status,503);
  assert.equal((await f.register()).status,200);
  process.env.TEACHER_KEY_SHA256=config;
  for(let i=0;i<12;i++)assert.equal((await f.call('teacherLogin',{accessKey:'incorrect'})).status,401);
  assert.equal((await f.call('teacherLogin',{accessKey:f.accessKey})).status,429);
  const currentOrigin=process.env.SITE_ORIGIN;process.env.SITE_ORIGIN=currentOrigin+'/';
  assert.equal((await f.call('login',{username:'pupil',password:'Exact pass 9 '},'',{origin:currentOrigin})).status,200);
  process.env.SITE_ORIGIN=currentOrigin;
  const secret=process.env.GAS_SECRET;
  process.env.GAS_SECRET=randomBytes(32).toString('hex');
  const mismatch=await f.login('Exact pass 9 ');assert.equal(mismatch.status,503);assert.match((await mismatch.json()).message,/sozlamalarini/);
  process.env.GAS_SECRET=secret;
  const originalFetch=global.fetch;
  try{
    global.fetch=async()=>new Response('<html>Sign in</html>');
    const invalid=await f.login('Exact pass 9 ');assert.equal(invalid.status,503);assert.match((await invalid.json()).message,/javobi yaroqsiz/);
  }finally{global.fetch=originalFetch;}
});

test('concurrent password changes validate the current credential at the write and refuse unexpected headers',async t=>{
  const f=classroom(t),student=cookieOf(await f.register()),teacher=await f.teacher();
  const candidates=['First candidate','Second candidate'];
  const results=await Promise.all(candidates.map(p=>f.call('changePassword',restoreFields('Exact pass 9 ',p),student)));
  assert.deepEqual(results.map(r=>r.status).sort(),[200,401]);
  const winner=candidates[results.findIndex(r=>r.ok)];
  assert.equal((await f.login(winner)).status,200);
  f.tabs.Users.rows[0][1]='Student ID';
  assert.equal((await f.call('teacherReset',{username:'pupil',mode:'auto'},teacher)).status,503);
  f.tabs.Users.rows[0][1]='PasswordHash';
  assert.equal((await f.login(winner)).status,200);
});
