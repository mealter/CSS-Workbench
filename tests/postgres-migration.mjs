// Run only against a disposable localhost PostgreSQL cluster. Creates a fresh database.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {randomBytes,randomUUID,scryptSync} from 'node:crypto';
import pg from 'pg';
import {fixture} from './local-backend.mjs';
import {project} from '../migration/source.mjs';
import {importSnapshot} from '../migration/import.mjs';
import {closeDatabase} from '../server/postgres.mjs';
const uri=new URL(process.env.WORKBENCH_LOCAL_TEST_URL);
assert.equal(uri.hostname,'127.0.0.1');
const db='wb_test_'+randomBytes(6).toString('hex'), marker=randomBytes(16).toString('hex');
const owner=new pg.Client({connectionString:uri.href});await owner.connect();
await owner.query('CREATE DATABASE '+db);await owner.end();uri.pathname='/'+db;
const c=new pg.Client({connectionString:uri.href});await c.connect();
const f=fixture(), password=randomBytes(18).toString('hex'), teacherPassword=randomBytes(16).toString('hex')+'Z';
const salt=randomBytes(16).toString('hex');
process.env.ADMIN_USERNAME='teacher';
process.env.ADMIN_PASSWORD_HASH=['scrypt',32768,8,3,salt,scryptSync(teacherPassword,salt,64,{N:32768,r:8,p:3,maxmem:67108864}).toString('hex')].join('$');
const call=(action,fields={},cookie)=>f.api({action,...fields},cookie);
const ok=async r=>{const response=await r;assert.equal(response.status,200);return response.json();};
const cookie=async r=>{const response=await r;assert.equal(response.status,200);return response.headers.get('set-cookie').split(';')[0];};
try{
  const role='wb_runtime_'+db;
  // Test isolation across runs on the same local cluster.
  const sql=(await fs.readFile(new URL('../db/001-workbench.sql',import.meta.url),'utf8')).replaceAll('workbench_runtime',role);
  await c.query(sql);await c.query('SET search_path=pg_catalog,workbench');
  const loginRole='wb_login_'+db,runtimePass=randomBytes(24).toString('hex');
  await c.query("CREATE ROLE "+loginRole+" LOGIN PASSWORD '"+runtimePass+"' IN ROLE "+role);
  await c.query('INSERT INTO installation VALUES(true,$1,false)',[marker]);
  await ok(call('register',{username:'legacy',password,confirmation:password}));
  for(const tab of [f.tabs.Users,f.tabs.Progress]){tab.rows[1][0]=7;tab.displayed.set('2,1','0007');}
  const props=f.ctx.PropertiesService.getScriptProperties();props.setProperty('admin:account:0007',props.getProperty('admin:account:legacy'));props.deleteProperty('admin:account:legacy');
  const user='0007',student=await cookie(call('login',{username:user,password}));
  const tc=await cookie(call('teacherLogin',{username:'teacher',password:teacherPassword}));
  const key='borders/border-style',code='/* 👩‍💻 */'.repeat(16000);
  const state={done:{},answers:{},code:{[key]:code}};
  await ok(call('saveProgress',{expectedUser:user,state,revision:0},student));
  const attemptId=randomUUID();await ok(call('weeklySubmit',{expectedUser:user,testId:'week-1',answers:{},attemptId},student));
  await ok(call('teacherWeekly',{username:user,attemptId,version:0,correct:2,incorrect:1},tc));
  await ok(call('teacherEdit',{username:user,revision:1,edits:{[key]:true}},tc));
  await ok(call('teacherRename',{username:user,name:'alias_name'},tc));
  await call('login',{username:'alias_name',password:'wrong'});
  await ok(call('register',{username:'recovery_student',password,confirmation:password}));
  const pending=await ok(call('teacherReset',{username:'recovery_student',mode:'auto'},tc));
  const properties=f.ctx.PropertiesService.getScriptProperties().getProperties();delete properties.GAS_SECRET;
  const sheets=Object.fromEntries(Object.entries(f.tabs).map(([name,tab])=>{
    const range=tab.getRange(1,1,tab.getLastRow(),tab.getLastColumn());
    return [name,{values:range.getValues(),displayIds:range.getDisplayValues().map(r=>r[0])}];
  }));
  const snap=JSON.parse(JSON.stringify({format:1,source:'synthetic',sheets,properties}));
  const damaged=structuredClone(snap);damaged.sheets.Users.values.push(damaged.sheets.Users.values[1]);damaged.sheets.Users.displayIds.push('0007');
  assert.throws(()=>project(damaged),/duplicate/);
  const opts={source:snap.source,marker};
  await assert.rejects(importSnapshot(c,snap,{...opts,marker:'wrong'}),/pin/);
  const interrupted={query(sql,...params){
    if(sql.startsWith('INSERT INTO progress('))throw Error('simulated interruption');
    return c.query(sql,...params);
  }};
  await assert.rejects(importSnapshot(interrupted,snap,opts),/simulated interruption/);
  assert.equal((await c.query('SELECT count(*) FROM students')).rows[0].count,'2');
  assert.equal((await c.query('SELECT count(*) FROM progress')).rows[0].count,'0');
  const report=await importSnapshot(c,snap,opts);
  assert.deepEqual(await importSnapshot(c,snap,opts),report);
  assert.deepEqual(await importSnapshot(c,snap,{...opts,verifyOnly:true}),report);
  await importSnapshot(c,snap,{...opts,verifyOnly:true,activate:true});
  uri.username=loginRole;uri.password=runtimePass;
  Object.assign(process.env,{WORKBENCH_STORAGE:'postgres',WORKBENCH_DATABASE_URL:uri.href,WORKBENCH_STAGING_ID:marker,WORKBENCH_PROOF_SECRET:process.env.GAS_SECRET});
  delete process.env.GAS_URL;delete process.env.GAS_SECRET;
  const p=await ok(call('getProgress',{expectedUser:user},student));
  assert.ok(p.revision===2&&p.state.code[key]===code&&p.state.done[key]);
  const newDevice=await cookie(call('login',{username:'ALIAS_NAME',password}));
  assert.equal((await call('login',{username:user,password})).status,401);
  const details=await ok(call('teacherDetail',{username:user},tc));
  assert.equal(details.weekly[0].score,2);assert.equal(details.original.done[key],undefined);
  await ok(call('teacherUndo',{username:user,revision:p.revision},tc));
  const save=code=>call('saveProgress',{expectedUser:user,revision:3,state:{done:{},answers:{},code:{[key]:code}}},newDevice);
  assert.deepEqual((await Promise.all([save('a'),save('b')])).map(r=>r.status).sort(),[200,409]);
  const {temporaryPassword}=await ok(call('teacherReset',{username:user,mode:'auto'},tc));
  assert.equal((await call('getProgress',{expectedUser:user},student)).status,401);
  const temp=await call('login',{username:'alias_name',password:temporaryPassword});
  assert.equal((await temp.clone().json()).mustChangePassword,true);
  const changed=await cookie(call('changePassword',{expectedUser:user,currentPassword:temporaryPassword,newPassword:password,confirmation:password},await cookie(temp)));
  const weekly=await ok(call('weeklyLatest',{testId:'week-1',expectedUser:user},changed));assert.equal(weekly.result.attemptId,attemptId);
  const ranking=await ok(call('getWeeklyLeaderboard',{expectedUser:user,testId:'week-1',mode:'best'},changed));assert.equal(ranking.participants[0].score,2);
  await ok(call('teacherRevoke',{username:user},tc));assert.equal((await call('getSession',{},changed)).status,401);
  process.env.WORKBENCH_RECOVERY_ONLY='1';
  const pendingLogin=await call('login',{username:'recovery_student',password:pending.temporaryPassword});
  assert.equal((await pendingLogin.clone().json()).mustChangePassword,true);
  await ok(call('changePassword',{expectedUser:'recovery_student',currentPassword:pending.temporaryPassword,newPassword:password,confirmation:password},await cookie(pendingLogin)));
  assert.equal((await call('login',{username:'recovery_student',password:pending.temporaryPassword})).status,401);
  const recovered=await cookie(call('login',{username:'alias_name',password}));
  assert.equal((await call('teacherReset',{username:user,mode:'auto'},tc)).status,503);
  const afterRollback=await ok(call('getProgress',{expectedUser:user},recovered));
  assert.equal(afterRollback.revision,4);assert.ok(['a','b'].includes(afterRollback.state.code[key]));
  assert.equal((await ok(call('weeklyLatest',{expectedUser:user,testId:'week-1'},recovered))).result.score,2);
  delete process.env.WORKBENCH_RECOVERY_ONLY;
  const restricted=new pg.Client({connectionString:uri.href});await restricted.connect();
  await assert.rejects(restricted.query('SELECT snapshot FROM workbench.source_archive'),{code:'42501'});await restricted.end();
  console.log('Verified local PostgreSQL import, idempotence, retained cookies, chunks, numeric ID, alias, correction, original code, CAS, password recovery, revocation, leaderboard and runtime privileges.');
  console.log('Verified source/destination rows:',Object.fromEntries(Object.entries(report.tables).map(([k,v])=>[k,v.sourceCount])));
  // Optional browser and load programs inherit an isolated runtime connection without printing it.
  if(process.env.WORKBENCH_PG_DASHBOARD==='1')await (await import('./postgres-dashboard.mjs')).rehearseDashboard();
  if(process.env.WORKBENCH_PG_BROWSER==='1')await import('./auth-browser.mjs');
  if(process.env.WORKBENCH_PG_WAVES==='1'){
    const {startPreview}=await import('./preview.mjs'),{runWave}=await import('./postgres-waves.mjs');
    const preview=await startPreview();try{for(const n of [1,5,10,20,30,50])await runWave(preview.origin,marker,n);}finally{preview.close();}
  }
}finally{await closeDatabase();await c.end();f.close();}

