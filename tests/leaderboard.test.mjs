import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './local-backend.mjs';

test('leaderboard selects attempts, ranks ties and returns only public fields',async t=>{
  const f=fixture();t.after(f.close);
  const login=await f.api({action:'register',username:'student01',password:'school-pass',confirmation:'school-pass'});
  const cookie=login.headers.get('set-cookie').split(';')[0];
  const get=(mode='first',testId='week-1',auth=cookie)=>f.api({action:'getWeeklyLeaderboard',expectedUser:'student01',testId,mode},auth);
  assert.equal((await get('first','week-1','')).status,401);
  assert.equal((await get('bogus')).status,400);assert.equal((await get('first','bad')).status,400);
  assert.equal((await get('first','__proto__')).status,400);
  assert.deepEqual((await (await get()).json()).participants,[]);
  const tab=f.ctx.SpreadsheetApp.openById('test').insertSheet('WeeklyTests');
  tab.appendRow(['Username','TestID','TestName','Score','MaximumScore','Percentage','CorrectAnswers','IncorrectAnswers','UnansweredQuestions','SubmittedAt','AttemptNumber','AttemptID','AnswerHash','Topics']);
  const row=(name,score,attempt,testId='week-1')=>[name,testId,'test',score,30,score/30,score,30-score,0,new Date(),attempt,'private-attempt','private-hash','private-topics'];
  for(const value of [row('ali',12,1),row('vali',18,1),row('salim',18,1),row('ali',25,2),row('vali',5,2),row('ali',2,3),row('outsider',30,1,'week-2')])tab.appendRow(value);
  const read=async mode=>(await (await get(mode)).json());
  const first=await read('first');assert.equal(first.count,3);assert.equal(first.average,16);assert.equal(first.highest,18);
  assert.deepEqual(first.participants.map(x=>[x.username,x.score,x.rank]),[['salim',18,1],['vali',18,1],['ali',12,3]]);
  const best=await read('best');assert.deepEqual(best.participants.map(x=>[x.username,x.score,x.rank]),[['ali',25,1],['salim',18,2],['vali',18,2]]);
  const latest=await read('latest');assert.deepEqual(latest.participants.map(x=>[x.username,x.score,x.rank]),[['salim',18,1],['vali',5,2],['ali',2,3]]);
  assert.ok(first.participants.every(item=>Object.keys(item).sort().join(',')==='correct,maximum,percentage,rank,score,username'));
  for(const hidden of ['private-hash','private-attempt','private-topics','PasswordHash','answer'])assert.equal(JSON.stringify(first).includes(hidden),false);
  tab.appendRow(row('newcomer',30,1));assert.equal((await read('first')).participants[0].username,'newcomer');
});
