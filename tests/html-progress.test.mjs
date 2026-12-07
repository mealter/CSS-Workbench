import test from 'node:test';
import assert from 'node:assert/strict';
import summarizeProgress from '../public/progress-summary.js';
import fs from 'node:fs';
import {createHmac} from 'node:crypto';
import {fixture} from './local-backend.mjs';
import cssTopics from '../public/curriculum.js';
import htmlTopics from '../public/html-topics.js';

test('HTML course totals do not change existing CSS completion or quiz marks',()=>{
  const quiz={questions:[{answer:0},{answer:1}]};
  const css=new Map([['borders/style',{}],['borders/quiz',quiz]]);
  const combined=new Map([...css,['html-intro/greeting',{}],['html-intro/quiz',quiz]]);
  const state={done:{'borders/style':true,'borders/quiz':true,'html-intro/greeting':true},
    code:{'borders/style':'border:1px solid','html-intro/greeting':'<p>Salom</p>'},
    answers:{'borders/quiz':[0,1],'html-intro/quiz':[1,1]}};
  const before=structuredClone(state);
  const original=summarizeProgress(css,state);
  const courses=summarizeProgress.courses(combined,state);
  assert.deepEqual(courses.css,original);
  assert.equal(courses.css.percentage,1);
  assert.equal(courses.html.percentage,.5);
  assert.equal(courses.html.marks,1);
  assert.deepEqual(state,before);
  assert.equal(summarizeProgress.courses(css,state).html.percentage,0);
});

test('Apps Script accepts the previous gateway summary during rollout',async t=>{
  const f=fixture();t.after(f.close);
  const response=await f.api({action:'register',username:'oldgateway',password:'school-pass',confirmation:'school-pass'});
  assert.equal(response.status,200);
  const hash=f.tabs.Users.rows[1][1],secret=process.env.GAS_SECRET;
  const fingerprint=createHmac('sha256',secret).update(hash).digest('hex');
  const cssSteps=new Map(cssTopics.flatMap(topic=>topic.sections.flatMap(section=>section.steps.map(step=>[topic.id+'/'+step.id,step]))));
  const state={done:{},code:{},answers:{}};
  let summary=summarizeProgress(cssSteps,state);
  const created=f.ctx.operation({op:'create',user:'legacynew',hash,summary},secret);
  assert.equal(created.revision,0);assert.equal(created.htmlTotal,null);
  assert.equal(f.ctx.operation({op:'save',user:'oldgateway',fingerprint,state,summary,revision:0},secret).revision,0);
  const key=cssSteps.keys().next().value;state.done[key]=true;summary=summarizeProgress(cssSteps,state);
  assert.equal(f.ctx.operation({op:'save',user:'oldgateway',fingerprint,state,summary,revision:0},secret).revision,1);
  const headers=f.tabs.Progress.rows[0],row=f.tabs.Progress.rows[1];
  assert.equal(row[headers.indexOf('HTML Completion (%)')],0);
});

test('full HTML and CSS state survives the gateway and spreadsheet storage',async t=>{
  const f=fixture();t.after(f.close);
  const response=await f.api({action:'register',username:'fullstudent',password:'school-pass',confirmation:'school-pass'});
  const cookie=response.headers.get('set-cookie').split(';')[0];
  const refs={...JSON.parse(fs.readFileSync(new URL('./reference-solutions.json',import.meta.url))),
    ...JSON.parse(fs.readFileSync(new URL('./html-reference-solutions.json',import.meta.url)))};
  const state={done:{},code:{},answers:{}};
  for(const topic of [...cssTopics,...htmlTopics])for(const section of topic.sections)for(const step of section.steps){
    const key=topic.id+'/'+step.id;state.done[key]=true;
    if(step.questions)state.answers[key]=step.questions.map(q=>q.answer);else state.code[key]=refs[key];
  }
  const body={action:'saveProgress',expectedUser:'fullstudent',revision:0,state};
  assert.ok(Buffer.byteLength(JSON.stringify(body))<600000);
  const save=await f.api(body,cookie);assert.equal(save.status,200);
  const read=await f.api({action:'getProgress',expectedUser:'fullstudent'},cookie);
  assert.deepEqual((await read.json()).state,state);
  const headers=f.tabs.Progress.rows[0],row=f.tabs.Progress.rows[1];
  assert.equal(row[3],1);assert.equal(row[headers.indexOf('HTML Completion (%)')],100);
  assert.equal(row[headers.indexOf('HTML Quiz Marks')],55);
  console.log('Complete two-course payload',Buffer.byteLength(JSON.stringify(body)),'bytes');
});
