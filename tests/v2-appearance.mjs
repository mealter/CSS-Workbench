// Teacher appearance (Sozlamalar › Ko‘rinish) on /v2/admin.html: Japanese Serenity by default, a lazily loaded
// thumbnail gallery, preview before applying, a readability-floored dimming slider, reset, persistence in this
// browser (also across a browser restart), the same wallpaper on the sign-in screen, only the chosen full-size file
// downloaded, no requests outside the site, and students untouched. Local stack, synthetic teacher only.
//   WORKBENCH_LOCAL_TEST_URL=postgres://postgres@127.0.0.1:PORT/postgres NODE_PATH=... CHROME_PATH=... node tests/v2-appearance.mjs
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {randomBytes} from 'node:crypto';
import {startStack} from './v2-stack.mjs';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright-core');
const catalog=require('../web2/src/theme/wallpaper-catalog.json'),assets=require('../web2/src/theme/wallpaper-assets.json');

const stack=await startStack();
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
let failed=0;const errors=[];
async function check(name,fn){
  const started=Date.now();
  try{const detail=await fn();console.log(JSON.stringify({check:name,result:'PASS',ms:Date.now()-started,...detail}));}
  catch(e){failed++;console.log(JSON.stringify({check:name,result:'FAIL',ms:Date.now()-started,error:e.message.split('\n')[0]}));}
}
const KEY='wb.teacher.appearance';
const open=async(ctx)=>{
  const p=await ctx.newPage(),requests=[];p.on('request',r=>requests.push(r.url()));p.on('pageerror',e=>errors.push(e.message));
  await p.goto(stack.origin+'/v2/admin.html');await p.waitForSelector('#teacherName');await p.waitForTimeout(300);
  return {p,requests};
};
const signIn=async p=>{await p.fill('#teacherName','teacher');await p.fill('#teacherPass',stack.teacherPassword);await p.click('#teacherLogin button');
  await p.waitForFunction(()=>!document.getElementById('dashboard').hidden);await p.waitForTimeout(200);};
const backdrop=p=>p.evaluate(()=>{const c=document.querySelector('.t-calm');const img=document.querySelector('.t-wall-img');
  return {wallpaper:c.dataset.wallpaper,opacity:Number(c.style.opacity),image:img?img.getAttribute('src'):null};});
const wallRequests=(r,kind)=>r.filter(u=>u.includes('/wallpapers/'+kind+'/'));
const settings=async p=>{await p.click('[data-go="sozlamalar"]');await p.waitForSelector('.t-wall-grid');};
const stored=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)||'null'),KEY);

const ctx=await browser.newContext({viewport:{width:1366,height:768},serviceWorkers:'block'});
const {p,requests}=await open(ctx);
const PICK='mountain-house',pickMin=assets[PICK].minDim;

await check('Japanese Serenity by default on the sign-in screen and the dashboard; no wallpaper file is downloaded',async()=>{
  assert.deepEqual(await backdrop(p),{wallpaper:'serenity',opacity:0.3,image:null});
  await signIn(p);
  assert.deepEqual(await backdrop(p),{wallpaper:'serenity',opacity:0.9,image:null});
  assert.equal(requests.filter(u=>u.includes('/wallpapers/')).length,0);
});

await check('the gallery appears only in Sozlamalar › Ko‘rinish: every catalog wallpaper, thumbnails only, Serenity marked as current',async()=>{
  assert.equal(await p.locator('.t-wall-item').count(),0,'nothing rendered before the section opens');
  await settings(p);await p.waitForTimeout(800);
  const items=await p.$$eval('.t-wall-item',l=>l.map(x=>x.dataset.wallpaper));
  assert.deepEqual(items,['serenity',...catalog.items.map(i=>i.id)]);
  assert.equal(await p.getAttribute('.t-wall-item[data-current]','data-wallpaper'),'serenity');
  assert.match(await p.textContent('.t-wall-item[data-current]'),/Tanlangan/);
  assert.ok(wallRequests(requests,'thumb').length>0,'thumbnails load once the section is open');
  assert.equal(wallRequests(requests,'full').length,0,'no full-size wallpaper yet');
  assert.ok(await p.$$eval('.t-wall-thumb img',l=>l.every(i=>i.loading==='lazy')));
  return {items:items.length,thumbs:wallRequests(requests,'thumb').length};
});

await check('preview shows a wallpaper without saving it; Bekor qilish restores the current one',async()=>{
  await p.click(`.t-wall-item[data-wallpaper="${PICK}"]`);
  await p.waitForSelector('.t-wall-img[data-loaded]');
  const b=await backdrop(p);
  assert.equal(b.wallpaper,PICK);assert.equal(b.image,'/wallpapers/full/'+PICK+'.webp');
  assert.match(await p.textContent('.t-look-bar'),/Ko‘rib chiqilmoqda/);
  assert.equal(await stored(p),null,'a preview is not saved');
  await p.click('#tLookCancel');
  assert.equal((await backdrop(p)).wallpaper,'serenity');
  assert.deepEqual(wallRequests(requests,'full').map(u=>u.split('/').pop()),[PICK+'.webp'],'only the previewed file was downloaded');
});

await check('leaving the section cancels an unapplied preview',async()=>{
  await p.click(`.t-wall-item[data-wallpaper="snow-road"]`);
  assert.equal((await backdrop(p)).wallpaper,'snow-road');
  await p.click('[data-go="umumiy"]');await p.waitForTimeout(100);
  assert.equal((await backdrop(p)).wallpaper,'serenity');
  await settings(p);
});

await check('Qo‘llash saves the wallpaper in this browser and marks it as current',async()=>{
  await p.click(`.t-wall-item[data-wallpaper="${PICK}"]`);await p.click('#tLookApply');
  assert.deepEqual(await stored(p),{wallpaper:PICK,dim:0.9});
  assert.equal(await p.getAttribute('.t-wall-item[data-current]','data-wallpaper'),PICK);
  assert.match(await p.textContent('.t-look-bar'),/Joriy fon:/);
  assert.deepEqual(await backdrop(p),{wallpaper:PICK,opacity:0.9,image:'/wallpapers/full/'+PICK+'.webp'});
});

await check('the dimming slider stops at the wallpaper’s readability minimum and is saved',async()=>{
  assert.equal(Number(await p.getAttribute('#tLookDim','min')),Math.round(pickMin*100));
  await p.focus('#tLookDim');await p.keyboard.press('Home');await p.keyboard.press('ArrowLeft');
  assert.equal((await stored(p)).dim,pickMin);
  assert.equal((await backdrop(p)).opacity,pickMin);
  await p.keyboard.press('ArrowRight');
  assert.equal((await stored(p)).dim,Math.round((pickMin+0.05)*100)/100);
  return {min:pickMin};
});

await check('panels and motion switches still work beside the wallpaper',async()=>{
  const flip=pref=>p.click('label.t-switch:has([data-pref="'+pref+'"])');
  await flip('solid');await flip('motion');
  assert.deepEqual(await p.evaluate(()=>[document.documentElement.dataset.panels,document.documentElement.dataset.motion]),['solid','reduced']);
  assert.equal((await backdrop(p)).wallpaper,PICK);
  await flip('solid');await flip('motion');
  assert.deepEqual(await p.evaluate(()=>[document.documentElement.dataset.panels,document.documentElement.dataset.motion]),['glass','system']);
});

await check('after a browser restart the dashboard and the sign-in screen show the chosen wallpaper; only that file is downloaded',async()=>{
  const state=await ctx.storageState();
  const ctx2=await browser.newContext({viewport:{width:1366,height:768},serviceWorkers:'block',storageState:{cookies:[],origins:state.origins}});
  const s=await open(ctx2);await s.p.waitForSelector('.t-wall-img[data-loaded]');
  const dim=Math.round((pickMin+0.05)*100)/100;
  const b=await backdrop(s.p);
  assert.equal(b.wallpaper,PICK,'sign-in screen uses the teacher’s wallpaper');
  assert.equal(b.opacity,Math.max(assets[PICK].signInDim,dim/3));
  await signIn(s.p);
  assert.deepEqual(await backdrop(s.p),{wallpaper:PICK,opacity:dim,image:'/wallpapers/full/'+PICK+'.webp'});
  assert.deepEqual(s.requests.filter(u=>u.includes('/wallpapers/')).map(u=>u.split('/').slice(-2).join('/')),['full/'+PICK+'.webp'],'no thumbnails, no other wallpapers');
  assert.ok(s.requests.every(u=>u.startsWith(stack.origin)),'no request leaves the site');
  await ctx2.close();
});

await check('students keep Japanese Serenity: the student page never reads or downloads the teacher’s wallpaper',async()=>{
  const s=await ctx.newPage(),r=[];s.on('request',x=>r.push(x.url()));
  await s.goto(stack.origin+'/v2/');await s.waitForSelector('#username');await s.waitForTimeout(500);
  assert.equal(r.filter(u=>u.includes('/wallpapers/')).length,0);
  assert.equal(await s.evaluate(()=>localStorage.getItem('wb.student.appearance')),null);
  assert.equal(await s.evaluate(()=>document.documentElement.dataset.theme),'serenity');
  await s.close();
});

await check('reset returns to Japanese Serenity at the default dimming and forgets the choice',async()=>{
  await p.click('#tLookReset');
  assert.equal(await stored(p),null);
  assert.deepEqual(await backdrop(p),{wallpaper:'serenity',opacity:0.9,image:null});
  assert.equal(await p.getAttribute('.t-wall-item[data-current]','data-wallpaper'),'serenity');
});

await check('stored values from elsewhere are validated: unknown wallpaper → Serenity, too little dimming → the readability minimum',async()=>{
  const c=await browser.newContext({serviceWorkers:'block'});
  await c.addInitScript(([k,v])=>{if(!sessionStorage.getItem('seeded')){localStorage.setItem(k,v);sessionStorage.setItem('seeded','1');}},[KEY,JSON.stringify({wallpaper:'not-a-wallpaper',dim:0.1})]);
  let s=await open(c);
  assert.deepEqual(await backdrop(s.p),{wallpaper:'serenity',opacity:0.3,image:null});
  await s.p.evaluate(k=>localStorage.setItem(k,JSON.stringify({wallpaper:'lone-tree-snow',dim:0})),KEY);
  await s.p.reload();await s.p.waitForSelector('#teacherName');await signIn(s.p);
  assert.equal((await backdrop(s.p)).opacity,assets['lone-tree-snow'].minDim);
  await c.close();
});

await ctx.close();await browser.close();await stack.close();
if(errors.length){failed++;console.log(JSON.stringify({check:'no page errors',result:'FAIL',errors}));}
console.log(failed?failed+' FAILED':'All appearance checks passed.');
process.exit(failed?1:0);
