import assert from 'node:assert/strict';
import {randomBytes,scryptSync} from 'node:crypto';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {startPreview} from './preview.mjs';

const stagingOrigin='https://css-workbench-staging-a5859462c5.netlify.app';
const secret=()=>randomBytes(20).toString('hex');
const {chromium}=createRequire(import.meta.url)('playwright-core');

export async function rehearseDashboard(hosted=false){
  let origin,stop=()=>{},teacherName,teacherPassword;
  const marker=process.env.WORKBENCH_STAGING_ID;
  assert.match(marker,/^[a-f0-9]{32}$/);
  if(hosted){
    assert.equal(process.env.STAGING_ORIGIN,stagingOrigin);
    origin=stagingOrigin;
    teacherName=process.env.STAGING_TEACHER_NAME;
    teacherPassword=process.env.STAGING_TEACHER_PASSWORD;
    assert.ok(teacherName&&teacherPassword,'Missing private staging teacher credentials');
  }else{
    assert.equal(process.env.WORKBENCH_STORAGE,'postgres');
    assert.equal(new URL(process.env.WORKBENCH_DATABASE_URL).hostname,'127.0.0.1');
    const preview=await startPreview();origin=preview.origin;stop=preview.close;
    teacherName='teacher';teacherPassword=secret();
    const salt=secret().slice(0,32);
    process.env.ADMIN_USERNAME=teacherName;
    process.env.ADMIN_PASSWORD_HASH=['scrypt',32768,8,3,salt,scryptSync(teacherPassword,salt,64,{N:32768,r:8,p:3,maxmem:67108864}).toString('hex')].join('$');
  }
  let browser;
  try{
    const api=origin+'/api/workbench';
    const pin=await fetch(api,{method:'POST',redirect:'error',headers:{origin,'content-type':'application/json','x-workbench-staging':marker},body:JSON.stringify({action:'stagingInfo'})});
    assert.equal(pin.status,200);
    assert.deepEqual(await pin.json(),{staging:marker,storage:'postgres',protocol:2});
    browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
    async function device(){
      const context=await browser.newContext({serviceWorkers:'block'});
      await context.route('**/*',route=>{
        const url=new URL(route.request().url());
        if(url.origin!==origin)return route.abort();
        if(url.href===api)return route.continue({headers:{...route.request().headers(),'x-workbench-staging':marker}});
        return route.continue();
      });
      return context.newPage();
    }
    const student=await device(),teacher=await device(),second=await device();
    const id='qa_'+secret().slice(0,14),alias=id+'_new',password=secret(),changed=secret();
    const key='borders/border-style',draft='/* '+id+' first device */',edited=draft+' /* device two */';
    async function credentials(page,name,pass,register=false){
      await page.fill('#username',name);await page.fill('#password',pass);
      if(register)await page.fill('#confirmation',pass);
      await page.click('#submitAuth');
    }
    async function read(page){
      return page.evaluate(async expectedUser=>{
        const res=await fetch('/api/workbench',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'getProgress',expectedUser})});
        if(!res.ok)throw Error('getProgress HTTP '+res.status);
        return res.json();
      },id);
    }
    async function mutate(button){
      const result=teacher.waitForResponse(r=>r.url()===api&&r.request().postDataJSON().action==='teacherDetail');
      await button.click();assert.equal((await result).status(),200);
      await teacher.waitForFunction(()=>!document.body.inert);
    }
    await student.goto(origin);await student.click('#switchAuth');await credentials(student,id,password,true);
    await student.waitForSelector('#home');await student.evaluate(()=>location.hash='borders-1');
    async function save(page,value){
      await page.fill('#ta',value);await page.click('#manualSync');
      await page.waitForFunction(()=>document.querySelector('#sync').textContent==='Barcha o‘zgarishlar saqlandi'&&document.querySelector('#pending').hidden);
      assert.equal((await read(page)).state.code[key],value);
    }
    await save(student,draft);
    await teacher.goto(origin+(process.env.WB_ADMIN_PATH||'/admin.html'));await teacher.fill('#teacherName',teacherName);await teacher.fill('#teacherPass',teacherPassword);
    await teacher.evaluate(()=>document.querySelector('[data-go="oquvchilar"]')?.click());   // /v2/ dashboard section; no-op on the classic page
    await teacher.click('#teacherLogin button');await teacher.fill('#query',id);
    const card=teacher.locator('#cards button').filter({hasText:id});
    assert.equal(await card.locator('strong').innerText(),id);assert.equal(await card.locator('progress').count(),2);
    await card.click();await teacher.waitForSelector('#recovery');
    teacher.on('dialog',dialog=>dialog.accept());
    const baseline=await read(student);
    await mutate(teacher.locator('#bulk button').filter({hasText:'HTML kursini 100% yakunlash'}));
    const bulk=await read(student);
    assert.ok(Object.keys(bulk.overrides).filter(k=>k.startsWith('html-')&&bulk.state.done[k]).length>1);
    await mutate(teacher.locator('#undo'));
    const undone=await read(student);assert.deepEqual(undone.state,baseline.state);assert.deepEqual(undone.overrides,baseline.overrides);
    await teacher.locator('#topics details').first().locator('summary').first().click();
    await mutate(teacher.locator('#topics .exercise').first().getByRole('button',{name:'Bajarildi',exact:true}));
    const award=await read(student);assert.equal(Object.keys(award.overrides).length,1);
    await teacher.fill('#alias',alias);await mutate(teacher.locator('#rename'));
    assert.equal(await teacher.locator('#student').innerText(),alias);
    await teacher.click('#resetForm button');await teacher.waitForSelector('#receipt');
    const temporary=await teacher.locator('#issued').innerText();assert.ok(temporary.length>=20);
    await second.goto(origin);await credentials(second,alias,temporary);await second.waitForSelector('#passwordDialog[open]');
    await second.fill('#currentPassword',temporary);await second.fill('#newPassword',changed);await second.fill('#changeConfirm',changed);
    await second.click('#changeForm button[type=submit]');await second.waitForSelector('#home');
    await second.evaluate(()=>location.hash='borders-1');await second.waitForSelector('#ta');
    assert.equal(await second.inputValue('#ta'),draft);assert.deepEqual((await read(second)).overrides,award.overrides);
    await save(second,edited);
    await student.reload();await student.waitForSelector('#credentials:not([inert])');
    await credentials(student,alias,changed);await student.waitForSelector('#ta');
    assert.equal(await student.inputValue('#ta'),edited);assert.equal(await student.evaluate(()=>weeklyUser()),id);
    assert.deepEqual((await read(student)).state,(await read(second)).state);
    console.log(JSON.stringify({environment:hosted?'hosted-staging':'local-postgresql',cards:true,rename:true,reset:true,individual:true,bulk:true,undo:true,twoIndependentStudentBrowsers:true,permanentIdPreserved:true,courseworkReadback:true}));
  }finally{await browser?.close();stop();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await rehearseDashboard(true);
