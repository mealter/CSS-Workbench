import pg from 'pg';
import {createHmac,timingSafeEqual} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import curriculum from './progress.cjs';
import {activityReport,teacherActivity,budget,countCall} from './activity.mjs';
import {leaderboard,profile,clearLeaderboardCache} from './leaderboard.mjs';

let pool;
export function connectionOptions(uri){
  const u=new URL(uri);
  if(!['postgres:','postgresql:'].includes(u.protocol)||u.search||u.hash)throw Error('Invalid database URL');
  const local=['localhost','127.0.0.1','[::1]'].includes(u.hostname);
  if(local && process.env.NETLIFY==='true')throw Error('Invalid database host');
  const ssl={rejectUnauthorized:true};
  // Function hosts do not share the operator's local certificate path.
  if(!local && process.env.WORKBENCH_DATABASE_CA_PEM)ssl.ca=process.env.WORKBENCH_DATABASE_CA_PEM;
  return {connectionString:uri,ssl:local?false:ssl,connectionTimeoutMillis:8000};
}
export async function closeDatabase(){if(pool){await pool.end();pool=null;}}
const json=JSON.stringify;
const mac=(secret,value)=>createHmac('sha256',secret).update(value).digest('hex');
const equal=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.length===64&&b.length===64&&/^[a-f0-9]+$/.test(a+b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
export function unpack(raw){
  const m=/^(?:temp:(\d{13}):)?(scrypt\$32768\$8\$3\$([0-9a-f]{32})\$[0-9a-f]{128})$/.exec(String(raw).trim());
  if(!m||m[1]&&Number(m[1])===0)return null;
  return {hash:m[2],salt:m[3],until:Number(m[1]||0)};
}
const reject=(error,reason)=>{throw Object.assign(Error('storage'),{storageError:{error,reason}});};
export async function postgresOperation(op,b,secret){
  pool??=new pg.Pool({...connectionOptions(process.env.WORKBENCH_DATABASE_URL),max:2,idleTimeoutMillis:10000,allowExitOnIdle:true});
  const c=await pool.connect();
  try{
    await c.query('BEGIN');
    await c.query("SET LOCAL search_path = pg_catalog,workbench");
    await c.query("SET LOCAL lock_timeout = '5s'");
    await c.query("SET LOCAL statement_timeout = '15s'");
    const {rows:[install]}=await c.query('SELECT marker,ready FROM installation WHERE singleton');
    if(!install?.ready||install.marker!==(process.env.WORKBENCH_STAGING_ID||'production'))reject(503,'backend_config');
    const deferred=[];
    const result=await operation(c,op,b,secret,install.marker,deferred);
    await c.query('COMMIT');
    // Rate buckets run after COMMIT, in autocommit on this same connection: the per-IP bucket is
    // shared by a classroom behind one NAT address, and holding its row lock for the whole
    // transaction serialized concurrent logins. A second connection would deadlock the shared
    // transaction pooler under load, so none is used.
    for(const step of deferred){const refused=await step();if(refused)return {protocol:2,...refused};}
    return {protocol:2,...result};
  }catch(e){
    await c.query('ROLLBACK').catch(()=>{});
    if(e.storageError)return {protocol:2,...e.storageError};
    if(e.code==='23505')return {protocol:2,error:409,reason:'record_changed'};
    // Activity analytics before db/002-activity.sql is applied: the feature is simply unavailable.
    if(e.code==='42P01'&&/ctivity|eaderboard/.test(op))return {protocol:2,error:404,reason:'activity_unavailable'};
    throw Error('Database unavailable');
  }finally{c.release();}
}
async function operation(c,op,b,secret,marker,deferred){
  const rows=async(sql,...args)=>(await c.query(sql,args)).rows;
  const one=async(sql,...args)=>(await rows(sql,...args))[0];
  const now=new Date(),window=Math.floor(+now/600000);
  const ref=id=>mac(secret,'account:'+id).slice(0,16);
  const audit=(actor,id,action,previous,updated)=>rows("INSERT INTO admin_history(actor,student,at,operation,previous,updated,status) VALUES($1,$2,$3,$4,$5,$6,'applied')",actor,id,now,action,json(previous),json(updated));
  async function event(reason,id){
    await rows('INSERT INTO diagnostics(at,reason,ref) VALUES($1,$2,$3)',now,reason,id?ref(id):'');
    await rows('DELETE FROM diagnostics WHERE seq <= (SELECT seq FROM diagnostics ORDER BY seq DESC OFFSET 40 LIMIT 1)');
  }
  function bucket(kind,id){return kind+mac(secret,id).slice(0,26);}
  async function rate(id,ip,release=false){
    if(release && b.window!==window)return;
    const user=bucket('u',id),addr=bucket('i',ip),q=(sql,args)=>c.query(sql,args);
    if(release){deferred.push(async()=>{await q('UPDATE workbench.rate_limits SET used=greatest(0,used-1) WHERE bucket=ANY($1) AND window_id=$2',[[user,addr],window]);});return;}
    // Callers return immediately after reserving, so running it after COMMIT preserves behavior.
    deferred.push(async()=>{
      // One statement reserves both buckets; each row lock lasts only for this statement.
      const {rows:taken}=await q(`INSERT INTO workbench.rate_limits AS r VALUES($1,$3,1),($2,$3,1)
        ON CONFLICT(bucket) DO UPDATE SET window_id=$3,used=CASE WHEN r.window_id=$3 THEN r.used+1 ELSE 1 END
        WHERE r.window_id<>$3 OR r.used<CASE WHEN r.bucket=$1 THEN $4::int ELSE $5::int END RETURNING bucket`,[user,addr,window,12,160]);
      await q('DELETE FROM workbench.rate_limits WHERE window_id<$1',[window-1]);
      if(taken.length===2)return null;
      // Return a granted slot so a refusal does not consume quota.
      if(taken.length)await q('UPDATE workbench.rate_limits SET used=greatest(0,used-1) WHERE bucket=$1 AND window_id=$2',[taken[0].bucket,window]);
      return {error:429,reason:'rate_limit'};
    });
  }
  const namespace=()=>rows('SELECT pg_advisory_xact_lock(184795,1)');
  if(op==='stagingInfo')return {staging:marker};
  // Analytics: short timeouts (they wait for nothing coursework holds) and one count per call, after COMMIT.
  const analytics=async()=>{
    await rows("SET LOCAL lock_timeout = '2s'");await rows("SET LOCAL statement_timeout = '5s'");
    const state=await budget({rows},+now);
    deferred.push(async()=>{await countCall((sql,args)=>c.query(sql,args),+now);return null;});
    return state;
  };
  if(op==='activityReport'){
    // Analytics never lock the student or progress row, so they cannot delay a coursework save.
    const gate=await analytics();
    if(!gate.enabled)reject(404,'activity_disabled');
    if(gate.over)reject(404,'activity_budget');
    const s=await one('SELECT id,verifier,metadata FROM students WHERE id=$1',b.user),cred=s&&unpack(s.verifier);
    if(!cred||!equal(mac(secret,cred.hash+(s.metadata.nonce?':'+s.metadata.nonce:'')),b.fingerprint))reject(401,'student_session');
    if(cred.until)reject(403,'change_required');
    const answer=await activityReport({rows},b.report,+now,s.id);
    if(answer.error)reject(answer.error,answer.reason);
    return answer;
  }
  // Shared leaderboard and the student's own profile: read-only apart from the visibility choice, short timeouts,
  // no lock on progress rows, and no analytics budget use (it records nothing).
  if(['leaderboard','leaderboardProfile','leaderboardVisibility'].includes(op)){
    await rows("SET LOCAL lock_timeout = '2s'");await rows("SET LOCAL statement_timeout = '5s'");
    const s=await one('SELECT id,verifier,metadata FROM students WHERE id=$1',b.user),cred=s&&unpack(s.verifier);
    if(!cred||!equal(mac(secret,cred.hash+(s.metadata.nonce?':'+s.metadata.nonce:'')),b.fingerprint))reject(401,'student_session');
    if(cred.until)reject(403,'change_required');
    if(op==='leaderboardVisibility'){
      await rows('UPDATE students SET metadata=metadata||$2::jsonb WHERE id=$1',s.id,json({leaderboardHidden:b.hidden}));
      clearLeaderboardCache();return {hidden:b.hidden};
    }
    if(op==='leaderboardProfile')return profile({rows},s.id,+now);
    return leaderboard({rows},{period:b.period,viewer:s.id},+now);
  }
  let teacher;
  if(op.startsWith('teacher')){
    teacher=await one('SELECT * FROM teacher WHERE singleton FOR UPDATE');
    const ip='teacher:'+b.ip;
    if(op==='teacherStart'){await rate(ip,ip);return {window,dashboardVersion:1,verifier:teacher.verifier,version:teacher.version};}
    if(op==='teacherDenied'){await event('teacher_denied');return {};}
    if(op==='teacherOpen'){
      if(b.version!==teacher.version||teacher.named&&!b.named)reject(409,'record_changed');
      const until=+now+900000;
      await rows('UPDATE teacher SET session_tag=$1,expires=$2,actor=$3,named=named OR $4',b.teacherTag,until,b.actor,b.named);
      await rate(ip,ip,true);return {until};
    }
    if(!equal(teacher.session_tag,b.teacherTag)||Number(teacher.expires)<=+now)reject(401,'teacher_session');
    if(op==='teacherStatus')return {until:Number(teacher.expires)};
    if(op==='teacherLogout'){await rows('UPDATE teacher SET session_tag=NULL,expires=NULL');return {};}
    if(op==='teacherCredential')return {verifier:teacher.verifier,version:teacher.version};
    if(op==='teacherRotate'){
      if(b.version!==teacher.version)reject(409,'record_changed');
      await rows('UPDATE teacher SET version=$1,verifier=$2,session_tag=NULL,expires=NULL',String(Number(b.version)+1),b.hash);
      await audit(teacher.actor,null,'teacher_password',null,null);return {};
    }
    if(op==='teacherEvents')return {events:await rows('SELECT at,reason,ref FROM diagnostics ORDER BY seq DESC LIMIT 40')};
    if(op.startsWith('teacherActivity')){await analytics();return teacherActivity({rows},op,b,+now);}
    if(op==='teacherLeaderboard'){await rows("SET LOCAL statement_timeout = '5s'");return leaderboard({rows},{period:b.period,teacher:true},+now);}
    if(op==='teacherSearch'||op==='teacherList'){
      const data=await rows('SELECT s.id,s.login,s.metadata,s.verifier,p.summary,p.original,p.overrides,p.updated FROM students s JOIN progress p ON p.student=s.id ORDER BY s.id');
      // Percentages come from the current curriculum, so added lessons count at once (stored summaries refresh on the next save).
      if(op==='teacherList')for(const s of data){try{s.summary=curriculum.validate(curriculum.applyOverrides(s.original,s.overrides),s.overrides);}catch{}}
      if(op==='teacherSearch'){
        const matches=data.filter(s=>s.login.includes(b.query)||s.id.includes(b.query));
        return {total:matches.length,accounts:matches.slice(b.offset,b.offset+20).map(s=>({user:s.id,ref:ref(s.id),issues:unpack(s.verifier).until?[unpack(s.verifier).until<=+now?'temp_expired':'temp_active']:[]}))};
      }
      return {accounts:data.map(s=>({id:s.id,name:s.login,registered:s.metadata.registered,lastLogin:s.metadata.lastLogin,updated:s.updated,css:s.summary.percentage,html:Math.round(s.summary.html.percentage*1000)/1000,status:unpack(s.verifier).until?(unpack(s.verifier).until<=+now?'expired':'temporary'):'normal'}))};
    }
  }
  if(op==='create'||op==='teacherRename')await namespace();
  const byLogin=['authStart','authFinish'].includes(op)&&!b.internal&&!b.registering;
  const s=await one('SELECT * FROM students WHERE '+(byLogin?'login':'id')+'=$1 FOR UPDATE',b.user);
  const id=s?.id||b.user, cred=s&&unpack(s.verifier);
  const tag=hash=>mac(secret,hash+(s?.metadata.nonce?':'+s.metadata.nonce:''));
  if(op==='authStart'){await rate(id,b.ip);return {window,salt:cred?.salt||mac(secret,'salt:'+id).slice(0,32)};}
  if(op==='create'){
    if(s||await one('SELECT id FROM students WHERE login=$1',id))reject(409,'name_taken');
    await rows('INSERT INTO students(id,login,verifier,metadata) VALUES($1,$1,$2,$3)',id,b.hash,json({registered:now}));
    await rows('INSERT INTO progress(student,original,summary,revision,updated) VALUES($1,$2,$3,0,$4)',id,json(curriculum.empty()),json(b.summary),now);
    await rate(id,b.ip,true);
  }else if(op==='authFinish'){
    if(!cred||!equal(mac(secret,cred.hash),b.fingerprint)){
      await event(!s?'unknown_account':!cred?'invalid_credential':'wrong_password',id);
      return {error:401,reason:'bad_credentials'};
    }
    if(cred.until&&cred.until<=+now)reject(401,'temp_expired');
    await rate(id,b.ip,true);
    await rows("UPDATE students SET metadata=metadata||$2::jsonb WHERE id=$1",id,json({lastLogin:now}));
  }else if(!teacher){
    if(!cred||!equal(tag(cred.hash),b.fingerprint))reject(401,'student_session');
    if(cred.until&&cred.until<=+now)reject(401,'temp_expired');
    if(cred.until&&!['changePassword','sessionInfo','sessionRead'].includes(op))reject(403,'change_required');
  }else if(!s)reject(404,'account_missing');
  const identity=op==='authFinish'?{userId:id,sessionTag:tag(cred.hash)}:{};
  if(op==='changePassword'||op==='teacherReset'){
    if(!teacher&&!equal(mac(secret,cred.hash),b.proof)){await event('wrong_current',id);return {error:400,reason:'wrong_current'};}
    const until=teacher&&!b.permanent?+now+86400000:0;
    await rows('UPDATE students SET verifier=$2,credential_version=credential_version+1,metadata=metadata||$3::jsonb WHERE id=$1',id,(until?'temp:'+until+':':'')+b.hash,json({status:until?'temporary':'normal',expiry:until}));
    if(teacher){await audit(teacher.actor,id,'reset',null,until?'temporary':'permanent');await rows('DELETE FROM rate_limits WHERE bucket=$1',bucket('u',id));}
    else await rate(id,b.ip,true);
    await event(teacher?'teacher_reset':'password_changed',id);return teacher?{until}:{sessionTag:tag(b.hash)};
  }
  if(!teacher&&cred?.until)return {mustChangePassword:true,...identity};
  if(op==='sessionInfo')return {};
  if(op==='teacherRename'){
    if(await one('SELECT id FROM students WHERE (login=$1 OR id=$1) AND id<>$2',b.name,id))reject(409,'name_taken');
    await rows('UPDATE students SET login=$2,metadata=metadata||$3::jsonb WHERE id=$1',id,b.name,json({name:b.name}));
    await audit(teacher.actor,id,'rename',s.login,b.name);return {};
  }
  if(op==='teacherRevoke'){
    await rows('UPDATE students SET credential_version=credential_version+1,metadata=metadata||$2::jsonb WHERE id=$1',id,json({nonce:b.nonce}));
    await audit(teacher.actor,id,'revoke',null,'revoked');return {};
  }
  const attemptQuery='SELECT a.*,x.updated,x.version FROM attempts a LEFT JOIN LATERAL (SELECT updated,version FROM corrections WHERE attempt=a.id ORDER BY version DESC LIMIT 1) x ON true ';
  const result=a=>{
    const r={...a.result,attemptId:a.id,attemptNumber:a.number,submittedAt:a.submitted};
    if(a.updated)Object.assign(r,a.updated,{teacherCorrected:true,score:a.updated.correct,percentage:a.updated.correct/r.maximum,unanswered:r.maximum-a.updated.correct-a.updated.incorrect});
    return r;
  };
  if(op==='weeklySubmit'){
    let a=await one(attemptQuery+'WHERE a.id=$1',b.attemptId);
    if(a){if(a.student!==id||a.test!==b.result.testId||a.answer_hash!==b.answerHash)reject(409,'record_changed');}
    else a=await one('INSERT INTO attempts SELECT $1,$2,$3,coalesce(max(number),0)+1,$4,$5,$6 FROM attempts WHERE student=$2 AND test=$3 RETURNING *',b.attemptId,id,b.result.testId,now,b.answerHash,json(b.result));
    return {result:result(a)};
  }
  if(op==='weeklyLatest'){const a=await one(attemptQuery+'WHERE student=$1 AND test=$2 ORDER BY number DESC LIMIT 1',id,b.testId);return {result:a?result(a):null};}
  if(op==='teacherWeekly'){
    const a=await one(attemptQuery+'WHERE a.id=$1 AND student=$2',b.attemptId,id);
    if(!a||b.correct+b.incorrect>a.result.maximum)reject(400,'invalid_progress');
    if((a.version||0)!==b.version)reject(409,'record_changed');
    const before={correct:result(a).correct,incorrect:result(a).incorrect},after={correct:b.correct,incorrect:b.incorrect};
    await rows('INSERT INTO corrections VALUES($1,$2,$3,$4,$5,$6,$7)',a.id,id,b.version+1,teacher.actor,now,json(before),json(after));
    await audit(teacher.actor,id,'weekly',{attempt:a.id,...before},after);return {};
  }
  if(op==='getWeeklyLeaderboard'){
    const attempts=await rows(attemptQuery+'WHERE test=$1 ORDER BY number',b.testId),chosen=new Map();
    for(const a of attempts){const r=result(a),old=chosen.get(a.student);if(!old||b.mode==='latest'||b.mode==='best'&&r.score>old.score)chosen.set(a.student,r);}
    const participants=[...chosen].map(([username,{score,maximum,correct,percentage}])=>({username,score,maximum,correct,percentage})).sort((a,b)=>b.score-a.score||a.username.localeCompare(b.username));
    let rank=0,sum=0;participants.forEach((p,i)=>{if(!i||p.score!==participants[i-1].score)rank=i+1;p.rank=rank;sum+=p.score;});
    return {participants,count:participants.length,average:sum/(participants.length||1),highest:participants[0]?.score||0};
  }
  const p=await one('SELECT * FROM progress WHERE student=$1',id);
  if(!p)reject(503,'missing_progress');
  const revision=Number(p.revision),original=p.original,overrides=p.overrides;
  const state=curriculum.applyOverrides(original,overrides);
  // Recomputed from the current curriculum: a stored summary predates any lessons added since the last save.
  const summary=curriculum.validate(state,overrides), snapshot={state,revision,lastUpdated:p.updated,percentage:summary.percentage,totalSteps:summary.lessons+summary.quizzes,htmlMarks:summary.html.marks,htmlTotal:summary.html.lessons+summary.html.quizzes,htmlPercentage:Math.round(summary.html.percentage*1000)/10};
  if(['create','authFinish','read','sessionRead'].includes(op))return {...snapshot,...identity,...(s&&s.login!==id?{displayName:s.login}:{}),...(Object.keys(overrides).length?{overrides}:{})};
  if(op==='teacherSnapshot'||op==='teacherDetail'){
    const detail={...snapshot,original,overrides,undo:p.undo};
    if(op==='teacherSnapshot')return detail;
    const history=await rows('SELECT * FROM admin_history WHERE student=$1 ORDER BY seq DESC LIMIT 50',id);
    const weekly=(await rows(attemptQuery+'WHERE student=$1 ORDER BY submitted',id)).map(a=>({id:a.id,title:a.result.testName,score:result(a).score,maximum:a.result.maximum,incorrect:result(a).incorrect,version:a.version||0,at:a.submitted}));
    return {...detail,undo:curriculum.undoStack(p.undo).length,name:s.login,registered:s.metadata.registered,lastLogin:s.metadata.lastLogin,weekly,audit:history.map(h=>[h.at,h.actor,id,h.operation,json(h.previous),json(h.updated),h.status])};
  }
  if(op==='teacherCommit'){
    if(b.revision!==revision)reject(409,'record_changed');
    const previous={},stack=[...curriculum.undoStack(p.undo)];
    for(const [k,v] of Object.entries(b.edits)){previous[k]=overrides[k]??null;if(v===null)delete overrides[k];else overrides[k]=v;}
    // Each teacher change pushes the exact prior overlay values; undo pops the newest one.
    if(b.undo){if(!same(stack.at(-1),b.edits))reject(409,'record_changed');stack.pop();}
    else{stack.push(previous);stack.splice(0,Math.max(0,stack.length-curriculum.UNDO_DEPTH));}
    await rows('UPDATE progress SET overrides=$2,undo=$3,revision=revision+1,updated=$4,summary=$5 WHERE student=$1',id,json(overrides),stack.length?json(stack):null,now,json(b.summary));
    await audit(teacher.actor,id,b.undo?'undo':'progress',previous,b.edits);return {revision:revision+1};
  }
  if(op!=='save')reject(400,'invalid_progress');
  for(const [k,v] of Object.entries(overrides)){
    if(!!b.state.done[k]!==!!state.done[k]||Array.isArray(v)&&!same(b.state.answers[k],v))reject(409,'record_changed');
    if(original.done[k])b.state.done[k]=true;else delete b.state.done[k];
    if(Array.isArray(v)){if(original.answers[k])b.state.answers[k]=original.answers[k];else delete b.state.answers[k];}
  }
  // The stored original keeps only genuine completions; the summary is recomputed here with the
  // teacher overlay so awards count identically for the student, the dashboard and the database.
  curriculum.validate(b.state);
  const next=curriculum.validate(curriculum.applyOverrides(b.state,overrides),overrides);
  const identical=same(original,b.state);
  if(identical&&same(summary,next))return {revision,percentage:summary.percentage,lastUpdated:p.updated};
  if(b.revision!==revision)reject(409,'record_changed');
  await rows('UPDATE progress SET original=$2,summary=$3,revision=$4,updated=$5 WHERE student=$1',id,json(b.state),json(next),revision+(identical?0:1),identical?p.updated:now);
  return {revision:revision+(identical?0:1),percentage:next.percentage,lastUpdated:identical?p.updated:now};
}
