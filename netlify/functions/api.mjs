import {randomInt} from 'node:crypto';
import progress from '../../server/progress.cjs';
import weekly from '../../server/weekly.cjs';
import {equal,key,mac,session,reply,sheets,teacher,identify,changePassword,logRef} from '../../server/auth.mjs';
import {validateReport} from '../../server/activity.mjs';
import {PERIODS} from '../../server/leaderboard.mjs';
const {validate,fail}=progress;
export default async function handler(req,context) {
  let action,account;
  try {
    if(req.method!=='POST') return reply({},405);
    const raw=await req.text();
    if(Buffer.byteLength(raw)>600000) fail(413,'Saqlanadigan ma’lumot juda katta.');
    if(!(req.headers.get('content-type')||'').startsWith('application/json')) return reply({},415);
    let b; try { b=JSON.parse(raw); } catch { return reply({},400); }
    if(!b || typeof b!=='object') return reply({},400);
    if(process.env.WORKBENCH_MAINTENANCE==='1')return reply({message:'Xizmat yangilanmoqda. Qoralamangizni saqlang va keyinroq qayta urining.'},503);
    if(process.env.WORKBENCH_STORAGE!=='postgres' && b.action==='curriculumSummaries' && equal(req.headers.get('x-workbench-secret'),key('GAS_SECRET'))){
      if(!Array.isArray(b.states)||b.states.length>25)return reply({},400);
      return reply({summaries:b.states.map(s=>validate({done:s.done,answers:s.answers,code:{}}))});
    }
    action=b.action;
    if(['login','register','teacherReset','changePassword'].includes(action))account=b.username??b.expectedUser;
    const site=new URL(process.env.SITE_ORIGIN);
    if(site.pathname!=='/' || site.search || site.hash || site.username || site.password || req.headers.get('origin')!==site.origin)
      throw Object.assign(Error('Saytning rasmiy manzilidan kiring.'),{status:403,reason:'origin_mismatch'});
    if(typeof action!=='string')return reply({},400);
    const requestedStage=req.headers.get('x-workbench-staging');
    if(requestedStage && requestedStage!==process.env.WORKBENCH_STAGING_ID)return reply({},412);
    if(action==='stagingInfo'){
      if(!process.env.WORKBENCH_STAGING_ID)return reply({},404);
      const info=await sheets('stagingInfo',{});
      return reply({staging:info.staging,protocol:info.protocol,...(process.env.WORKBENCH_STORAGE==='postgres'?{storage:'postgres'}:{})});
    }
    if(action.startsWith('teacher'))return await teacher(req,b,context);
    if(action==='logout')return reply({},200,'');
    if(action==='register'||action==='login')return await identify(b,context);
    const {user,tag}=session(req);
    if(action==='activityReport'){
      // Analytics are independent of coursework: a failure here never affects saves, quizzes or weekly tests.
      if(process.env.WORKBENCH_STORAGE!=='postgres')return reply({message:'Faollik statistikasi hali yoqilmagan.'},404);
      if(process.env.WORKBENCH_ACTIVITY==='off')return reply({message:'Faollik statistikasi o‘chirilgan.'},404);
      if(Buffer.byteLength(raw)>65536)return reply({},413);
      // A student may only report for the identity of their own signed session.
      if(b.expectedUser!==user)fail(401,'Hisob o‘zgardi. Qayta tizimga kiring.');
      return reply(await sheets('activityReport',{user,fingerprint:tag,report:validateReport(b)}));
    }
    // Shared leaderboard: the signed session decides who is asking; the request carries no identity.
    if(['leaderboard','leaderboardProfile','leaderboardVisibility'].includes(action)){
      if(process.env.WORKBENCH_STORAGE!=='postgres')return reply({message:'Reyting hozircha mavjud emas.'},404);
      const keys=Object.keys(b).sort().join(',');
      if(action==='leaderboard'?keys!=='action,period'||!PERIODS.includes(b.period):
        action==='leaderboardVisibility'?keys!=='action,hidden'||typeof b.hidden!=='boolean':keys!=='action')return reply({},400);
      return reply(await sheets(action,{user,fingerprint:tag,period:b.period,hidden:b.hidden}));
    }
    if(action==='changePassword')return await changePassword(b,user,tag,context);
    // Which page versions are in use (no identity): page loads report their version; saves from pages older than
    // the update notice carry no version and are logged as legacy, so outdated open tabs can be counted.
    const client=/^[0-9a-f]{16}$/.test(req.headers.get('x-wb-version')||'')?req.headers.get('x-wb-version'):'legacy';
    if(action==='getSession'||(action==='saveProgress'&&client==='legacy'))console.info(JSON.stringify({event:'workbench_client',action,version:client}));
    if(action==='getSession')return reply({user,...await sheets(b.withProgress?'sessionRead':'sessionInfo',{user,fingerprint:tag})});
    if(['weeklyGet','weeklyLatest','weeklySubmit','getWeeklyLeaderboard'].includes(b.action)){
      if(b.expectedUser!==user)fail(401,'Hisob o‘zgardi. Qayta tizimga kiring.');
      const exam=Object.hasOwn(weekly,b.testId)?weekly[b.testId]:null;
      if(!exam) return reply({},400);
      const fingerprint=tag;
      // Validate the live account before releasing assessment material.
      if(b.action==='weeklyGet'){
        await sheets('read',{user,fingerprint});
        const questions=exam.questions.map(q=>({id:q.id,question:q.question,code:q.code,illustration:q.illustration,
          options:q.options.map((label,i)=>({id:mac(exam.id+'/'+q.id+'/'+i).slice(0,22),label}))}));
        for(const question of questions)for(let i=question.options.length-1;i>0;i--){
          const j=randomInt(i+1);
          [question.options[i],question.options[j]]=[question.options[j],question.options[i]];
        }
        return reply({id:exam.id,title:exam.title,questions});
      }
      if(b.action==='getWeeklyLeaderboard'){
        if(!['first','best','latest'].includes(b.mode))return reply({},400);
        return reply({...await sheets('getWeeklyLeaderboard',{user,fingerprint,testId:exam.id,mode:b.mode}),refreshedAt:new Date().toISOString()});
      }
      if(b.action==='weeklyLatest')return reply(await sheets('weeklyLatest',{user,fingerprint,testId:exam.id}));
      if(Object.keys(b).sort().join(',')!=='action,answers,attemptId,expectedUser,testId' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(b.attemptId) ||
        !b.answers || typeof b.answers!=='object' || Array.isArray(b.answers))return reply({},400);
      const topics={},valid=new Set(exam.questions.map(q=>q.id));
      if(Object.keys(b.answers).some(id=>!valid.has(id)))return reply({},400);
      let correct=0,answered=0;
      for(const q of exam.questions){
        const answer=b.answers[q.id];
        const ids=q.options.map((_,i)=>mac(exam.id+'/'+q.id+'/'+i).slice(0,22));
        if(answer!==undefined && !ids.includes(answer))return reply({},400);
        const stats=topics[q.topic] ||= {correct:0,total:0};
        stats.total++;
        if(answer!==undefined){answered++;if(answer===ids[q.answer]){correct++;stats.correct++;}}
      }
      const result={testId:exam.id,testName:exam.title,score:correct,maximum:exam.questions.length,
        percentage:correct/exam.questions.length,correct,incorrect:answered-correct,unanswered:exam.questions.length-answered,topics};
      const answerHash=mac(JSON.stringify(exam.questions.map(q=>b.answers[q.id]||null)));
      return reply(await sheets('weeklySubmit',{user,fingerprint,attemptId:b.attemptId,result,answerHash}));
    }
    if(!['getProgress','saveProgress'].includes(b.action)) return reply({},400);
    if(b.expectedUser!==user) fail(401,'Hisob o‘zgardi. Qayta tizimga kiring.');
    // The storage service compares a credential fingerprint on every protected read/write.
    const fingerprint=tag;
    if(b.action==='getProgress') return reply(await sheets('read',{user,fingerprint}));
    if(!Number.isSafeInteger(b.revision)||b.revision<0) return reply({},400);
    // PostgreSQL recomputes the summary with the teacher overlay, so it needs the state exactly as the
    // student saw it (including teacher-awarded quizzes) to detect a stale browser session.
    const summary=validate(process.env.WORKBENCH_STORAGE==='postgres'?structuredClone(b.state):b.state);
    return reply(await sheets('save',{user,fingerprint,state:b.state,summary,revision:b.revision}));
  } catch(e) {
    // Never log a request, username, token, upstream body, error stack or credential.
    // Refused analytics reports were invisible before: count them by status and reason only (no identity).
    if(action==='activityReport'&&e.status)console.warn(JSON.stringify({event:'workbench_activity_rejected',status:e.status,reason:e.reason||'request_rejected'}));
    if(['register','login','changePassword','teacherLogin','teacherReset'].includes(action) || !e.status)
      console.warn(JSON.stringify({event:'workbench_auth',action:['register','login','changePassword','teacherLogin','teacherReset'].includes(action)?action:'service',
        status:e.status||503,reason:e.reason||(e.status?'request_rejected':'service_unavailable'),ref:logRef(account)}));
    return reply({message:e.status?e.message:'Hisob xizmatiga ulanib bo‘lmadi. Birozdan so‘ng qayta urining.'},e.status||503);
  }
}
export const config={path:'/api/workbench'};

