// Shared leaderboard (students and teacher) and a student's own learning profile.
// Peer-visible data is deliberately small: display name, curriculum completion (lifetime), active and coding time,
// genuine exercises, quizzes and the current streak. Idle/away time, session history, live state, identifiers and
// raw rows are never part of a student response. Everything is computed from existing tables.
import progress from './progress.cjs';
import summarize from '../public/progress-summary.js';
import {genuineCompletions,tashkentDay} from './activity.mjs';

export const PERIODS=['today','week','month','year','all'];
const STREAK_MIN=60000;      // a day counts towards a streak with at least one minute of active study
const CACHE_MS=60000;        // per warm function instance; separate entries for students and the teacher
const cache=new Map();
export const clearLeaderboardCache=()=>cache.clear();

const addDays=(day,n)=>{const d=new Date(day+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
// Calendar periods in Asia/Tashkent (weeks start on Monday). `null` = lifetime.
export function periodRange(period,now){
  const today=tashkentDay(now);
  if(period==='today')return {from:today,to:today};
  if(period==='week'){const dow=(new Date(today+'T00:00:00Z').getUTCDay()+6)%7;return {from:addDays(today,-dow),to:today};}
  if(period==='month')return {from:today.slice(0,8)+'01',to:today};
  if(period==='year')return {from:today.slice(0,5)+'01-01',to:today};
  return {from:null,to:today};
}
// Current streak: consecutive active days ending today, or yesterday when today has not started yet.
export function streaks(days,today){
  const set=new Set(days);let current=0,best=0,run=0,prev=null;
  for(const d of [...set].sort()){run=prev&&addDays(prev,1)===d?run+1:1;best=Math.max(best,run);prev=d;}
  let d=set.has(today)?today:addDays(today,-1);
  while(set.has(d)){current++;d=addDays(d,-1);}
  return {current,best};
}
// Completion uses the curriculum's own rules (the same summary the student and the dashboard see),
// with teacher awards counted; `genuine*` counts only the student's own completions.
export function completion(original,overrides){
  const state=progress.applyOverrides(original,overrides||{});
  const {css,html}=summarize.courses(progress.steps,structuredClone(state),true,overrides||{});
  const total=progress.steps.size,counted=css.practice+css.passed+html.practice+html.passed;
  const genuine=genuineCompletions(original),quizzes=genuine.filter(k=>progress.steps.get(k).questions).length;
  return {css:css.percentage,html:html.percentage,overall:total?counted/total:0,
    genuineExercises:genuine.length-quizzes,genuineQuizzes:quizzes,awarded:Math.max(0,counted-genuine.length),byTopic:{...css.byTopic,...html.byTopic}};
}
const pct=v=>Math.round(v*1000)/10;

async function build(db,period,now,teacher){
  const {from,to}=periodRange(period,now),today=tashkentDay(now);
  const students=await db.rows(`SELECT s.id,s.login,coalesce((s.metadata->>'leaderboardHidden')::boolean,false) AS hidden,p.original,p.overrides
    FROM students s JOIN progress p ON p.student=s.id ORDER BY s.id`);
  const activity=new Map((await db.rows(`SELECT student,sum(active)::bigint AS active,sum(coding)::bigint AS coding,sum(exercises)::int AS exercises,sum(quizzes)::int AS quizzes
    FROM activity_days WHERE ($1::date IS NULL OR day>=$1::date) AND day<=$2::date GROUP BY student`,from,to)).map(r=>[r.student,r]));
  const streakDays=new Map();
  for(const r of await db.rows(`SELECT student,to_char(day,'YYYY-MM-DD') AS day FROM activity_days WHERE active>=$1 AND day>=$2::date ORDER BY student,day`,STREAK_MIN,addDays(today,-400)))
    (streakDays.get(r.student)||streakDays.set(r.student,[]).get(r.student)).push(r.day);
  const [meta]=await db.rows('SELECT started FROM activity_meta WHERE singleton');
  const entries=students.map(s=>{
    const c=completion(s.original,s.overrides),a=activity.get(s.id);
    // Lifetime ("all") exercises are the genuine completions in the student's own work; a period counts
    // only the first completions recorded by analytics in that period (nothing is invented before analytics).
    const entry={name:s.login,html:pct(c.html),css:pct(c.css),overall:pct(c.overall),
      active:Math.round(Number(a?.active||0)/1000),coding:Math.round(Number(a?.coding||0)/1000),
      exercises:period==='all'?c.genuineExercises:Number(a?.exercises||0),quizzes:period==='all'?c.genuineQuizzes:Number(a?.quizzes||0),
      awarded:c.awarded,streak:streaks(streakDays.get(s.id)||[],today).current};
    return {id:s.id,hidden:s.hidden,entry};
  });
  const base={period,from,to,today,started:meta?.started?new Date(meta.started).toISOString():null,generatedAt:new Date(now).toISOString()};
  if(teacher)return {...base,entries:entries.map(e=>({...e.entry,id:e.id,hidden:e.hidden}))};
  return {...base,entries:entries.filter(e=>!e.hidden).map(e=>e.entry),own:new Map(entries.map(e=>[e.id,{...e.entry,hidden:e.hidden}]))};
}

export async function leaderboard(db,{period,viewer,teacher},now){
  const key=(teacher?'teacher:':'student:')+period,hit=cache.get(key);
  let data=hit&&now-hit.at<CACHE_MS?hit.data:null;
  if(!data){data=await build(db,period,now,teacher);cache.set(key,{at:now,data});}
  if(teacher)return {...data,viewer:'teacher'};
  const self=data.own.get(viewer);
  // The viewer's own row is marked; a hidden viewer still sees their own numbers, without a public rank.
  return {...data,own:undefined,viewer:'student',entries:data.entries.map(e=>e.name===self?.name&&!self.hidden?{...e,me:true}:e),self:self||null};
}

export async function profile(db,viewer,now){
  const today=tashkentDay(now),from=addDays(today,-370);
  const [s]=await db.rows(`SELECT s.login,coalesce((s.metadata->>'leaderboardHidden')::boolean,false) AS hidden,p.original,p.overrides
    FROM students s JOIN progress p ON p.student=s.id WHERE s.id=$1`,viewer);
  const days=(await db.rows(`SELECT to_char(day,'YYYY-MM-DD') AS day,active,coding,reading,quiz,exercises,quizzes FROM activity_days
    WHERE student=$1 AND day>=$2::date ORDER BY day`,viewer,from)).map(d=>({day:d.day,active:Math.round(d.active/1000),coding:Math.round(d.coding/1000),
      reading:Math.round(d.reading/1000),quiz:Math.round(d.quiz/1000),exercises:d.exercises,quizzes:d.quizzes}));
  const [meta]=await db.rows('SELECT started FROM activity_meta WHERE singleton');
  const c=completion(s.original,s.overrides);
  const topics=Object.entries(c.byTopic).filter(([,t])=>t.total&&t.done===t.total).length;
  return {name:s.login,hidden:s.hidden,today,from,started:meta?.started?new Date(meta.started).toISOString():null,
    html:pct(c.html),css:pct(c.css),overall:pct(c.overall),exercises:c.genuineExercises,quizzes:c.genuineQuizzes,awarded:c.awarded,
    topicsCompleted:topics,topicsTotal:Object.keys(c.byTopic).length,
    streak:streaks(days.filter(d=>d.active*1000>=STREAK_MIN).map(d=>d.day),today),days};
}
