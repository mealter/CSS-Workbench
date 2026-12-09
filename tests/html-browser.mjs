import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {startPreview} from './preview.mjs';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const preview=await startPreview();
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
const page=await browser.newPage({viewport:{width:1366,height:850}});
const refs=JSON.parse(await fs.readFile('tests/html-reference-solutions.json','utf8'));
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await fs.mkdir('review/html',{recursive:true});
try{
  await page.route('https://fonts.**',r=>r.abort());await page.goto(preview.origin);
  await page.click('#switchAuth');await page.fill('#username','htmlstudent');await page.fill('#password','school-pass');await page.fill('#confirmation','school-pass');await page.click('#submitAuth');
  await page.waitForSelector('#home');await page.screenshot({path:'review/html/home.png',fullPage:true});
  await page.locator('#home').evaluate(e=>{e.scrollTop=e.scrollHeight;});
  await page.screenshot({path:'review/html/home-bottom.png'});
  await page.locator('#home').evaluate(e=>{e.scrollTop=0;});
  await page.locator('a[href="#course/html"]').click();await page.waitForSelector('#courseView:not([hidden])');
  assert.equal(await page.locator('#courseView [data-overview]').count(),10);
  await page.screenshot({path:'review/html/course.png',fullPage:true});
  const topics=await page.evaluate(()=>htmlTopics.map(t=>({id:t.id,steps:t.steps.map((s,i)=>({id:s.id,title:s.title,path:t.id+'-'+(i+1),quiz:s.questions?.map(q=>q.answer)}))})));
  assert.equal(topics.length,10);assert.equal(topics.flatMap(t=>t.steps).filter(s=>!s.quiz).length,66);
  const failures=[];
  for(const topic of topics){
    let captured=false;
    for(const step of topic.steps){
      await page.evaluate(path=>location.hash=path,step.path);
      if(step.quiz){
        await page.waitForSelector('#quiz:not([hidden])');
        await page.evaluate(answers=>{answers.forEach((a,i)=>document.querySelector('input[name=q'+i+'][value="'+a+'"]').click());document.querySelector('#qBtn').click();},step.quiz);
        if(await page.locator('#qBtn').getAttribute('data-mode')!=='next')failures.push(step.path);
        continue;
      }
      await page.waitForFunction(title=>document.querySelector('.lesson-title')?.textContent===title,step.title);
      await page.fill('#ta',refs[topic.id+'/'+step.id]);await page.press('#ta','Control+Enter');
      if(await page.locator('#status').getAttribute('data-s')!=='pass')failures.push(step.path);
      await page.waitForTimeout(150);
      const frame=page.locator('#htmlYou');
      await frame.evaluate(e=>Object.assign(e.style,{position:'fixed',inset:'0 auto auto 0',width:'440px',height:'260px',zIndex:'2000'}));
      const body=await (await frame.elementHandle()).contentFrame();
      const height=await body.locator('body').evaluate(el=>Math.max(120,Math.ceil(el.getBoundingClientRect().height+48)));
      await frame.evaluate((e,h)=>{e.style.height=h+'px';},height);
      await frame.screenshot({path:'public/goals/'+topic.id+'-'+step.id+'.png'});
      await frame.evaluate(e=>e.removeAttribute('style'));
      if(!captured){await page.screenshot({path:'review/html/'+topic.id+'.png'});captured=true;}
    }
  }
  assert.deepEqual(failures,[]);
  await page.waitForFunction(()=>document.querySelector('#sync').textContent==='Barcha o‘zgarishlar saqlandi');
  assert.match(await page.textContent('#percent'),/CSS: 0% · HTML: 100%/);
  const row=preview.f.tabs.Progress.rows[1],headers=preview.f.tabs.Progress.rows[0];
  assert.equal(row[3],0);assert.equal(row[headers.indexOf('HTML Completion (%)')],100);
  await page.evaluate(()=>location.hash='html-document-2');await page.waitForSelector('#htmlTitlePreview');
  await page.waitForFunction(()=>document.querySelector('#htmlTitlePreview')?.textContent.includes('Maktab kutubxonasi'));
  await page.screenshot({path:'review/html/browser-title.png'});
  assert.equal(await page.locator('#htmlYou').getAttribute('sandbox'),'');
  assert.equal(await page.locator('#htmlYou').evaluate(e=>e.contentDocument),null);
  await page.click('#tabCss');assert.equal(await page.locator('#htmlView').isVisible(),true);
  await page.click('#tabHtml');assert.equal(await page.locator('#ta').isVisible(),true);
  await page.fill('#ta','<div></div>');await page.locator('#ta').evaluate(e=>e.setSelectionRange(5,5));
  await page.press('#ta','Enter');assert.match(await page.inputValue('#ta'),/<div>\n  \n<\/div>/);
  await page.press('#ta','Control+z');assert.equal(await page.inputValue('#ta'),'<div></div>');
  await page.press('#ta','Control+y');assert.match(await page.inputValue('#ta'),/<div>\n  \n<\/div>/);
  const beforeTab=await page.inputValue('#ta');await page.press('#ta','Tab');assert.equal((await page.inputValue('#ta')).length,beforeTab.length+2);
  await page.press('#ta','Control+z');assert.equal(await page.inputValue('#ta'),beforeTab);
  await page.press('#ta','Control+a');assert.ok(await page.evaluate(()=>document.querySelector('#ta').selectionEnd>document.querySelector('#ta').selectionStart));
  await page.fill('#ta',refs['html-document/tab-title']);await page.press('#ta','Control+Enter');
  await page.waitForFunction(()=>document.querySelector('#sync').textContent==='Barcha o‘zgarishlar saqlandi');
  const other=await browser.newContext(),otherPage=await other.newPage();
  await otherPage.route('https://fonts.**',r=>r.abort());await otherPage.goto(preview.origin);
  await otherPage.fill('#username','htmlstudent');await otherPage.fill('#password','school-pass');await otherPage.click('#submitAuth');await otherPage.waitForSelector('#home');
  await otherPage.evaluate(()=>location.hash='html-document-2');await otherPage.waitForSelector('#ta');
  assert.equal(await otherPage.inputValue('#ta'),refs['html-document/tab-title']);await other.close();
  await page.context().setOffline(true);await page.fill('#ta','<p>Qurilmadagi qoralama</p>');
  await page.context().setOffline(false);await page.reload();await page.waitForSelector('#ta');
  assert.equal(await page.inputValue('#ta'),'<p>Qurilmadagi qoralama</p>');
  await page.waitForFunction(()=>document.querySelector('#sync').textContent==='Barcha o‘zgarishlar saqlandi');
  await page.click('#resetBtn');await page.click('#resetBtn');assert.match(await page.inputValue('#ta'),/<head>\s*<\/head>/);
  await page.evaluate(()=>location.hash='borders-1');await page.waitForSelector('#ta');
  const cssRefs=JSON.parse(await fs.readFile('tests/reference-solutions.json','utf8'));
  await page.fill('#ta',cssRefs['borders/border-style']);await page.press('#ta','Control+Enter');
  await page.waitForFunction(()=>document.querySelector('#sync').textContent==='Barcha o‘zgarishlar saqlandi');
  assert.match(await page.textContent('#percent'),/CSS: 0\.5% · HTML: 100%/);
  await page.evaluate(()=>location.hash='html-intro-1');await page.waitForFunction(()=>document.querySelector('.lesson-title')?.textContent==='Birinchi salom');
  await page.click('#tabGoal');await page.waitForFunction(()=>document.querySelector('#hostGoal img')?.naturalWidth>0);
  await page.click('#tabYou');
  for(const theme of ['light','dark'])for(const width of [360,1366]){
    await page.setViewportSize({width,height:800});await page.emulateMedia({colorScheme:theme});
    if(width<760)await page.click('[role=tab][data-tab=code]');
    await page.locator('#ta').focus();await page.press('#ta','Control+a');
    assert.equal(await page.locator('#ta').evaluate(e=>e.selectionEnd-e.selectionStart===e.value.length),true);
    const selection=await page.locator('#ta').evaluate(e=>({background:getComputedStyle(e,'::selection').backgroundColor,color:getComputedStyle(e,'::selection').color}));
    assert.notEqual(selection.background,'rgba(0, 0, 0, 0)');assert.notEqual(selection.background,selection.color);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await page.screenshot({path:'review/html/layout-'+theme+'-'+width+'.png'});
  }
  assert.deepEqual(errors,[]);console.log('66 HTML exercises, 11 quizzes, 66 target images and separate progress passed.');
}finally{await browser.close();preview.close();}
