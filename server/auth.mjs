import {createHash,createHmac,randomBytes,scrypt,timingSafeEqual} from 'node:crypto';
import {PERIODS} from './leaderboard.mjs';
import {promisify} from 'node:util';
import progress from './progress.cjs';
import {SLOT,validDate} from './activity.mjs';

const derive=promisify(scrypt);
const studentCookie='__Host-workbench',teacherCookie='__Host-workbench-teacher';
const week=604800,quarterHour=900;
export const equal=(a,b)=>typeof a==='string' && typeof b==='string' &&
  Buffer.byteLength(a)===Buffer.byteLength(b) && timingSafeEqual(Buffer.from(a),Buffer.from(b));
export function key(name){
  const value=process.env[name];
  if(!value || value.length<40)throw Error('configuration');
  return value;
}
const hmac=(secret,value,format)=>createHmac('sha256',secret).update(value).digest(format);
export const mac=value=>hmac(key('SESSION_SECRET'),value,'base64url');
// The PostgreSQL proof secret must equal the legacy GAS_SECRET. Production keeps GAS_SECRET as a Netlify secret
// (unreadable through the API), so PostgreSQL mode falls back to it when WORKBENCH_PROOF_SECRET is not set.
const proofName=()=>process.env.WORKBENCH_STORAGE==='postgres'&&process.env.WORKBENCH_PROOF_SECRET?'WORKBENCH_PROOF_SECRET':'GAS_SECRET';
const proofKey=()=>key(proofName());
const proof=hash=>hmac(proofKey(),hash,'hex');
export const logRef=user=>typeof user==='string' && process.env[proofName()]?
  hmac(proofKey(),'account:'+normalized(user),'hex').slice(0,16):undefined;
const digest=value=>createHash('sha256').update(value).digest('hex');
const normalized=value=>typeof value==='string'?value.normalize('NFKC').trim().toLowerCase():'';
const newName=/^[a-z][a-z0-9_]{2,31}$/,legacyNumber=/^[0-9]{1,32}$/;
const nameOK=value=>newName.test(value)||legacyNumber.test(value);
const fail=(status,message,reason)=>{throw Object.assign(new Error(message),{status,reason});};
function newPassword(value,confirmation){
  if(typeof value!=='string'||value.length<8||value.length>128||!value.trim())
    fail(400,'Yangi parol 8–128 belgidan iborat bo‘lsin. Faqat bo‘sh joylardan foydalanmang.');
  if(value!==confirmation)fail(400,'Yangi parol va uning tasdig‘i mos kelmadi.');
}
async function encode(password,salt=randomBytes(16).toString('hex')){
  const hash=await derive(password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024});
  return ['scrypt',32768,8,3,salt,hash.toString('hex')].join('$');
}
function readCookie(req,name){
  return (req.headers.get('cookie')||'').split(/;\s*/).find(x=>x.startsWith(name+'='))?.slice(name.length+1)||'';
}
export function session(req){
  const parts=readCookie(req,studentCookie).split('.');
  const [user,tag,exp,sig]=parts;
  if(parts.length!==4 || !nameOK(user) || !/^[0-9a-f]{64}$/.test(tag) ||
     !(Number(exp)>Date.now()/1000) || !equal(sig,mac([user,tag,exp].join('.'))))
    fail(401,'Seans tugagan. Qayta tizimga kiring.','student_session');
  return {user,tag};
}
export function reply(data,status=200,token,cookie=studentCookie){
  const headers={'Cache-Control':'no-store'};
  if(token!==undefined)headers['Set-Cookie']=cookie+'='+token+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+
    (token?(cookie===teacherCookie?quarterHour:week):0);
  return Response.json(data,{status,headers});
}
const messages={
  bad_credentials:'Nom yoki parol noto‘g‘ri. Paroldagi katta-kichik harflar va bo‘sh joylarni tekshiring. Parol esdan chiqqan bo‘lsa, o‘qituvchiga murojaat qiling.',
  wrong_current:'Joriy parol noto‘g‘ri. Harflar va bo‘sh joylarni tekshiring.',
  name_taken:'Bu nom band. Mavjud hisobingizga kiring yoki boshqa nom tanlang.',
  temp_expired:'Vaqtinchalik parolning muddati tugagan. O‘qituvchidan yangi parol oling.',
  change_required:'Davom etish uchun vaqtinchalik parolni almashtiring.',
  rate_limit:'Urinishlar chegarasiga yetdingiz. 10 daqiqadan keyin qayta urining.',
  student_session:'Seans tugagan yoki parol o‘zgargan. Qayta tizimga kiring.',
  teacher_session:'O‘qituvchi seansi tugagan. Qayta kiring.',
  ambiguous_id:'Hisob nomiga bir nechta yozuv mos keldi. O‘qituvchiga murojaat qiling.',
  account_missing:'O‘quvchi hisobi topilmadi. Qidiruvni yangilang.',
  missing_progress:'Hisobning natijalar qatori topilmadi. O‘qituvchi jadvalni tekshirishi kerak.',
  orphan_progress:'Bu nom uchun natijalar mavjud. Hisobni tiklash uchun o‘qituvchiga murojaat qiling.',
  sheet_setup:'Hisoblar jadvali sozlamalarini o‘qituvchi tekshirishi kerak.',
  account_busy:'Hisob hozir boshqa qurilmada yangilanmoqda. Birozdan so‘ng qayta urining.',
  backend_config:'Hisoblar xizmati sozlanmagan. O‘qituvchi sayt sozlamalarini tekshirishi kerak.',
  upgrading:'Hisoblar xizmati yangilanmoqda. Qoralamangizni saqlang va birozdan so‘ng qayta urining.',
  record_changed:'Jadval yozuvi o‘zgardi. Qayta urining.',
  invalid_progress:'Hisob natijalarini o‘qib bo‘lmadi. O‘qituvchi jadvalni tekshirishi kerak.',
  activity_unavailable:'Faollik statistikasi hali yoqilmagan.',
  activity_disabled:'Faollik statistikasi o‘chirilgan.',
  activity_budget:'Bu oy uchun faollik statistikasi limiti tugadi.'
};
async function googleOperation(op,data){
  const endpoint=process.env.GAS_URL;
  if(!/^https:\/\/script\.google\.com\/(?:macros|a\/macros\/[a-z0-9.-]+)\/s\/[a-zA-Z0-9_-]+\/exec$/.test(endpoint||''))
    fail(503,messages.backend_config,'backend_config');
  const secret=key('GAS_SECRET');
  let result;
  try{result=await fetch(endpoint,{method:'POST',body:JSON.stringify({...data,op:'wb2:'+op,secret,staging:process.env.WORKBENCH_STAGING_ID}),signal:AbortSignal.timeout(20000)});}
  catch(e){fail(503,'Hisoblar xizmati bilan aloqa uzildi. Birozdan so‘ng qayta urining.',e.name==='TimeoutError'?'upstream_timeout':'upstream_network');}
  if(result.status===429)fail(503,'Google Sheets hozir band. Birozdan so‘ng qayta urining.','upstream_throttled');
  if(!result.ok)fail(503,'Google Sheets xizmati hozir javob bermayapti. Birozdan so‘ng qayta urining.','upstream_http');
  let answer;
  try{answer=await result.json();}catch{fail(503,'Hisoblar xizmatining javobi yaroqsiz. O‘qituvchiga murojaat qiling.','upstream_format');}
  return answer;
}
export async function sheets(op,data){
  const provider=process.env.WORKBENCH_STORAGE||'google';
  if(!['google','postgres'].includes(provider))fail(503,messages.backend_config,'backend_config');
  const answer=provider==='postgres'?await (await import('./postgres.mjs')).postgresOperation(op,data,proofKey()):await googleOperation(op,data);
  if(!answer || typeof answer!=='object' || Array.isArray(answer))fail(503,'Hisoblar xizmatining javobi yaroqsiz.','upstream_format');
  if(answer.protocol!==2 && answer.reason!=='backend_config')fail(503,messages.upgrading,'upgrading');
  if(op!=='stagingInfo')delete answer.protocol;
  if(answer.error){
    const reason=Object.hasOwn(messages,answer.reason)?answer.reason:'storage_unavailable';
    const generic={401:messages.student_session,409:'Natijalar boshqa qurilmada yangilangan.',429:messages.rate_limit};
    fail([400,401,403,404,409,429].includes(answer.error) && !(answer.error===403 && reason!=='change_required')?answer.error:503,
      messages[reason]||generic[answer.error]||'Google Sheets xizmatiga ulanib bo‘lmadi. Birozdan so‘ng qayta urining.',reason);
  }
  if((['teacherReset','teacherOpen','teacherStatus'].includes(op) && !Number.isSafeInteger(answer.until)) ||
    (['read','sessionRead','authFinish','create'].includes(op) && !answer.state && answer.mustChangePassword!==true))
    fail(503,'Hisoblar xizmatining versiyasini o‘qituvchi tekshirishi kerak.','upstream_format');
  if(['teacherReset','teacherOpen','teacherStatus'].includes(op))return {until:answer.until};
  if(op==='teacherEvents')return {events:answer.events.map(({at,reason,ref})=>({at,reason,ref}))};
  if(op==='teacherSearch')return {total:answer.total,accounts:answer.accounts.map(({user,ref,issues})=>({user,ref,issues}))};
  if(['read','sessionRead','authFinish','create','sessionInfo','save'].includes(op)){
    if(answer.mustChangePassword===true && ['authFinish','sessionRead','sessionInfo'].includes(op))return {mustChangePassword:true,...(answer.userId?{userId:answer.userId,sessionTag:answer.sessionTag}: {})};
    if(op==='sessionInfo')return {};
    if(!Number.isSafeInteger(answer.revision)||answer.revision<0||!Number.isFinite(answer.percentage)||
       answer.percentage<0||answer.percentage>1||!Number.isFinite(Date.parse(answer.lastUpdated)) ||
       (op!=='save' && ['code','done','answers'].some(k=>!answer.state?.[k]||typeof answer.state[k]!=='object'||Array.isArray(answer.state[k]))))
      fail(503,'Saqlash xizmati yaroqli tasdiq yubormadi. Qayta urining.','upstream_format');
    const fields=['overrides','displayName','userId','sessionTag','state','revision','percentage','lastUpdated','totalSteps','htmlTotal','htmlPercentage','htmlMarks'];
    const snapshot=Object.fromEntries(fields.filter(k=>Object.hasOwn(answer,k)).map(k=>[k,answer[k]]));
    return {...snapshot,syncedAt:new Date().toISOString()};
  }
  return answer;
}
function studentReply(user,tag,data){
  const payload=[user,tag,Math.floor(Date.now()/1000)+week].join('.');
  return reply({user,...data},200,payload+'.'+mac(payload));
}
function source(context){return mac('ip:'+String(context?.ip||'unknown'));}
export async function identify(b,context){
  const user=normalized(b.username),register=b.action==='register';
  if(register?!newName.test(user):!nameOK(user))fail(400,register?
    'Nom 3–32 belgidan iborat bo‘lsin. Lotin harfi bilan boshlang. Harf, raqam yoki pastki chiziq ishlating.':
    'Foydalanuvchi nomini tekshiring. Nom ichida bo‘sh joy bo‘lmasin.');
  if(register)newPassword(b.password,b.confirmation);
  else if(typeof b.password!=='string'||!b.password.length||b.password.length>128)fail(400,'Parolni to‘liq kiriting (ko‘pi bilan 128 belgi).');
  const ip=source(context),start=await sheets('authStart',{user,ip,registering:register});
  if((!register && !/^[0-9a-f]{32}$/.test(start.salt))||!Number.isSafeInteger(start.window))throw Error('backend_version');
  const hash=await encode(b.password,register?undefined:start.salt),tag=proof(hash);
  const fields={user,ip,window:start.window};
  const snapshot=register?await sheets('create',{...fields,hash,summary:progress.validate(progress.empty())}):
    await sheets('authFinish',{...fields,fingerprint:tag});
  const {userId=user,sessionTag=tag,...data}=snapshot;
  return studentReply(userId,sessionTag,data);
}
export async function changePassword(b,user,tag,context){
  if(b.expectedUser!==user)fail(401,messages.student_session);
  if(typeof b.currentPassword!=='string'||!b.currentPassword.length||b.currentPassword.length>128)fail(400,'Joriy parolni kiriting.');
  newPassword(b.newPassword,b.confirmation);
  if(b.currentPassword===b.newPassword)fail(400,'Yangi parol joriy paroldan farq qilishi kerak.');
  const ip=source(context),{salt,window}=await sheets('authStart',{user,ip,internal:true});
  if(!/^[0-9a-f]{32}$/.test(salt)||!Number.isSafeInteger(window))throw Error('backend_version');
  const candidate=proof(await encode(b.currentPassword,salt));
  const hash=await encode(b.newPassword);
  const changed=await sheets('changePassword',{user,ip,window,fingerprint:tag,proof:candidate,hash});
  return studentReply(user,changed.sessionTag||proof(hash),{});
}
function teacherConfig(){
  if(process.env.ADMIN_PASSWORD_HASH || process.env.ADMIN_USERNAME){
    const hash=process.env.ADMIN_PASSWORD_HASH||'',name=normalized(process.env.ADMIN_USERNAME);
    if(!newName.test(name)||!/^scrypt\$32768\$8\$3\$[0-9a-f]{32}\$[0-9a-f]{128}$/.test(hash))fail(503,messages.backend_config);
    return digest(name+':'+hash);
  }
  const value=process.env.TEACHER_KEY_SHA256;
  if(!/^[0-9a-f]{64}$/.test(value||''))fail(503,'O‘qituvchi kirish kaliti sozlanmagan.','teacher_configuration');
  return value;
}
const teacherSignature=(payload,config)=>mac('teacher:'+config+':'+payload);
function strongTeacherPassword(value){
  return typeof value==='string' && value.length>=14 && value.length<=128 && /[a-zA-Z]/.test(value) && /[^a-zA-Z]/.test(value);
}
export async function teacher(req,b,context){
  const config=teacherConfig();
  if(b.action==='teacherLogin'){
    const ip=source(context),start=await sheets('teacherStart',{ip}),{window}=start;
    const named=!!process.env.ADMIN_PASSWORD_HASH;
    if(named && start.dashboardVersion!==1)fail(503,messages.upgrading,'upgrading');
    const verifier=start.verifier||process.env.ADMIN_PASSWORD_HASH;
    const valid=named && typeof b.password==='string' && b.password.length<=128 &&
      (process.env.WORKBENCH_STAGING_ID || strongTeacherPassword(b.password)) &&
      equal(await encode(b.password,verifier.split('$')[4]),verifier) && normalized(b.username)===normalized(process.env.ADMIN_USERNAME);
    if(named?!valid:(typeof b.accessKey!=='string'||!/^[-_A-Za-z0-9]{43}$/.test(b.accessKey)||!equal(digest(b.accessKey),config))){
      await sheets('teacherDenied',{});
      fail(401,'O‘qituvchi nomi yoki paroli noto‘g‘ri.','teacher_denied');
    }
    const payload=randomBytes(32).toString('base64url')+'.'+(Math.floor(Date.now()/1000)+quarterHour);
    const token=payload+'.'+teacherSignature(payload,config);
    const session=await sheets('teacherOpen',{teacherTag:digest(token),ip,window,version:start.version,named,actor:named?normalized(process.env.ADMIN_USERNAME):'o‘qituvchi'});
    return reply(session,200,token,teacherCookie);
  }
  const token=readCookie(req,teacherCookie),[id,exp,sig]=token.split('.');
  if(token.split('.').length!==3 || !/^[A-Za-z0-9_-]{43}$/.test(id) || !(Number(exp)>Date.now()/1000) ||
    !equal(sig,teacherSignature(id+'.'+exp,config)))fail(401,messages.teacher_session,'teacher_session');
  const auth={teacherTag:digest(token)};
  if(b.action==='teacherLogout'){await sheets('teacherLogout',auth);return reply({},200,'',teacherCookie);}
  if(b.action==='teacherStatus'||b.action==='teacherEvents')return reply(await sheets(b.action,auth));
  const legacyActions=['teacherSearch','teacherReset'];
  if(!process.env.ADMIN_PASSWORD_HASH && !legacyActions.includes(b.action))
    fail(503,'Kabinet uchun foydalanuvchi nomi va parolni sozlang.','teacher_configuration');
  const activity=['teacherActivityLive','teacherActivityStudent','teacherActivityInterval','teacherActivitySettings'];
  if(process.env.WORKBENCH_RECOVERY_ONLY==='1' && !['teacherSearch','teacherList','teacherDetail','teacherLeaderboard',...activity].includes(b.action))fail(503,messages.upgrading,'upgrading');
  if(b.action==='teacherPassword'){
    if(!process.env.ADMIN_PASSWORD_HASH || !strongTeacherPassword(b.password) || b.password===b.currentPassword)
      fail(400,'Yangi parol kamida 14 belgidan iborat bo‘lsin. Harf hamda raqam yoki boshqa belgi ishlating.');
    const {verifier,version}=await sheets('teacherCredential',auth);
    const current=verifier||process.env.ADMIN_PASSWORD_HASH;
    if(typeof b.currentPassword!=='string'||b.currentPassword.length>128||!equal(current,await encode(b.currentPassword,current.split('$')[4])))fail(400,messages.wrong_current);
    await sheets('teacherRotate',{...auth,version,hash:await encode(b.password)});
    return reply({},200,'',teacherCookie);
  }
  if(b.action==='teacherList')return reply(await sheets('teacherList',auth));
  if(b.action==='teacherLeaderboard'){
    if(process.env.WORKBENCH_STORAGE!=='postgres')fail(404,messages.activity_unavailable,'activity_unavailable');
    if(Object.keys(b).sort().join(',')!=='action,period'||!PERIODS.includes(b.period))fail(400,'Davrni tanlang.');
    return reply(await sheets('teacherLeaderboard',{...auth,period:b.period}));
  }
  // Activity analytics: read-only, teacher session required (checked above and again in storage).
  if(activity.includes(b.action)){
    if(process.env.WORKBENCH_STORAGE!=='postgres')fail(404,messages.activity_unavailable,'activity_unavailable');
    // WORKBENCH_ACTIVITY=off is the deploy-level stop: student reports are refused without a database call.
    if(b.action==='teacherActivityLive')return reply({...await sheets(b.action,auth),serverOff:process.env.WORKBENCH_ACTIVITY==='off'});
    if(b.action==='teacherActivitySettings'){
      if(Object.keys(b).sort().join(',')!=='action,enabled'||typeof b.enabled!=='boolean')fail(400,'Sozlama yaroqsiz.');
      return reply(await sheets(b.action,{...auth,enabled:b.enabled}));
    }
    if(b.action==='teacherActivityStudent'){
      const user=normalized(b.username),{from,to,yearFrom}=b;
      if(!nameOK(user)||![from,to,yearFrom].every(validDate)||from>to||yearFrom>to||Date.parse(to)-Math.min(Date.parse(from),Date.parse(yearFrom))>3700*86400000)
        fail(400,'Sanalar oralig‘ini tekshiring.');
      return reply(await sheets(b.action,{...auth,user,from,to,yearFrom}));
    }
    const from=typeof b.from==='string'?Date.parse(b.from):NaN,to=typeof b.to==='string'?Date.parse(b.to):NaN;
    if(!Number.isFinite(from)||!Number.isFinite(to)||from%SLOT||to%SLOT||to<=from||to-from>7*86400000)
      fail(400,'Vaqt oralig‘ini tekshiring (5 daqiqalik qadam, ko‘pi bilan 7 kun).');
    return reply(await sheets(b.action,{...auth,from:new Date(from).toISOString(),to:new Date(to).toISOString()}));
  }
  if(['teacherDetail','teacherRename','teacherRevoke','teacherEdit','teacherUndo','teacherWeekly'].includes(b.action)){
    const user=normalized(b.username);
    if(!nameOK(user))fail(400,'O‘quvchini tanlang.');
    if(b.action==='teacherRename'){
      const name=normalized(b.name);
      if(!newName.test(name))fail(400,'Yangi nom 3–32 belgidan iborat bo‘lsin va harf bilan boshlansin.');
      return reply(await sheets(b.action,{...auth,user,name}));
    }
    if(b.action==='teacherWeekly'){
      if(!Number.isSafeInteger(b.correct)||!Number.isSafeInteger(b.incorrect)||b.correct<0||b.incorrect<0||
        typeof b.attemptId!=='string'||!Number.isSafeInteger(b.version))fail(400,'Natijani tekshiring.');
      return reply(await sheets(b.action,{...auth,user,attemptId:b.attemptId,correct:b.correct,incorrect:b.incorrect,version:b.version}));
    }
    if(b.action==='teacherRevoke')return reply(await sheets(b.action,{...auth,user,nonce:randomBytes(16).toString('hex')}));
    const detail=await sheets(b.action==='teacherDetail'?'teacherDetail':'teacherSnapshot',{...auth,user});
    if(b.action==='teacherDetail')return reply(detail);
    if(b.revision!==detail.revision)fail(409,messages.record_changed);
    // The undo record is a stack of previous overlay values (older releases stored a single entry).
    const edits=b.action==='teacherUndo'?progress.undoStack(detail.undo).at(-1):b.edits;
    if(!edits||typeof edits!=='object'||Array.isArray(edits)||!Object.keys(edits).length)fail(400,'O‘zgartirishni tanlang.');
    const postgres=process.env.WORKBENCH_STORAGE==='postgres';
    const overrides={...detail.overrides};
    for(const [id,value] of Object.entries(edits)){
      const step=progress.steps.get(id);
      const answers=step?.questions&&Array.isArray(value)&&value.length===step.questions.length&&value.every((a,i)=>a===null||Number.isInteger(a)&&a>=0&&a<step.questions[i].options.length);
      // A boolean on a quiz is a teacher award or withdrawal; it never writes student answers.
      // Only the PostgreSQL backend stores and summarizes quiz awards.
      if(!step || !(value===null || answers || typeof value==='boolean'&&(!step.questions||postgres)))fail(400,'Tuzatish qiymati yaroqsiz.');
      if(value===null)delete overrides[id];else overrides[id]=value;
    }
    const state=progress.applyOverrides(detail.original,overrides);
    const summary=progress.validate(state,overrides);
    return reply(await sheets('teacherCommit',{...auth,user,revision:b.revision,edits,summary,quizDone:state.done,undo:b.action==='teacherUndo'}));
  }
  if(b.action==='teacherSearch'){
    const query=normalized(b.query),offset=b.offset??0;
    if(!query.length||query.length>32||!Number.isSafeInteger(offset)||offset<0)fail(400,'Qidirish uchun nomning kamida bir belgisini kiriting.');
    return reply(await sheets('teacherSearch',{...auth,query,offset}));
  }
  if(b.action==='teacherReset'){
    if(process.env.WORKBENCH_RECOVERY_ONLY==='1')fail(503,messages.upgrading,'upgrading');
    const user=normalized(b.username);
    if(!nameOK(user))fail(400,'O‘quvchini qidiruv natijalaridan tanlang.');
    if(!['auto','manual','permanent'].includes(b.mode))fail(400,'Vaqtinchalik parol usulini tanlang.');
    const password=b.mode==='auto'?randomBytes(18).toString('base64url'):b.password;
    newPassword(password,b.mode==='auto'?password:b.confirmation);
    const {until}=await sheets('teacherReset',{...auth,user,permanent:b.mode==='permanent',hash:await encode(password)});
    return reply(b.mode==='auto'?{until,temporaryPassword:password}:{until});
  }
  fail(400,'Amal topilmadi.');
}
