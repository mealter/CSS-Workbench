import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {fixture} from './local-backend.mjs';
import weekly from '../server/weekly.cjs';

test('weekly scoring, retries, distinct attempts and concurrent student submissions',async t=>{
  const f=fixture();t.after(f.close);
  const exam=weekly['week-1'];assert.equal(exam.questions.length,30);
  assert.ok(exam.questions.every(q=>q.options.length===4 && q.answer>=0 && q.answer<4));
  const users=[];
  for(let i=0;i<20;i++){
    const user='examstudent'+i;
    const r=await f.api({action:'register',username:user,password:'school-pass',confirmation:'school-pass'});
    assert.equal(r.status,200);users.push({user,cookie:r.headers.get('set-cookie').split(';')[0]});
  }
  const invoke=(u,action,data={})=>f.api({action,expectedUser:u.user,testId:'week-1',...data},u.cookie);
  const one=users[0],before=JSON.stringify(f.tabs.Progress.rows);
  const get=await invoke(one,'weeklyGet'),publicExam=await get.json();
  assert.equal(publicExam.questions.length,30);
  assert.ok(publicExam.questions.every(q=>!('answer' in q) && q.options.length===4));
  const draws=[publicExam,...await Promise.all(Array.from({length:4},async()=>await (await invoke(one,'weeklyGet')).json()))];
  const orders=draws.map(d=>d.questions[0].options.map(o=>o.id));
  assert.ok(new Set(orders.map(o=>o.join(','))).size>1);
  for(const order of orders)assert.deepEqual([...order].sort(),[...orders[0]].sort());
  const id=(q,i)=>createHmac('sha256',process.env.SESSION_SECRET).update('week-1/'+q.id+'/'+i).digest('base64url').slice(0,22);
  const answers=Object.fromEntries(exam.questions.map(q=>[q.id,id(q,q.answer)]));
  const times=[],started=performance.now();
  const result=await Promise.all(users.map(async(u,i)=>{
    const attemptId='00000000-0000-4000-8000-'+String(i).padStart(12,'0'),start=performance.now();
    const response=await invoke(u,'weeklySubmit',{answers,attemptId});times.push(performance.now()-start);
    assert.equal(response.status,200);const body=await response.json();assert.equal(body.result.score,30);return {u,attemptId};
  }));
  assert.equal(f.tabs.WeeklyTests.rows.length,21);assert.equal(JSON.stringify(f.tabs.Progress.rows),before);
  const retry=await invoke(one,'weeklySubmit',{answers,attemptId:result[0].attemptId});assert.equal(retry.status,200);assert.equal(f.tabs.WeeklyTests.rows.length,21);
  const bad=await invoke(one,'weeklySubmit',{answers,attemptId:result[0].attemptId,score:30});assert.equal(bad.status,400);
  const changed=await invoke(one,'weeklySubmit',{answers:{},attemptId:result[0].attemptId});assert.equal(changed.status,409);
  const retake=await invoke(one,'weeklySubmit',{answers:{q1:id(exam.questions[0],0)},attemptId:'00000000-0000-4000-8000-000000000099'});
  assert.equal(retake.status,200);const body=await retake.json();assert.equal(body.result.score,0);assert.equal(body.result.incorrect,1);assert.equal(body.result.unanswered,29);assert.equal(body.result.attemptNumber,2);
  assert.equal((await (await invoke(one,'weeklyLatest')).json()).result.attemptNumber,2);
  times.sort((a,b)=>a-b);console.log(JSON.stringify({students:20,failed:0,consistent:20,median:Math.round(times[9]),p95:Math.round(times[18]),max:Math.round(times[19]),elapsed:Math.round(performance.now()-started)}));
});
