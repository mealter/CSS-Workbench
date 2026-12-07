// Phase A of the production-migration fidelity test (synthetic data only).
// Runs the LIVE production release (gateway + legacy 67b732b Code.gs, from a copy of the release build)
// against simulated Sheets, creates production-shaped students, then runs the real migration/Export.gs
// snapshot builder against that workbook exactly as the owner would in the Apps Script editor.
// Usage: node ops/fidelity/legacy-source.mjs <releaseCopyDir> <outDir>
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {randomBytes,randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';

const [release,out]=process.argv.slice(2).map(p=>path.resolve(p));
assert.ok(fs.existsSync(path.join(release,'RELEASE-MANIFEST.txt')),'not a release build copy');
const {fixture}=await import(pathToFileURL(path.join(release,'tests','local-backend.mjs')).href);
const require=(await import('node:module')).createRequire(path.join(release,'server','x.cjs'));
const {steps}=require('./progress.cjs');
const f=fixture();
const sheetId='1'+randomBytes(21).toString('hex').slice(0,43);
// The legacy harness lacks getProperties() (real Apps Script has it; Export.gs needs it): track keys.
const inner=f.ctx.PropertiesService.getScriptProperties,known=new Set(['GAS_SECRET']);
f.ctx.PropertiesService.getScriptProperties=()=>{const p=inner();return {...p,
  setProperty:(k,v)=>{known.add(k);return p.setProperty(k,v);},deleteProperty:k=>{known.delete(k);return p.deleteProperty(k);},
  setProperties:o=>{Object.keys(o).forEach(k=>known.add(k));return p.setProperties(o);},
  getProperties:()=>Object.fromEntries([...known].filter(k=>p.getProperty(k)!==undefined).map(k=>[k,p.getProperty(k)]))};};
const settings=f.ctx.PropertiesService.getScriptProperties();
settings.setProperty('SHEET_ID',sheetId);settings.setProperty('SITE_ORIGIN',process.env.SITE_ORIGIN);

const ok=async (p,label)=>{const r=await p;assert.equal(r.status,200,label+' HTTP '+r.status);return r;};
const json=async (p,label)=>(await ok(p,label)).json();
const cookieOf=r=>r.headers.get('set-cookie').split(';')[0];
const keys=[...steps.keys()];
const practice=keys.filter(k=>!steps.get(k).questions),quizzes=keys.filter(k=>steps.get(k).questions);
const htmlKeys=keys.filter(k=>require('../public/html-topics.js').some(t=>k.startsWith(t.id+'/')));
const cssPractice=practice.filter(k=>!htmlKeys.includes(k)),cssQuiz=quizzes.filter(k=>!htmlKeys.includes(k));
const htmlPractice=practice.filter(k=>htmlKeys.includes(k)),htmlQuiz=quizzes.filter(k=>htmlKeys.includes(k));
const answers=k=>steps.get(k).questions.map((q,i)=>i%3===2?null:(q.answer??0));
const pass=()=>'Pw-'+randomBytes(9).toString('base64url');

const plan=[
  {user:'ali_valiyev',state:()=>({done:Object.fromEntries(cssPractice.slice(0,12).map(k=>[k,true])),code:Object.fromEntries(cssPractice.slice(0,12).map(k=>[k,'p{color:red} /* ali */'])),answers:Object.fromEntries(cssQuiz.slice(0,3).map(k=>[k,answers(k)]))})},
  {user:'html_only_01',state:()=>({done:Object.fromEntries(htmlPractice.slice(0,9).map(k=>[k,true])),code:Object.fromEntries(htmlPractice.slice(0,9).map(k=>[k,'<p>Salom, dunyo — “ўзбек” ✓</p>'])),answers:Object.fromEntries(htmlQuiz.slice(0,2).map(k=>[k,answers(k)]))})},
  {user:'both_courses',state:()=>({done:Object.fromEntries([...cssPractice,...htmlPractice].map(k=>[k,true])),code:Object.fromEntries([...cssPractice,...htmlPractice].map(k=>[k,'/* full */ '+k])),answers:Object.fromEntries([...cssQuiz,...htmlQuiz].map(k=>[k,steps.get(k).questions.map(q=>q.answer??0)]))})},
  {user:'big_code_user',state:()=>({done:{},answers:{},code:{[cssPractice[0]]:'/* 👩‍💻 Unicode чанк */\n'.repeat(3000),[htmlPractice[0]]:'<!-- big -->'.repeat(3000)}})},
  {user:'never_saved',state:null},
  {user:'weekly_only',state:null,weekly:3},
  {user:'s2024_x9',state:()=>({done:{[cssPractice[1]]:true},code:{[cssPractice[1]]:''},answers:{}}),weekly:1,twice:true},
];
const students=[];
for(const p of plan){
  const password=pass();
  const reg=await ok(f.api({action:'register',username:p.user,password,confirmation:password}),'register '+p.user);
  let cookie=cookieOf(reg),revision=0;
  if(p.state){
    const s=await json(f.api({action:'saveProgress',expectedUser:p.user,state:p.state(),revision},cookie),'save '+p.user);revision=s.revision;
    if(p.twice){const st=p.state();st.code[cssPractice[1]]='/* second save */';revision=(await json(f.api({action:'saveProgress',expectedUser:p.user,state:st,revision},cookie),'save2')).revision;}
  }
  for(let i=0;i<(p.weekly||0);i++){
    const exam=await json(f.api({action:'weeklyGet',expectedUser:p.user,testId:'week-1'},cookie),'weeklyGet');
    const a=Object.fromEntries(exam.questions.filter((_,j)=>j%(i+2)!==1).map(q=>[q.id,q.options[(i+q.id.length)%q.options.length].id]));
    await json(f.api({action:'weeklySubmit',expectedUser:p.user,testId:'week-1',answers:a,attemptId:randomUUID()},cookie),'weeklySubmit');
  }
  // A fresh login = what students' browsers hold at cutover (legacy cookie).
  const login=await ok(f.api({action:'login',username:p.user,password}),'login '+p.user);
  cookie=cookieOf(login);
  const legacy=await json(f.api({action:'getProgress',expectedUser:p.user},cookie),'read '+p.user);
  const latest=await json(f.api({action:'weeklyLatest',expectedUser:p.user,testId:'week-1'},cookie),'latest');
  students.push({user:p.user,password,legacyCookie:cookie,legacy,latest:latest.result});
}
const ranking=await json(f.api({action:'getWeeklyLeaderboard',expectedUser:'ali_valiyev',testId:'week-1',mode:'best'},students[0].legacyCookie),'ranking');
assert.ok(f.tabs.Progress.rows[0].includes('JSON 2'),'expected a multi-cell progress row');

// --- Export exactly as migration/Export.gs does, in the Apps Script context. ---
const db=f.ctx.SpreadsheetApp.openById();db.getId=()=>sheetId;
for(const [name,tab] of Object.entries(f.tabs)){tab.getName=()=>name;
  const base=tab.getRange.bind(tab);
  tab.getDataRange=()=>{const r=base(1,1,tab.getLastRow(),tab.getLastColumn());
    return {...r,getDisplayValues:()=>r.getValues().map(row=>row.map(v=>v instanceof Date?v.toString():String(v))),getFormulas:()=>r.getValues().map(row=>row.map(()=>''))};};
}
f.ctx.SpreadsheetApp.getActiveSpreadsheet=()=>db;
vm.runInContext(fs.readFileSync(new URL('../../migration/Export.gs',import.meta.url),'utf8'),f.ctx);
const exportNow=()=>JSON.parse(JSON.stringify(f.ctx.buildWorkbenchSnapshot_(db,sheetId)));
const refusals={};
const attempt=()=>{try{exportNow();return 'exported';}catch(e){return e.message;}};
refusals.withoutFreeze=attempt();
settings.setProperty('MIGRATION_FROZEN','1');
refusals.rateWindowStillOpen=attempt();
// Maintenance window: wait until the 10-minute legacy rate windows close (simulated by ageing them).
for(const [k,v] of Object.entries(settings.getProperties()))if(/^[ui]\d+$/.test(k))settings.setProperty(k,(Number(v.split('/')[0])-1)+'/'+v.split('/')[1]);
settings.setProperty('sync:ali_valiyev',String(Date.now()+60000));
refusals.activeWriteLease=attempt();
settings.deleteProperty('sync:ali_valiyev');
const snapshot=exportNow();
assert.deepEqual(refusals,{withoutFreeze:'EXPORT_FREEZE_REQUIRED',rateWindowStillOpen:'EXPORT_LEGACY_RATE_WINDOW_OPEN',activeWriteLease:'EXPORT_LEASE_ACTIVE'});
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'snapshot.json'),JSON.stringify(snapshot));
fs.writeFileSync(path.join(out,'expected.json'),JSON.stringify({sheetId,secrets:{GAS_SECRET:process.env.GAS_SECRET,SESSION_SECRET:process.env.SESSION_SECRET},students,ranking}));
console.log(JSON.stringify({students:students.length,sheets:Object.keys(snapshot.sheets),properties:Object.keys(snapshot.properties).length,progressColumns:f.tabs.Progress.rows[0].length,refusals}));
f.close();
