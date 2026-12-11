// The committed interface (public/index.html, admin.html, leaderboard.html + public/v2/assets) must match its sources,
// keep the engine contract of the retired classic pages (legacy/classic/), and be the only interface published.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {sourceHash,REUSED,classicSource,SKIN_MARK} from '../web2/scripts/v2-source.mjs';

const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const page=read('public/index.html');
const scripts=html=>[...html.matchAll(/<script\b[^>]*\bsrc="\/?([a-z0-9-]+\.js)(?:\?v=[0-9a-f]+)?"/g)].map(m=>m[1]);

test('the interface is built from the current web2 sources (run: cd web2; npm run build:v2)',()=>{
  assert.equal(JSON.parse(read('public/v2/build-info.json')).source,sourceHash());
});

test('Web Workbench 2.0 is the only interface: no classic page, no /v2/ page, no classic-interface link',()=>{
  assert.deepEqual(fs.readdirSync(new URL('../public/v2/',import.meta.url)).sort(),['assets','build-info.json']);
  for(const p of ['index.html','admin.html','leaderboard.html']){
    const html=read('public/'+p);
    assert.match(html,/\/v2\/assets\//,p+' is the built page');
    assert.doesNotMatch(html,/Klassik interfeys|id="classicLink"|id="tClassic"/,p+' has no classic-interface link');
    assert.doesNotMatch(html,/href="\/v2\/(index|admin|leaderboard)?(\.html)?["#?]/,p+' links to canonical pages only');
  }
  assert.ok(!fs.existsSync(new URL('../public/account.css',import.meta.url)),'classic-only stylesheet is not published');
  const bundles=fs.readdirSync(new URL('../public/v2/assets/',import.meta.url)).filter(f=>f.endsWith('.js')).map(f=>read('public/v2/assets/'+f)).join('\n');
  assert.doesNotMatch(bundles,/Klassik interfeys/,'no classic link in the bundles');
  assert.doesNotMatch(bundles,/["'`]\/v2\/(admin|leaderboard)\.html/,'bundles link to canonical pages');
});

test('old /v2/ bookmarks redirect permanently to the canonical pages',()=>{
  const toml=read('netlify.toml').replace(/\r\n/g,'\n');
  const redirects=toml.split('[[redirects]]').slice(1).map(b=>({from:/from = "([^"]+)"/.exec(b)[1],to:/to = "([^"]+)"/.exec(b)[1],status:Number(/status = (\d+)/.exec(b)[1])}));
  assert.deepEqual(redirects,[{from:'/v2',to:'/',status:301},{from:'/v2/',to:'/',status:301},{from:'/v2/index.html',to:'/',status:301},
    {from:'/v2/admin.html',to:'/admin.html',status:301},{from:'/v2/leaderboard.html',to:'/leaderboard.html',status:301}]);
});

test('every element account.js manages exists exactly once, outside the React slots',()=>{
  const ids=[...new Set([...read('public/account.js').matchAll(/el\('([A-Za-z]+)'\)/g)].map(m=>m[1]))];
  assert.ok(ids.length>=35,'found '+ids.length+' managed ids');
  const doc=page.replace(/<!--[\s\S]*?-->/g,'');
  for(const id of [...ids,'activityInfo','activityNotice','activityOk'])
    assert.equal(doc.split('id="'+id+'"').length-1,1,'#'+id);
  // React slots are empty in the page and carry no ids.
  for(const m of doc.matchAll(/<([a-z]+)([^>]*data-react-slot="[^"]+"[^>]*)>(.*?)<\/\1>/g)){
    assert.doesNotMatch(m[2],/\bid=/,'slot has no id');assert.equal(m[3],'','slot is empty');
  }
});

test('the student page loads the same engine files, in the classic order, before the React bundle',()=>{
  assert.deepEqual(scripts(page),scripts(read('legacy/classic/index.html')));
  assert.match(page,/<script defer src="\/app-update\.js\?v=[0-9a-f]+">/,'stamped engines');
  assert.ok(page.indexOf('app-update.js')<page.indexOf('/v2/assets/'),'engines are deferred before the module');
  assert.doesNotMatch(page,/<meta name="robots"/,'the home page is indexable, like the classic one');
  assert.doesNotMatch(page,/fonts\.googleapis/);
  assert.match(page,/<link rel="stylesheet" href="\/weekly\.css\?v=[0-9a-f]+">/,'weekly styles');
});

test('the leaderboard is the retired classic page plus only the skin block',()=>{
  const unstamp=s=>s.split('\r\n').join('\n').replace(/\?v=[0-9a-f]+"/g,'"').replace(/<meta name="wb-version" content="[0-9a-f]*">/,'<meta name="wb-version" content="">');
  for(const p of REUSED){
    const v2=unstamp(read('public/'+p)),start=v2.indexOf(SKIN_MARK),end=v2.indexOf('</head>');
    assert.ok(start>0,p+': skin block');
    const skin=v2.slice(start,end);
    assert.equal(v2.slice(0,start)+v2.slice(end),classicSource(p),p+' differs from legacy/classic/'+p+' (rebuild: cd web2; npm run build:v2)');
    // The skin adds exactly one stylesheet and one module script, both from /v2/assets/.
    assert.deepEqual(skin.split('\n').filter(Boolean).slice(1).map(l=>l.replace(/pages-[\w-]+\./,'pages-*.')),
      ['<link rel="stylesheet" href="/v2/assets/pages-*.css">','<script type="module" src="/v2/assets/pages-*.js"></script>']);
  }
});

test('the teacher dashboard shell loads the classic engine files in order and keeps every classic element id once',()=>{
  const admin=read('public/admin.html'),classic=read('legacy/classic/admin.html');
  assert.deepEqual(scripts(admin),scripts(classic),'same engine files, same order');
  assert.ok(admin.indexOf('app-update.js')<admin.indexOf('/v2/assets/'),'engines are deferred before the module');
  assert.match(admin,/<link rel="stylesheet" href="\/admin\.css\?v=[0-9a-f]+">/,'classic widget styles');
  assert.match(admin,/<meta name="robots" content="noindex,nofollow">/);
  const ids=html=>html.replace(/<!--[\s\S]*?-->/g,'').match(/\bid="[^"]+"/g).map(s=>s.slice(4,-1));
  const shell=ids(admin);
  for(const id of new Set(ids(classic)))assert.equal(shell.filter(x=>x===id).length,1,'#'+id);
  // Every byId('…') the engines use resolves in the shell.
  const used=new Set([...read('public/admin.js').matchAll(/byId\('([A-Za-z]+)'\)/g),...read('public/admin-activity.js').matchAll(/byId\('([A-Za-z]+)'\)/g)].map(m=>m[1]));
  for(const id of used)assert.ok(shell.includes(id),'#'+id+' used by the engine');
});
