import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {randomBytes,createHash} from 'node:crypto';
import {fixture} from './local-backend.mjs';
import topics from '../public/curriculum.js';
const password=randomBytes(18).toString('hex');
const register=(f,username)=>f.api({action:'register',username,password,confirmation:password});
const cookie=r=>r.headers.get('set-cookie').split(';')[0];
test('invalid confirmations, network faults and moved columns retain the saved row',async t=>{
  const f=fixture();t.after(f.close);const token=cookie(await register(f,'audit01'));
  const data={action:'saveProgress',expectedUser:'audit01',revision:0,state:{done:{},code:{'borders/border-style':'draft'},answers:{}}};
  const before=JSON.stringify(f.tabs.Progress.rows[1]),transport=global.fetch;
  for(const response of [()=>new Response('{}'),()=>new Response('{"mustChangePassword":true}'),()=>new Response('',{status:429}),()=>{throw new DOMException('timeout','TimeoutError');},()=>{throw TypeError();}]){
    global.fetch=response;assert.equal((await f.api(data,token)).status,503);
  }
  global.fetch=transport;
  const endpoint=process.env.GAS_URL;let contacted=false;
  process.env.GAS_URL='http://configuration.invalid/exec';global.fetch=()=>{contacted=true;throw Error();};
  try{assert.equal((await f.api(data,token)).status,503);assert.equal(contacted,false);}
  finally{process.env.GAS_URL=endpoint;global.fetch=transport;}
  f.tabs.Progress.rows[0][1]='Teacher note';
  assert.equal((await f.api(data,token)).status,503);assert.equal(JSON.stringify(f.tabs.Progress.rows[1]),before);
});
test('targeted reset preserves adjacent student credentials, custom columns and both course drafts',async t=>{
  const f=fixture();t.after(f.close);
  await register(f,'pupil01');const adjacent=cookie(await register(f,'pupil010'));
  const state={done:{},code:{'html-intro/greeting':'local HTML','borders/border-style':'local CSS'},answers:{}};
  const save=await f.api({action:'saveProgress',expectedUser:'pupil010',revision:0,state},adjacent);assert.equal(save.status,200);
  const neighbor=f.tabs.Users.rows[2].slice(),before=JSON.stringify(f.tabs.Progress.rows);
  const key=randomBytes(32).toString('base64url');process.env.TEACHER_KEY_SHA256=createHash('sha256').update(key).digest('hex');
  const teacher=cookie(await f.api({action:'teacherLogin',accessKey:key}));
  const transport=global.fetch;
  global.fetch=async()=>Response.json({protocol:2,until:Date.now()+10000,internalOnly:'synthetic marker'});
  try{assert.deepEqual(Object.keys(await (await f.api({action:'teacherStatus'},teacher)).json()),['until']);}
  finally{global.fetch=transport;}
  const reset=await f.api({action:'teacherReset',username:'ＰＵＰＩＬ０１',mode:'auto'},teacher);assert.equal(reset.status,200);
  assert.ok(neighbor.every((v,i)=>v===f.tabs.Users.rows[2][i]));assert.equal(JSON.stringify(f.tabs.Progress.rows),before);
  assert.deepEqual((await (await f.api({action:'getSession',withProgress:true},adjacent)).json()).state,state);
  const props=f.ctx.PropertiesService.getScriptProperties(),saved=JSON.parse(props.getProperty('auth:teacher'));
  delete saved.until;props.setProperty('auth:teacher',JSON.stringify(saved));
  assert.equal((await f.api({action:'teacherEvents'},teacher)).status,401);
  f.tabs.Users.rows[1][1]=f.tabs.Users.rows[1][1].replace(/^temp:\d+:/,'temp:0000000000000:');
  assert.equal((await f.api({action:'login',username:'pupil01',password:(await reset.json()).temporaryPassword})).status,401);
});
test('old and new sign-in protocols require a paired release',async t=>{
  const old=path=>execFileSync('git',['show','67b732b:'+path],{encoding:'utf8'});
  const source=old('netlify/functions/api.mjs').replaceAll("'../../server/", "'"+new URL('../server/',import.meta.url).href);
  const handler=(await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))).default;
  const body={username:'compat01',password,confirmation:password};
  const oldCall=action=>handler(new Request('http://localhost/api/workbench',{method:'POST',headers:{origin:'http://localhost','content-type':'application/json'},body:JSON.stringify({action,...body})}),{ip:'127.0.0.1'});
  const legacy=fixture(old('apps-script/Code.gs'));
  try{
    assert.equal((await oldCall('register')).status,200);assert.equal((await oldCall('login')).status,200);
    for(const username of ['compat01','unknown99']){
      const mismatch=await legacy.api({action:'login',...body,username});
      assert.equal(mismatch.status,503);assert.match((await mismatch.json()).message,/yangilanmoqda/);
    }
  }finally{legacy.close();}
  const current=fixture();t.after(current.close);await register(current,'compat01');
  assert.equal((await oldCall('login')).status,503);assert.equal((await current.api({action:'login',...body})).status,200);
});

test('staging identity is checked on both services before a write',async t=>{
  const f=fixture();t.after(f.close);
  const stage=randomBytes(16).toString('hex'),props=f.ctx.PropertiesService.getScriptProperties();
  const register={action:'register',username:'stageonly',password,confirmation:password};
  const previous=process.env.WORKBENCH_STAGING_ID;
  t.after(()=>{if(previous===undefined)delete process.env.WORKBENCH_STAGING_ID;else process.env.WORKBENCH_STAGING_ID=previous;});
  assert.equal((await f.api(register,'',{'x-workbench-staging':stage})).status,412);
  process.env.WORKBENCH_STAGING_ID=stage;
  assert.equal((await f.api(register)).status,503);
  props.setProperties({WORKBENCH_STAGING_ID:stage,STAGING_SHEET_ID:'isolated',SHEET_ID:'wrong'});
  assert.equal((await f.api(register)).status,503);assert.equal(f.tabs.Users.rows.length,1);
  props.setProperty('SHEET_ID','isolated');
  assert.deepEqual(await (await f.api({action:'stagingInfo'})).json(),{staging:stage,protocol:2});
  assert.equal((await f.api(register)).status,200);
});

test('recovery release preserves learning records across both sides of the forced password change',async t=>{
  const f=fixture();t.after(f.close);
  const name='rehearsal',credentials={action:'login',username:name,password};
  const original=cookie(await register(f,name));
  const call=(action,data,session)=>f.api({action,expectedUser:name,...data},session);
  const state={done:{'html-intro/greeting':true},code:{'html-intro/greeting':'HTML draft','borders/border-style':'CSS draft'},answers:{}};
  const quiz=topics[0].sections.flatMap(s=>s.steps).find(s=>s.questions);
  const quizKey=topics[0].id+'/'+quiz.id;
  state.answers[quizKey]=quiz.questions.map(q=>q.answer);state.done[quizKey]=true;
  assert.ok((await call('saveProgress',{revision:0,state},original)).ok);
  assert.ok((await call('weeklySubmit',{testId:'week-1',answers:{},attemptId:crypto.randomUUID()},original)).ok);
  const rows=()=>JSON.stringify([f.tabs.Users.rows.map(row=>row[0]),f.tabs.Progress.rows,f.tabs.WeeklyTests.rows]);
  const snapshot=rows(),ranking=async session=>(await call('getWeeklyLeaderboard',{testId:'week-1',mode:'first'},session)).json();
  const before=await ranking(original);
  const key=randomBytes(32).toString('base64url');process.env.TEACHER_KEY_SHA256=createHash('sha256').update(key).digest('hex');
  const teacher=cookie(await f.api({action:'teacherLogin',accessKey:key}));
  const temp=(await (await f.api({action:'teacherReset',username:name,mode:'auto'},teacher)).json()).temporaryPassword;
  const prior=process.env.WORKBENCH_RECOVERY_ONLY;
  t.after(()=>{if(prior===undefined)delete process.env.WORKBENCH_RECOVERY_ONLY;else process.env.WORKBENCH_RECOVERY_ONLY=prior;});
  process.env.WORKBENCH_RECOVERY_ONLY='1';assert.equal(rows(),snapshot);
  assert.equal((await call('getProgress',{},original)).status,401);
  const limited=await f.api({...credentials,password:temp});assert.equal((await limited.clone().json()).mustChangePassword,true);
  const personal=randomBytes(20).toString('hex');
  const change=await call('changePassword',{currentPassword:temp,newPassword:personal,confirmation:personal},cookie(limited));
  assert.ok(change.ok);assert.equal(rows(),snapshot);
  for(const flag of ['0','1']){
    process.env.WORKBENCH_RECOVERY_ONLY=flag;
    assert.equal((await call('getProgress',{},cookie(limited))).status,401);
    const session=cookie(await f.api({...credentials,password:personal}));
    assert.deepEqual((await (await call('getProgress',{},session)).json()).state,state);
    assert.deepEqual((await ranking(session)).participants,before.participants);assert.equal(rows(),snapshot);
  }
});
