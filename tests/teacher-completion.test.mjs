import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,scryptSync} from 'node:crypto';
import {fixture} from './local-backend.mjs';
import progress from '../server/progress.cjs';

const keys=[...progress.steps.keys()];
const isQuiz=k=>!!progress.steps.get(k).questions;
const summarize=overrides=>progress.validate(progress.applyOverrides(progress.empty(),overrides),overrides);
const all=(list,value)=>Object.fromEntries(list.map(k=>[k,value]));

test('teacher completion: practical-only overlay stops at 85.7% HTML / 80.6% CSS; quiz awards reach exactly 100%',()=>{
  const practical=keys.filter(k=>!isQuiz(k)),quizzes=keys.filter(isQuiz);
  // The reported bug: completing every practical step leaves every topic quiz uncounted.
  const before=summarize(all(practical,true));
  assert.equal(before.lessons,104);assert.equal(before.quizzes,25);assert.equal(before.html.lessons,66);assert.equal(before.html.quizzes,11);
  assert.equal(Number((before.percentage*100).toFixed(1)),80.6);assert.equal(Number((before.html.percentage*100).toFixed(1)),85.7);
  const full=summarize({...all(practical,true),...all(quizzes,true)});
  assert.equal(full.percentage,1);assert.equal(full.html.percentage,1);
  assert.equal(full.passed,25);assert.equal(full.html.passed,11);
  // Awards are not answers: no marks are invented.
  assert.equal(full.marks+full.html.marks,0);
  const html=summarize(all(keys.filter(k=>k.startsWith('html-')),true));
  assert.equal(html.html.percentage,1);assert.equal(html.percentage,0);
  const css=summarize(all(keys.filter(k=>!k.startsWith('html-')),true));
  assert.equal(css.percentage,1);assert.equal(css.html.percentage,0);
  const topic=keys[0].split('/')[0],topicKeys=keys.filter(k=>k.split('/')[0]===topic);
  const one=summarize(all(topicKeys,true));
  assert.deepEqual(one.byTopic[topic],{done:topicKeys.length,total:topicKeys.length});
});

test('teacher completion: only an explicit true awards a quiz; the student answers stay untouched',()=>{
  const quiz=keys.find(isQuiz),step=progress.steps.get(quiz);
  const wrong=step.questions.map(q=>(q.answer+1)%q.options.length);
  const original={...progress.empty(),answers:{[quiz]:wrong},done:{}};
  for(const [overrides,passed] of [[{},0],[{[quiz]:false},0],[{[quiz]:wrong},0],[{[quiz]:true},1],[{[quiz]:step.questions.map(q=>q.answer)},1]]){
    const state=progress.applyOverrides(original,overrides),s=progress.validate(state,overrides);
    assert.equal(s.passed+s.html.passed,passed,JSON.stringify(overrides).slice(0,40));
    if(overrides[quiz]===true)assert.deepEqual(state.answers[quiz],wrong);
  }
  // A forged award flag in a student's own state is not an award.
  const forged={...progress.empty(),done:{[quiz]:true}};progress.validate(forged);
  assert.equal(forged.done[quiz],undefined);
  assert.deepEqual(progress.undoStack(null),[]);assert.deepEqual(progress.undoStack({a:true}),[{a:true}]);
  assert.deepEqual(progress.undoStack([{a:true},{b:null}]),[{a:true},{b:null}]);
});

test('teacher completion: the Google-backed release refuses quiz awards instead of storing an unsupported overlay',async t=>{
  const f=fixture();t.after(f.close);
  const password=randomBytes(24).toString('hex')+'X',salt=randomBytes(16).toString('hex');
  process.env.ADMIN_USERNAME='teacher';
  process.env.ADMIN_PASSWORD_HASH=['scrypt',32768,8,3,salt,scryptSync(password,salt,64,{N:32768,r:8,p:3,maxmem:67108864}).toString('hex')].join('$');
  t.after(()=>{delete process.env.ADMIN_USERNAME;delete process.env.ADMIN_PASSWORD_HASH;});
  const pass='example student password';
  assert.equal((await f.api({action:'register',username:'pupil',password:pass,confirmation:pass})).status,200);
  const tc=(await f.api({action:'teacherLogin',username:'teacher',password})).headers.get('set-cookie').split(';')[0];
  const detail=await (await f.api({action:'teacherDetail',username:'pupil'},tc)).json();
  const r=await f.api({action:'teacherEdit',username:'pupil',revision:detail.revision,edits:{[keys.find(isQuiz)]:true}},tc);
  assert.equal(r.status,400);
});
