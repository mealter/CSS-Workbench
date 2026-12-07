import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fixture} from './local-backend.mjs';
import topics from '../public/curriculum.js';
import htmlTopics from '../public/html-topics.js';

test('migrate legacy scores twice while preserving identity, drafts, quiz answers and revisions',async t=>{
  const f=fixture();t.after(f.close);
  const tabs=f.tabs, progress=tabs.Progress, original=topics.filter(t=>['borders','margins'].includes(t.id));
  const steps=original.flatMap(t=>t.sections.flatMap(s=>s.steps.map(e=>[t.id+'/'+e.id,e])));
  const state={done:{},code:{},answers:{}};
  const headers=[...progress.rows[0]];
  for(const [key,e] of steps){
    state.done[key]=true;
    if(e.questions){state.answers[key]=e.questions.map(q=>q.answer);headers.push('Quiz '+key);}
    else state.code[key]='/* Mening kodim */';
  }
  const registration=await f.api({action:'register',username:'oldstudent',password:'old-password',confirmation:'old-password'});
  assert.equal(registration.status,200);
  const hash=tabs.Users.rows[1][1], timestamp=new Date('2025-01-01'), row=['oldstudent',30,30,1,41,JSON.stringify(state),timestamp,9,9,41,15];
  for(const [key,e] of steps)if(e.questions)row.push(state.answers[key].length);
  headers.push('Teacher notes');row.push('retain');
  progress.rows=[headers,row];const historic=headers.slice();
  const request={action:'curriculumSummaries',states:[{done:state.done,answers:state.answers}]};
  assert.notEqual((await f.api(request)).status,200);
  const res=await f.api(request,'',{'x-workbench-secret':process.env.GAS_SECRET});assert.equal(res.status,200);
  const body=await res.text();
  f.ctx.UrlFetchApp={fetch:(_url,opts)=>{assert.deepEqual(JSON.parse(opts.payload),request);return {getContentText:()=>body};}};
  assert.equal(f.ctx.migrateCurriculum(),'Migration complete');const snapshot=row.slice(),allHeaders=progress.rows[0].slice();
  assert.equal(f.ctx.migrateCurriculum(),'Migration complete');
  assert.deepEqual(row,snapshot);assert.deepEqual(progress.rows[0],allHeaders);
  assert.deepEqual(allHeaders.slice(0,historic.length),historic);
  for(const [key,e] of steps)if(e.questions)assert.equal(row[allHeaders.indexOf('Quiz '+key)],e.questions.length);
  assert.equal(row[allHeaders.indexOf('Teacher notes')],'retain');
  assert.equal(row[allHeaders.indexOf('Topic borders (%)')],100);assert.equal(row[allHeaders.indexOf('Topic margins (%)')],100);
  assert.equal(row[allHeaders.indexOf('Topic syntax (%)')],0);
  assert.equal(row[allHeaders.indexOf('HTML Total Lessons')],66);
  assert.equal(row[allHeaders.indexOf('HTML Total Quizzes')],11);
  assert.equal(row[allHeaders.indexOf('HTML Completion (%)')],0);
  assert.equal(row[2],104);assert.equal(row[8],25);assert.equal(row[3],39/129);
  assert.equal(row[5],JSON.stringify(state));assert.equal(row[6],timestamp);assert.equal(row[10],15);assert.equal(tabs.Users.rows[1][1],hash);
  const login=await f.api({action:'login',username:'oldstudent',password:'old-password'});assert.equal(login.status,200);
  const cookie=login.headers.get('set-cookie').split(';')[0];assert.deepEqual((await login.json()).state,state);
  const refs=JSON.parse(fs.readFileSync(new URL('./reference-solutions.json',import.meta.url)));
  for(const t of topics)for(const s of t.sections)for(const e of s.steps){
    const key=t.id+'/'+e.id;state.done[key]=true;
    if(e.questions)state.answers[key]=e.questions.map(q=>q.answer);else state.code[key]=refs[key];
  }
  const lesson=htmlTopics[0].sections[0].steps[0],quiz=htmlTopics[0].sections[0].steps.find(e=>e.questions);
  const lessonKey='html-intro/'+lesson.id,quizKey='html-intro/'+quiz.id;
  state.done[lessonKey]=true;state.code[lessonKey]='<p>Salom, dunyo!</p>';
  state.done[quizKey]=true;state.answers[quizKey]=quiz.questions.map(q=>q.answer);
  const payload={action:'saveProgress',expectedUser:'oldstudent',revision:15,state};
  assert.ok(Buffer.byteLength(JSON.stringify(payload))<600000);
  assert.equal((await f.api(payload,cookie)).status,200);assert.equal(row[3],1);assert.equal(row[allHeaders.indexOf('Teacher notes')],'retain');
  assert.equal(row[allHeaders.indexOf('HTML Completion (%)')],2.6);
  assert.equal(row[allHeaders.indexOf('HTML Quiz Marks')],5);
  assert.deepEqual((await (await f.api({action:'getProgress',expectedUser:'oldstudent'},cookie)).json()).state,state);
  console.log('Complete curriculum save payload',Buffer.byteLength(JSON.stringify(payload)),'bytes');
});
