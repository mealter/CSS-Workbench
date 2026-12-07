import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {startPreview} from './preview.mjs';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const preview=await startPreview();
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
const page=await browser.newPage();
const requests=[];
page.on('request',r=>requests.push(r.url()));
try {
  await page.route('https://fonts.**',r=>r.abort());
  await page.goto(preview.origin);
  await page.evaluate(()=>{const frame=document.createElement('iframe');frame.id='preview';document.body.append(frame);});
  requests.length=0;
  await page.evaluate(()=>{
    window.secret='unchanged';
    htmlSetPreview(document.querySelector('#preview'),`<h1 style="color: red">Salom</h1><img src="https://example.invalid/image" onerror="parent.postMessage('bad','*')"><script>parent.secret='changed'</script><iframe src="https://example.invalid/"></iframe><a href="https://example.invalid/">Link</a><style>@import url(https://example.invalid/a.css)</style><form action="https://example.invalid/"><button>Yuborish</button></form><p style="background-image:url(https://example.invalid/a)">Matn</p>`);
  });
  await page.waitForTimeout(300);
  assert.deepEqual(requests,[]);
  assert.equal(await page.evaluate(()=>document.querySelector('#preview').contentDocument),null);
  const content=await page.evaluate(()=>document.querySelector('#preview').srcdoc);
  assert.ok(content.includes('<h1 style="color:red">Salom</h1>'));
  assert.ok(!content.includes('example.invalid'));
  assert.ok(!content.includes('<script'));
  assert.equal(await page.evaluate(()=>window.secret),'unchanged');
  const child=await (await page.locator('#preview').elementHandle()).contentFrame();
  assert.equal(await child.evaluate(()=>{try{void localStorage;return true;}catch{return false;}}),false);
  const checks=await page.evaluate(()=>{
    const nesting=[{kind:'nesting',message:'Teglar tartibini tekshiring.'}];
    const withComment=[{kind:'commented',selector:'p',message:'Abzasni izohga oling.'}];
    const documentChecks=[{kind:'doctype',message:'DOCTYPE kerak.'},{kind:'document',message:'Hujjat tuzilishi kerak.'}];
    return [
      htmlCheck('<P>Salom</P>',[{kind:'text',selector:'p',text:'Salom',message:'Abzas kerak.'}])[0].ok,
      htmlCheck('<p><script>Salom</script></p>',[{kind:'text',selector:'p',text:'Salom',message:'Abzas kerak.'}])[0].ok,
      htmlCheck('<p><strong>Salom</strong></p>',nesting)[0].ok,
      htmlCheck('<p><strong>Salom</p></strong>',nesting)[0].ok,
      htmlCheck('<!-- <p>Salom</p> -->',withComment)[0].ok,
      htmlCheck('',withComment)[0].ok,
      htmlCheck('<!DOCTYPE html><html><head></head><body></body></html>',documentChecks).every(x=>x.ok),
      htmlCheck('<!-- <!DOCTYPE html><html><head></head><body></body></html> -->',documentChecks).some(x=>x.ok),
      htmlCheck('<script>"<html><head></head><body></body></html>"</script>',documentChecks).some(x=>x.ok)
    ];
  });
  assert.deepEqual(checks,[true,false,true,false,true,false,true,false,false]);
  const structure=await page.evaluate(()=>{
    const c=[{kind:'document',message:'Hujjat tuzilishini tekshiring.'}];
    return ['<html><div><head></head></div><body></body></html>',
      '<html><head><h1>Noto‘g‘ri</h1></head><body></body></html>',
      '<html><head><meta charset="utf-8"><title>Nom</title></head><body><p>Matn</body></html>'].map(s=>htmlCheck(s,c)[0].ok);
  });
  assert.deepEqual(structure,[false,false,true]);
  const documentDetails=await page.evaluate(()=>{
    const rules=[{kind:'document-attribute',tag:'html',name:'lang',value:'uz'},
      {kind:'title',text:'Maktab'}, {kind:'body-text',selector:'h1',text:'Salom'}];
    const validate=html=>htmlCheck(html,rules).map(x=>x.ok);
    return [validate('<!doctype html><HTML lang=UZ><head><title>Maktab</title></head><body><h1>Salom</h1></body></HTML>'),
      validate('<html><head><title>Maktab</title><h1>Salom</h1></head><body></body></html>')];
  });
  assert.deepEqual(documentDetails,[[true,true,true],[false,true,false]]);
  const fullDocument=await page.evaluate(()=>htmlPreviewDocument('<!doctype html><html lang="uz"><head><title>Maktab</title></head><body><h1>Salom</h1><p>Yangilik</p></body></html>'));
  assert.match(fullDocument,/<h1>Salom<\/h1>/);
  assert.match(fullDocument,/<p>Yangilik<\/p>/);
  assert.doesNotMatch(fullDocument,/<title>Maktab<\/title>/);
  const refs=JSON.parse(await fs.readFile('tests/html-reference-solutions.json','utf8'));
  const counts=await page.evaluate(()=>htmlTopics.map(t=>({id:t.id,lessons:t.sections.flatMap(s=>s.steps).filter(s=>s.checks).length,
    questions:t.sections.flatMap(s=>s.steps.flatMap(x=>x.questions||[])),ids:t.sections.flatMap(s=>s.steps.map(x=>x.id))})));
  assert.deepEqual(counts.map(t=>[t.id,t.lessons,t.questions.length]),[
    ['html-intro',3,5],['html-document',6,5],['html-syntax',6,5],['html-attributes',8,5],['html-comments',5,5],
    ['html-debugging',10,5],['html-headings',6,5],['html-paragraphs',7,5],['html-formatting',10,10],['html-indices',5,5]]);
  assert.ok(counts.every(t=>new Set(t.ids).size===t.ids.length && t.questions.every(q=>q.options.length===4 && new Set(q.options).size===4 && q.answer>=0 && q.answer<4 && q.why)));
  assert.deepEqual([...new Set(counts.flatMap(t=>t.questions.map(q=>q.answer)))].sort(),[0,1,2,3]);
  const lessonResults=await page.evaluate(references=>htmlTopics.flatMap(t=>t.sections.flatMap(s=>s.steps.filter(x=>x.checks).map(x=>{
    const solution=references[t.id+'/'+x.id];
    return {id:x.id,correct:htmlCheck(solution,x.checks).every(r=>r.ok),starter:htmlCheck(x.html,x.checks).every(r=>r.ok),
      uppercase:htmlCheck(solution.replace(/<(\/?)([a-z][\w-]*)(?=[\s/>])/gi,(_,slash,name)=>'<'+slash+name.toUpperCase()).replace(/>\s*</g,'>\n<'),x.checks).every(r=>r.ok)};
  }))),refs);
  assert.equal(lessonResults.length,66);
  assert.deepEqual(lessonResults.filter(r=>!r.correct || r.starter || !r.uppercase),[]);
  const controls=await page.evaluate(()=>{
    const lesson=(id,step)=>htmlTopics.find(t=>t.id===id).sections.flatMap(s=>s.steps).find(s=>s.id===step);
    const passes=(id,step,source)=>htmlCheck(source,lesson(id,step).checks).every(r=>r.ok);
    return [
      passes('html-indices','square','<p>x²</p>'),
      passes('html-indices','water','<p>H₂O</p>'),
      passes('html-comments','hide-paragraph','<p>Yangi e’lon</p>'),
      passes('html-document','complete-document','<!-- <!doctype html><html lang=uz><head><title>Tabiat</title></head><body><h1>Yashil maktab</h1></body></html> -->'),
      passes('html-debugging','crossed-tags','<p>Bu <em>muhim</p></em>'),
      passes('html-debugging','broken-equals','<p class"note">Xabar</p><p class=note>Xabar</p>'),
      passes('html-paragraphs','postal-address','<p>Toshkent Yoshlik ko‘chasi 12-uy</p>')
    ];
  });
  assert.deepEqual(controls,[false,false,false,false,false,false,false]);
  const equivalentColors=await page.evaluate(()=>{
    const step=htmlTopics.find(t=>t.id==='html-attributes').sections[0].steps.find(s=>s.id==='inline-style');
    return ['<p style="color:#00f">Osmon</p>','<p style="color:rgb(0 0 255)">Osmon</p>','<p style="color:red">Osmon</p>'].map(s=>htmlCheck(s,step.checks).every(r=>r.ok));
  });
  assert.deepEqual(equivalentColors,[true,true,false]);
  const optionalClosing=await page.evaluate(()=>{
    const steps=htmlTopics.find(t=>t.id==='html-syntax').sections[0].steps;
    const repair=steps.find(s=>s.id==='repair-nesting'),explicit=steps.find(s=>s.id==='short-document');
    return [htmlCheck('<p>Bu <strong>muhim</strong>',repair.checks).every(r=>r.ok),
      htmlCheck('<h1>To‘garak</h1><p>Bugun mashg‘ulot bor.',explicit.checks).every(r=>r.ok)];
  });
  assert.deepEqual(optionalClosing,[true,false]);
  console.log('Sandbox preview blocked scripts, event handlers, embedded frames and remote resources.');
} finally {await browser.close();preview.close();}
