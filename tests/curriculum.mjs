import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {startPreview} from './preview.mjs';
import topics from '../public/curriculum.js';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const preview=await startPreview();
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
const page=await browser.newPage({viewport:{width:1440,height:900}});
const refs=JSON.parse(await fs.readFile(new URL('reference-solutions.json',import.meta.url)));
const records=topics.flatMap(t=>t.sections.flatMap(s=>s.steps.map(e=>({topic:t.id,...e}))));
assert.equal(records.length,183);
const questions=records.flatMap(x=>x.questions||[]);
assert.equal(questions.length,151);
const fresh=records.filter(s=>!['borders','margins'].includes(s.topic));
assert.equal(fresh.filter(s=>s.kind==='debug').length,28);
assert.equal(records.filter(s=>['backgrounds','text-formatting','text-shadow'].includes(s.topic)&&!s.questions).length,45);
assert.equal(records.filter(s=>['backgrounds','text-formatting','text-shadow'].includes(s.topic)).flatMap(s=>s.questions||[]).length,30);
assert.ok(fresh.flatMap(s=>s.questions||[]).every(q=>new Set(q.options).size===4 && q.options[q.answer] && q.why));
assert.equal(new Set(records.map(s=>s.topic+'/'+s.id)).size,183);
try{
  await page.route('https://fonts.**',r=>r.abort());
  await page.route(preview.origin+'/',async r=>{
    const response=await r.fetch();
    await r.fulfill({response,body:(await response.text()).replace('account.start();','window.checkFixture=runTests; account.start();')});
  });
  await page.goto(preview.origin);await page.click('#switchAuth');
  await page.fill('#username','curriculum');await page.fill('#password','school-pass');await page.fill('#confirmation','school-pass');
  await page.click('#submitAuth');await page.waitForSelector('#home');
  const failures=await page.evaluate(refs=>{
    const failures=[];
    for(const t of TOPICS)for(const s of t.steps){
      if(s.questions)continue;
      const key=t.id+'/'+s.id, pass=css=>checkFixture(s,css).every(r=>r.ok);
      if(pass(s.css))failures.push(key+' starter passes');
      if(!pass(refs[key].replace(/;\s*}/g,' }')))failures.push(key+' optional final semicolon rejected');
    }
    for(const [key,css,expected] of [
      ['colors/repair-palette','.note{border:3px solid #448866;color:#204060}.unused{color:rgb(32 64 96)}',false],
      ['colors/repair-palette','.note{border:3px solid #448866;color:rgb(32 64 96)}',true],
      ['selectors/group','h2,small{color:red}h2{color:navy}small{color:navy}',false],
      ['selectors/menu-links','a{color:green}',false],
      ['width/fractions','.half{width:100px}.three{width:150px}',false],
      ['outline-topic/keyboard-ring','.field,.send{outline:3px solid navy;outline-offset:3px}',false],
      ['syntax/first-rule','h1 {color:rgb(0 0 255)}',true],
      ['backgrounds/paper-texture','.letter{background-image:url(/bg/paper.svg)}',true],
      ['backgrounds/paper-texture','.letter{background-image:url("bg/tree.svg")}',false],
      ['backgrounds/corner-tree','.note{background:url(bg/tree.svg) no-repeat 100% 0}',true],
      ['backgrounds/corner-tree','.note{background-image:url(bg/tree.svg);background-repeat:no-repeat;background-position:left top}',false],
      ['backgrounds/shorthand','.tip{background-color:#fffbe6;background-image:url(bg/tree.svg);background-repeat:no-repeat;background-position:right top}',false],
      ['text-formatting/line-height','.article{line-height:28.8px}',true],
      ['text-formatting/line-height','.article{line-height:2}',false],
      ['text-shadow/colored','.title{text-shadow:red 2px 2px}',true],
      ['text-shadow/colored','.title{text-shadow:2px 3px red}',false],
      ['text-shadow/double-glow','.party{text-shadow:0 0 5px #0000ff,0 0 3px #ff0000}',false],
      ['text-shadow/no-shadow','.panel{text-shadow:none}.price{text-shadow:none}',false],
    ]){
      const [id,step]=key.split('/'),s=TOPICS.find(t=>t.id===id).steps.find(s=>s.id===step);
      if(!s || checkFixture(s,css).every(r=>r.ok)!==expected)failures.push(key+' control');
    }
    return failures;
  },refs);
  if(failures.length)console.log('Validation controls',failures);
  for(const height of [520,720,1000]){
    await page.setViewportSize({width:900,height});
    const tested=await page.evaluate(ref=>{
      const step=TOPICS.find(t=>t.id==='height').steps.find(s=>s.id==='screen-panel');
      return [ref,'.reader{height:120px;overflow:auto}'].map(css=>checkFixture(step,css).every(r=>r.ok));
    },refs['height/screen-panel']);
    assert.deepEqual(tested,[true,false]);
  }
  await page.setViewportSize({width:1440,height:900});
  const lessons=await page.evaluate(()=>TOPICS.filter(t=>!['margins','borders'].includes(t.id)).flatMap(t=>t.steps.flatMap((s,i)=>s.questions?[]:[{topic:t.id,hash:t.id+'-'+(i+1),id:s.id,key:t.id+'/'+s.id}])));
  const review='review/curriculum';
  await fs.mkdir(review,{recursive:true});
  for(const lesson of lessons){
    await page.evaluate(hash=>location.hash=hash,lesson.hash);
    await page.waitForFunction(id=>document.querySelector('.lesson-title').textContent===id,records.find(s=>s.topic===lesson.topic && s.id===lesson.id).title);
    await page.fill('#ta',refs[lesson.key]);
    await page.press('#ta','Control+Enter');
    assert.equal(await page.locator('#status').getAttribute('data-s'),'pass',lesson.key);
    await page.waitForTimeout(160);
    const host=page.locator('#hostYou');
    await host.evaluate(e=>{
      Object.assign(e.style,{position:'fixed',inset:'0 auto auto 0',width:'440px',height:'650px',zIndex:2000});
      const stage=e.shadowRoot.querySelector('.stage');
      const end=Math.max(...Array.from(stage.querySelectorAll('.workshop, .workshop *'),el=>el.getBoundingClientRect().bottom));
      e.style.height=Math.ceil(Math.min(650,Math.max(110,end+32)))+'px';
    });
    if(lesson.id==='keyboard-ring'){
      await host.locator('input').focus();await page.keyboard.press('Tab');
      assert.equal(await host.locator('button').evaluate(e=>getComputedStyle(e).outlineColor),'rgb(0, 0, 128)');
    }
    await host.screenshot({path:'public/goals/'+lesson.topic+'-'+lesson.id+'.png'});
    await host.evaluate(e=>e.removeAttribute('style'));
    if(lesson===lessons.filter(s=>s.topic===lesson.topic).at(-1)){
      if(lesson.topic==='box-model'){
        await page.click('#boxExplorer summary');
        await page.locator('.box-result').scrollIntoViewIfNeeded();
        const read=()=>page.locator('.box-result').textContent();
        const before=await read();await page.selectOption('#boxExplorer select','border-box');assert.notEqual(await read(),before);
        await page.locator('#boxExplorer input[name=padding]').press('ArrowRight');
        assert.equal(await page.locator('#boxExplorer input[name=padding]+output').textContent(),'9px');
      }
      await page.screenshot({path:review+'/'+lesson.topic+'.png'});
    }
  }
  assert.deepEqual(failures,[]);
  console.log('All reference alternatives, starters, focused keyboard navigation, 119 goal images and eight review captures verified.');
}finally{await browser.close();preview.close();}

