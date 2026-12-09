// Student activity analytics (PostgreSQL only). Independent of coursework: nothing here reads or writes
// students' credentials, code, answers, overlays or weekly attempts; progress is only read to detect genuine
// completions. All durations are milliseconds.
import progress from './progress.cjs';
import weekly from './weekly.cjs';

export const SLOT=300000;                 // 5-minute buckets, aligned to UTC (and so to Asia/Tashkent, UTC+5)
export const LATE=48*3600000;             // uploads older than this are dropped (not applied)
export const SLOT_DAYS=35;                // detail retention
export const BATCH_DAYS=7;                // idempotency key retention (> LATE)
export const VISIT_DAYS=3;                // per-day distinct lesson detail retention
// Pages report about every 300 s; a state is shown as current until 450 s after its report (one late report allowed).
export const EXPIRY={active:450000,idle:450000,away:450000,closed:0};
export const STATES=['closed','away','idle','active'];
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const FIELDS=['active','coding','reading','quiz','other','idle','away','active_html','active_css','checks','checks_ok'];
const DAY_FIELDS=[...FIELDS,'exercises','exercises_html','quizzes','quizzes_html','visited','visited_html'];
const bad=message=>{throw Object.assign(Error(message||'Faollik hisobotining formati yaroqsiz.'),{status:400,reason:'activity_format'});};
const int=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
const lessons=new Set([...progress.steps.keys(),...Object.keys(weekly).map(id=>'weekly/'+id)]);

// Validates a student report before any database work. Throws a 400 for anything malformed or excessive.
// Wire format: {tab, state, course, lesson, sentAt, batches:[{id, slots:[[t,a,c,r,q,o,i,w,h,s,v,p]], visits:[[t,key]]}]}
// t is the slot start on the reporting page's own clock (wall time at page load + monotonic time).
export function validateReport(b){
  const keys=Object.keys(b).sort().join(',');
  if(keys!=='action,batches,course,expectedUser,lesson,sentAt,state,tab')bad();
  if(typeof b.tab!=='string'||!UUID.test(b.tab)||!STATES.includes(b.state))bad();
  if(!(b.course===null||b.course==='html'||b.course==='css'))bad();
  if(!(b.lesson===null||typeof b.lesson==='string'&&lessons.has(b.lesson)))bad();
  if(!int(b.sentAt,8.64e15)||!Array.isArray(b.batches)||b.batches.length>12)bad();
  const ids=new Set();
  for(const batch of b.batches){
    if(!batch||typeof batch!=='object'||Object.keys(batch).sort().join(',')!=='id,slots,visits')bad();
    if(typeof batch.id!=='string'||!UUID.test(batch.id)||ids.has(batch.id))bad();
    ids.add(batch.id);
    if(!Array.isArray(batch.slots)||batch.slots.length>64||!Array.isArray(batch.visits)||batch.visits.length>60)bad();
    const times=new Set();
    for(const slot of batch.slots){
      if(!Array.isArray(slot)||slot.length!==12||!slot.every((v,i)=>int(v,i?(i>=10?100:SLOT):8.64e15)))bad();
      const [t,a,c,r,q,o,i,w,h,s,v,p]=slot;
      if(times.has(t)||t>b.sentAt+1000)bad();
      times.add(t);
      // Excessive or inconsistent durations are rejected, never clamped silently.
      if(a+i+w>SLOT||c+r+q+o!==a||h+s>a||p>v)bad('Faollik davomiyligi yaroqsiz.');
    }
    for(const visit of batch.visits)
      if(!Array.isArray(visit)||visit.length!==2||!int(visit[0],8.64e15)||visit[0]>b.sentAt+1000||!progress.steps.has(visit[1]))bad();
  }
  return b;
}

const blank=()=>Object.fromEntries(FIELDS.map(k=>[k,0]));
// Merges an addition into a slot. The slot holds at most 300 s in total: active time first (sub-categories in
// the order coding, quiz, reading, other), then idle, then away. Order of arrival does not change the result.
export function mergeSlot(old,add){
  const sum=k=>(old?.[k]||0)+(add[k]||0);
  const active=Math.min(SLOT,sum('active'));
  let left=active;
  const take=k=>{const v=Math.min(left,sum(k));left-=v;return v;};
  const coding=take('coding'),quiz=take('quiz'),reading=take('reading'),other=left;
  const idle=Math.min(SLOT-active,sum('idle')),away=Math.min(SLOT-active-idle,sum('away'));
  const active_html=Math.min(active,sum('active_html')),active_css=Math.min(active-active_html,sum('active_css'));
  const checks=Math.min(100,sum('checks')),checks_ok=Math.min(checks,sum('checks_ok'));
  return {active,coding,reading,quiz,other,idle,away,active_html,active_css,checks,checks_ok};
}
const dayFormat=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tashkent',year:'numeric',month:'2-digit',day:'2-digit'});
export const tashkentDay=ms=>dayFormat.format(new Date(ms));

// Genuine completions from the student's own stored work (the original never contains teacher overlays):
// practical steps marked done, and quizzes marked done whose every recorded answer is correct.
export function genuineCompletions(original){
  const done=original?.done&&typeof original.done==='object'?original.done:{};
  const out=[];
  for(const key of Object.keys(done)){
    const step=progress.steps.get(key);
    if(!step||!done[key])continue;
    if(step.questions){
      const answers=original.answers?.[key];
      if(!Array.isArray(answers)||!step.questions.every((q,i)=>q.answer===answers[i]))continue;
    }
    out.push(key);
  }
  return out;
}

// Server-side attribution: shift slots from the page clock to server time and snap to the nearest slot.
export function attribute(report,now){
  const shift=now-report.sentAt,slots=new Map(),visits=[];
  let dropped=0,active=false;
  for(const batch of report.batches){
    for(const [t,a,c,r,q,o,i,w,h,s,v,p] of batch.slots){
      // Snap to the nearest server slot (pages learn the alignment from responses); never into the future.
      let at=Math.round((t+shift)/SLOT)*SLOT;
      if(at>now)at-=SLOT;
      // Not after the server's now, not older than 48 h, and never more time than has elapsed since the slot began.
      if(at>now||at<now-LATE||a+i+w>now-at+SLOT/2){dropped++;continue;}
      slots.set(at,mergeSlot(slots.get(at),{active:a,coding:c,reading:r,quiz:q,other:o,idle:i,away:w,active_html:h,active_css:s,checks:v,checks_ok:p}));
      if(a>0)active=true;
    }
    for(const [t,key] of batch.visits){
      const at=t+shift;
      if(at>now+SLOT||at<now-LATE){dropped++;continue;}
      visits.push([tashkentDay(at),key]);
    }
  }
  return {slots,visits,dropped,active};
}

export async function activityReport(db,report,now,id){
  const at=new Date(now);
  const [{live,revision}]=await db.rows(`SELECT pg_advisory_xact_lock(184796,hashtext($1)) AS lock,
    (SELECT row_to_json(l) FROM activity_live l WHERE student=$1) AS live,(SELECT revision FROM progress WHERE student=$1) AS revision`,id);
  // One page may not report more often than every 2 s; its batches stay queued on the device for a retry.
  if(live&&live.tab===report.tab&&now-Date.parse(live.seen)<2000&&now>=Date.parse(live.seen))return {error:429,reason:'rate_limit'};
  const ids=report.batches.map(batch=>batch.id);
  const fresh=new Set(ids.length?(await db.rows('INSERT INTO activity_batches SELECT $1,unnest($2::uuid[]),$3 ON CONFLICT DO NOTHING RETURNING id',id,ids,at)).map(r=>r.id):[]);
  const accepted={...report,batches:report.batches.filter(batch=>fresh.has(batch.id))};
  const {slots,visits,dropped,active}=attribute(accepted,now);
  const days=new Map(),day=k=>{if(!days.has(k))days.set(k,{student:id,day:k,...blank(),exercises:0,exercises_html:0,quizzes:0,quizzes_html:0,visited:0,visited_html:0});return days.get(k);};
  const slotRows=[];
  if(slots.size){
    const times=[...slots.keys()].map(t=>new Date(t).toISOString());
    const old=new Map((await db.rows('SELECT * FROM activity_slots WHERE student=$1 AND slot=ANY($2::timestamptz[])',id,times)).map(r=>[+r.slot,r]));
    for(const [t,add] of slots){
      const before=old.get(t),merged=mergeSlot(before,add),target=day(tashkentDay(t));
      for(const k of FIELDS)target[k]+=merged[k]-(before?.[k]||0);
      slotRows.push({student:id,slot:new Date(t).toISOString(),...merged});
    }
  }
  // Completions are compared only when coursework changed since the last comparison.
  let checked=null;
  if(revision!==null&&revision!==undefined&&String(revision)!==String(live?.checked_revision??'')){
    const [{original}]=await db.rows('SELECT original FROM progress WHERE student=$1',id);
    const keys=genuineCompletions(original);
    if(keys.length){
      const added=await db.rows('INSERT INTO activity_completions SELECT $1,unnest($2::text[]),$3 ON CONFLICT DO NOTHING RETURNING step',id,keys,at);
      const target=day(tashkentDay(now));
      for(const {step} of added){
        const html=step.startsWith('html-');
        if(progress.steps.get(step).questions){target.quizzes++;if(html)target.quizzes_html++;}
        else{target.exercises++;if(html)target.exercises_html++;}
      }
    }
    checked=String(revision);
  }
  const live2=[id,report.state,report.tab,at,new Date(now+EXPIRY[report.state]),report.course,report.lesson,active?at:null,checked];
  const cleanup=Math.random()<0.03;
  await db.rows(`WITH m AS (UPDATE activity_meta SET started=$4 WHERE started IS NULL RETURNING 1),
    sl AS (INSERT INTO activity_slots AS s SELECT * FROM jsonb_populate_recordset(NULL::activity_slots,$2::jsonb)
      ON CONFLICT(student,slot) DO UPDATE SET ${FIELDS.map(k=>k+'=EXCLUDED.'+k).join(',')} RETURNING 1),
    v AS (INSERT INTO activity_visits SELECT $1,(x->>0)::date,x->>1 FROM jsonb_array_elements($3::jsonb) x ON CONFLICT DO NOTHING RETURNING day,step),
    dv AS (SELECT day,count(*)::int n,(count(*) FILTER (WHERE step LIKE 'html-%'))::int h FROM v GROUP BY day),
    inp AS (SELECT * FROM jsonb_populate_recordset(NULL::activity_days,$5::jsonb)),
    mg AS (SELECT coalesce(inp.day,dv.day) AS day,${FIELDS.map(k=>'coalesce(inp.'+k+',0) AS '+k).join(',')},coalesce(inp.exercises,0) AS exercises,coalesce(inp.exercises_html,0) AS exercises_html,
        coalesce(inp.quizzes,0) AS quizzes,coalesce(inp.quizzes_html,0) AS quizzes_html,coalesce(inp.visited,0)+coalesce(dv.n,0) AS visited,coalesce(inp.visited_html,0)+coalesce(dv.h,0) AS visited_html
      FROM inp FULL JOIN dv ON dv.day=inp.day),
    -- Deltas can be negative when a higher-priority source displaces time in a slot, so existing days are
    -- updated in place (constraints check the final row); only days without a row are inserted.
    du AS (UPDATE activity_days d SET ${DAY_FIELDS.map(k=>k+'=d.'+k+'+mg.'+k).join(',')} FROM mg WHERE d.student=$1 AND d.day=mg.day RETURNING 1),
    di AS (INSERT INTO activity_days(student,day,${DAY_FIELDS.join(',')}) SELECT $1,mg.day,${DAY_FIELDS.map(k=>'mg.'+k).join(',')} FROM mg
      WHERE NOT EXISTS (SELECT 1 FROM activity_days d WHERE d.student=$1 AND d.day=mg.day) RETURNING 1)
    INSERT INTO activity_live AS l(student,state,tab,seen,expires,course,lesson,last_active,checked_revision)
      VALUES($1,$6,$7,$4,$8,$9,$10,$11,$12::bigint)
    ON CONFLICT(student) DO UPDATE SET
      state=CASE WHEN $13 THEN EXCLUDED.state ELSE l.state END,tab=CASE WHEN $13 THEN EXCLUDED.tab ELSE l.tab END,
      seen=CASE WHEN $13 THEN EXCLUDED.seen ELSE l.seen END,expires=CASE WHEN $13 THEN EXCLUDED.expires ELSE l.expires END,
      course=CASE WHEN $13 THEN EXCLUDED.course ELSE l.course END,lesson=CASE WHEN $13 THEN EXCLUDED.lesson ELSE l.lesson END,
      last_active=greatest(l.last_active,EXCLUDED.last_active),checked_revision=coalesce(EXCLUDED.checked_revision,l.checked_revision)`,
    id,JSON.stringify(slotRows),JSON.stringify(visits),at,JSON.stringify([...days.values()]),
    live2[1],live2[2],live2[4],live2[5],live2[6],live2[7],live2[8],
    // A tab replaces the last known state if it is the same tab, the stored state expired, or it ranks at least as high.
    !live||live.tab===report.tab||Date.parse(live.expires)<=now||STATES.indexOf(report.state)>=STATES.indexOf(live.state));
  if(cleanup)await purge(db,now);
  return {now,accepted:fresh.size,duplicates:ids.length-fresh.size,dropped};
}

// Retention: detail older than the limits is deleted in small steps (about 1 in 33 reports runs this).
export async function purge(db,now){
  const at=new Date(now);
  return (await db.rows(`WITH p1 AS (DELETE FROM activity_slots WHERE ctid IN (SELECT ctid FROM activity_slots WHERE slot<$1::timestamptz-interval '${SLOT_DAYS} days' LIMIT 5000) RETURNING 1),
    p2 AS (DELETE FROM activity_batches WHERE ctid IN (SELECT ctid FROM activity_batches WHERE at<$1::timestamptz-interval '${BATCH_DAYS} days' LIMIT 5000) RETURNING 1),
    p3 AS (DELETE FROM activity_visits WHERE ctid IN (SELECT ctid FROM activity_visits WHERE day<($1::timestamptz AT TIME ZONE 'Asia/Tashkent')::date-${VISIT_DAYS} LIMIT 5000) RETURNING 1)
    SELECT (SELECT count(*) FROM p1)::int AS slots,(SELECT count(*) FROM p2)::int AS batches,(SELECT count(*) FROM p3)::int AS visits`,at))[0];
}

// ---- Teacher (read-only) ----
const DATE=/^\d{4}-\d{2}-\d{2}$/;
export function validDate(value){
  if(typeof value!=='string'||!DATE.test(value))return false;
  const t=Date.parse(value+'T00:00:00Z');
  return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===value;
}
const status=(row,now)=>!row.state?'none':row.state==='closed'||Date.parse(row.expires)<=now?'offline':row.state;
const dayRow=d=>d&&Object.fromEntries(Object.entries(d).filter(([k])=>k!=='student').map(([k,v])=>[k,k==='day'?(v instanceof Date?v.toISOString().slice(0,10):String(v).slice(0,10)):Number(v)]));
async function meta(db){const [m]=await db.rows('SELECT started FROM activity_meta WHERE singleton');return m?.started?new Date(m.started).toISOString():null;}
// Switch and monthly budget. `calls` counts analytics function calls in the current Tashkent month.
export async function budget(db,now){
  const [m]=await db.rows('SELECT enabled,month,month_calls,monthly_cap FROM activity_meta WHERE singleton');
  const month=tashkentDay(now).slice(0,7),calls=m.month===month?m.month_calls:0;
  return {enabled:m.enabled,month,calls,cap:m.monthly_cap,over:calls>=m.monthly_cap};
}
// Runs after COMMIT in autocommit (one short row lock), so a busy class never queues on this row.
export const countCall=(query,now)=>query('UPDATE workbench.activity_meta SET month_calls=CASE WHEN month=$1 THEN month_calls+1 ELSE 1 END,month=$1 WHERE singleton',[tashkentDay(now).slice(0,7)]);

export async function teacherActivity(db,op,b,now){
  const today=tashkentDay(now);
  if(op==='teacherActivitySettings'){
    await db.rows('UPDATE activity_meta SET enabled=$1 WHERE singleton',b.enabled);
    return {settings:await budget(db,now)};
  }
  if(op==='teacherActivityLive'){
    const rows=await db.rows(`SELECT s.id,s.login,l.state,l.seen,l.expires,l.course,l.lesson,l.last_active,row_to_json(d) AS today,
      (SELECT count(*)::int FROM attempts a WHERE a.student=s.id AND (a.submitted AT TIME ZONE 'Asia/Tashkent')::date=$1::date) AS weekly
      FROM students s LEFT JOIN activity_live l ON l.student=s.id LEFT JOIN activity_days d ON d.student=s.id AND d.day=$1::date ORDER BY s.id`,today);
    return {now,today,started:await meta(db),settings:await budget(db,now),students:rows.map(r=>({id:r.id,name:r.login,status:status(r,now),last:r.state||null,
      seen:r.seen&&new Date(r.seen).toISOString(),lastActive:r.last_active&&new Date(r.last_active).toISOString(),course:r.course,lesson:r.lesson,
      today:dayRow(r.today),weekly:r.weekly}))};
  }
  if(op==='teacherActivityStudent'){
    if(!(await db.rows('SELECT 1 FROM students WHERE id=$1',b.user)).length)throw Object.assign(Error('activity'),{storageError:{error:404,reason:'account_missing'}});
    const from=b.from<today?b.from:today,first=[from,b.yearFrom].sort()[0],last=b.to>today?b.to:today;
    const days=(await db.rows('SELECT * FROM activity_days WHERE student=$1 AND day BETWEEN $2::date AND $3::date ORDER BY day',b.user,first,last)).map(dayRow);
    const weeklyDays=await db.rows(`SELECT to_char((submitted AT TIME ZONE 'Asia/Tashkent')::date,'YYYY-MM-DD') AS day,count(*)::int AS attempts,count(DISTINCT test)::int AS tests
      FROM attempts WHERE student=$1 GROUP BY 1 ORDER BY 1`,b.user);
    const [live]=await db.rows('SELECT state,seen,expires,course,lesson,last_active FROM activity_live WHERE student=$1',b.user);
    const [lastDay]=await db.rows('SELECT max(day) AS day FROM activity_days WHERE student=$1 AND active>0',b.user);
    return {now,today,started:await meta(db),days,weekly:weeklyDays,
      live:live?{status:status(live,now),last:live.state,seen:new Date(live.seen).toISOString(),lastActive:live.last_active&&new Date(live.last_active).toISOString(),course:live.course,lesson:live.lesson}:null,
      lastActiveDay:lastDay?.day?dayRow({day:lastDay.day}).day:null};
  }
  if(op==='teacherActivityInterval'){
    const from=new Date(b.from),to=new Date(b.to);
    const rows=await db.rows(`SELECT s.id,s.login,l.last_active,x.*,
        (SELECT count(*)::int FROM attempts a WHERE a.student=s.id AND a.submitted>=$1 AND a.submitted<$2) AS weekly,
        (SELECT array_agg(step) FROM activity_completions c WHERE c.student=s.id AND c.at>=$1 AND c.at<$2) AS steps
      FROM students s LEFT JOIN activity_live l ON l.student=s.id
      LEFT JOIN LATERAL (SELECT ${FIELDS.map(k=>'coalesce(sum('+k+'),0)::bigint AS '+k).join(',')},max(slot) AS last_slot FROM activity_slots WHERE student=s.id AND slot>=$1 AND slot<$2) x ON true
      ORDER BY s.id`,from,to);
    return {now,from:from.toISOString(),to:to.toISOString(),started:await meta(db),detailFrom:new Date(now-SLOT_DAYS*86400000).toISOString(),
      students:rows.map(r=>{
        const steps=r.steps||[],quizzes=steps.filter(k=>progress.steps.get(k)?.questions).length;
        return {id:r.id,name:r.login,lastActive:r.last_active&&new Date(r.last_active).toISOString(),lastSlot:r.last_slot&&new Date(r.last_slot).toISOString(),
          ...Object.fromEntries(FIELDS.map(k=>[k,Number(r[k])])),exercises:steps.length-quizzes,quizzes,weekly:r.weekly};
      })};
  }
  throw Object.assign(Error('activity'),{storageError:{error:400,reason:'invalid_progress'}});
}
