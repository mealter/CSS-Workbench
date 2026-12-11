// "Formatlash" in the /v2/ editor: formats only on request (button or Shift+Alt+F), loads the formatter lazily from
// the site itself, keeps native undo and the caret, never touches code it cannot parse, saves through the ordinary
// coursework path, and never reformats saved code on open or reload. Local stack, fresh synthetic accounts only.
//   WORKBENCH_LOCAL_TEST_URL=postgres://postgres@127.0.0.1:PORT/postgres NODE_PATH=... CHROME_PATH=... node tests/v2-format.mjs
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {randomBytes} from 'node:crypto';
import {startStack} from './v2-stack.mjs';
import {formatCode} from '../web2/integrated/format/format-core.mjs';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright-core');
const cssTopics=require('../public/curriculum.js'),htmlTopics=require('../public/html-topics.js');

const stack=await startStack();
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
const pass='synthetic-'+randomBytes(6).toString('hex');
let failed=0;
const errors=[];
const hashOf=(topics,key)=>{for(const t of topics){const i=t.sections.flatMap(s=>s.steps).findIndex(s=>t.id+'/'+s.id===key);if(i>=0)return t.id+'-'+(i+1);}throw new Error('no step '+key);};
const user='qa_fmt_'+randomBytes(3).toString('hex');
assert.equal((await stack.call({action:'register',username:user,password:pass,confirmation:pass},{ip:'10.31.0.1'})).status,200);
const serverCode=async key=>(await stack.sql('SELECT original FROM progress WHERE student=$1',[user])).rows[0]?.original?.code?.[key];
const until=async(f,ms=20000)=>{const end=Date.now()+ms;while(Date.now()<end){if(await f())return true;await new Promise(r=>setTimeout(r,200));}return false;};
const saved=p=>p.waitForFunction(()=>document.querySelector('#sync').textContent==='Barcha o‘zgarishlar saqlandi'&&document.querySelector('#pending').hidden,null,{timeout:20000});

const ctx=await browser.newContext({viewport:{width:1366,height:768},serviceWorkers:'block'});
const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
const requests=[];p.on('request',r=>requests.push(r.url()));
await p.goto(stack.origin+'/v2/');await p.fill('#username',user);await p.fill('#password',pass);await p.click('#submitAuth');
await p.waitForFunction(()=>!document.querySelector('#app').hidden);await saved(p);
const open=async hash=>{await p.evaluate(h=>{location.hash=h;},hash);await p.waitForSelector('#ta');await p.waitForTimeout(250);};
const codeTab=async()=>{if(await p.isHidden('#ta'))await p.click('[data-tab="code"]').catch(()=>{});};
const note=()=>p.textContent('#formatNote');

async function check(name,fn){
  const started=Date.now();
  try{const detail=await fn();console.log(JSON.stringify({check:name,result:'PASS',ms:Date.now()-started,...detail}));}
  catch(e){failed++;console.log(JSON.stringify({check:name,result:'FAIL',ms:Date.now()-started,error:e.message.split('\n')[0]}));}
}

const CSS_KEY='borders/border-style',CSS_MESSY='.box{padding:24px;background:#e6ecff;border-style:solid}\n';
await check('button formats CSS, loads the formatter lazily from this site, keeps the caret, saves through coursework',async()=>{
  assert.ok(!requests.some(u=>u.includes('format-core')),'formatter is not loaded before it is used');
  await open(hashOf(cssTopics,CSS_KEY));await codeTab();
  await p.fill('#ta',CSS_MESSY);await saved(p);
  const caretAt=CSS_MESSY.indexOf('background');
  await p.evaluate(i=>{const t=document.querySelector('#ta');t.focus();t.setSelectionRange(i,i);},caretAt);
  const before=requests.length;
  await p.click('#formatBtn');await p.waitForFunction(()=>/Formatlandi/.test(document.querySelector('#formatNote').textContent));
  const expected=(await formatCode(CSS_MESSY,'css')).code;
  const {value,after}=await p.evaluate(()=>{const t=document.querySelector('#ta');return {value:t.value,after:t.value.slice(t.selectionStart)};});
  assert.equal(value,expected);
  assert.ok(after.startsWith('background'),'caret stays before the same code: '+JSON.stringify(after.slice(0,20)));
  const fetched=requests.slice(before);
  assert.ok(fetched.some(u=>/\/v2\/assets\/format-core-[\w-]+\.js$/.test(u)),'formatter chunk loaded on demand');
  assert.ok(fetched.every(u=>u.startsWith(stack.origin)),'no request leaves the site: '+fetched.filter(u=>!u.startsWith(stack.origin)).join(' '));
  await saved(p);assert.equal(await serverCode(CSS_KEY),expected,'formatted code reaches the server through the coursework save');
  await p.click('#toolbarCheck');await p.waitForFunction(()=>document.querySelectorAll('#checks [data-s="pass"]').length>0&&!document.querySelector('#checks [data-s="fail"]'));
  return {lines:expected.split('\n').length};
});

await check('Ctrl+Z restores the code exactly as it was before formatting (native undo)',async()=>{
  await p.focus('#ta');await p.keyboard.press('Control+Z');
  await until(async()=>(await p.inputValue('#ta'))===CSS_MESSY,5000);
  assert.equal(await p.inputValue('#ta'),CSS_MESSY);
  await saved(p);assert.equal(await serverCode(CSS_KEY),CSS_MESSY,'the undo is saved too');
  await p.keyboard.press('Control+Y');await until(async()=>(await p.inputValue('#ta'))!==CSS_MESSY,5000);
  assert.equal(await p.inputValue('#ta'),(await formatCode(CSS_MESSY,'css')).code,'redo brings the formatting back');
});

await check('invalid CSS is never changed: an explanatory note, same code, nothing saved',async()=>{
  const broken='.box {\n  color = red;\n  padding: 24px\n';
  await p.fill('#ta',broken);await saved(p);
  await p.click('#formatBtn');await p.waitForFunction(()=>document.querySelector('#formatNote').dataset.state==='error');
  assert.equal(await p.inputValue('#ta'),broken);
  assert.match(await note(),/o‘zgartirilmadi/);
  assert.equal(await serverCode(CSS_KEY),broken);
});

const HTML_KEY='html-attributes/profile-attributes',HTML_MESSY='<article class="card" id="profile"><h2 title="O‘quvchi">Aziza</h2><p>Shaxmat klubi</p></article>';
await check('Shift+Alt+F formats HTML; the formatted solution still passes every check and the preview follows',async()=>{
  await open(hashOf(htmlTopics,HTML_KEY));await codeTab();
  await p.fill('#ta',HTML_MESSY);await saved(p);
  await p.focus('#ta');await p.keyboard.press('Shift+Alt+F');
  await p.waitForFunction(()=>/Formatlandi/.test(document.querySelector('#formatNote').textContent));
  const expected=(await formatCode(HTML_MESSY,'html')).code;
  assert.equal(await p.inputValue('#ta'),expected);
  await p.waitForTimeout(300);
  const frame=p.frameLocator('#lesson iframe').first();
  assert.equal((await frame.locator('h2').textContent()).trim(),'Aziza','preview shows the formatted document');
  await p.click('#toolbarCheck');await p.waitForFunction(()=>!document.querySelector('#checks [data-s="fail"]')&&document.querySelector('#checks [data-s="pass"]'));
  await saved(p);assert.equal(await serverCode(HTML_KEY),expected);
});

await check('typing never formats; opening a lesson and reloading never reformat saved code',async()=>{
  const messy='<p>Bir</p><p>Ikki</p>';
  await p.fill('#ta',messy);await p.type('#ta',' ');await saved(p);
  const typed=await p.inputValue('#ta');assert.equal(typed,messy+' ');
  await open(hashOf(cssTopics,CSS_KEY));await open(hashOf(htmlTopics,HTML_KEY));await codeTab();
  assert.equal(await p.inputValue('#ta'),typed,'reopening keeps the saved text as typed');
  await p.reload();await p.waitForFunction(()=>!document.querySelector('#app').hidden);await saved(p);
  await open(hashOf(htmlTopics,HTML_KEY));await codeTab();
  assert.equal(await p.inputValue('#ta'),typed,'reload keeps it as typed');
  assert.equal(await serverCode(HTML_KEY),typed);
});

await check('the button sits in the editor toolbar only while the student edits, with the VS Code shortcut announced',async()=>{
  const b=await p.evaluate(()=>{const b=document.querySelector('#formatBtn');return {text:b.textContent,keys:b.getAttribute('aria-keyshortcuts'),visible:!b.hidden};});
  assert.deepEqual(b,{text:'Formatlash',keys:'Shift+Alt+F',visible:true});
  await p.click('#tabCss');assert.equal(await p.isHidden('#formatBtn'),true,'hidden on the read-only file');
  await p.click('#tabHtml');
});

await ctx.close();await browser.close();await stack.close();
if(errors.length){failed++;console.log(JSON.stringify({check:'no page errors',result:'FAIL',errors}));}
console.log(failed?failed+' FAILED':'All formatting checks passed.');
process.exit(failed?1:0);
